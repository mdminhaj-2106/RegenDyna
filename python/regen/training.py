"""One training round (PRD 10, 11, 15.5). Shared by scripts/train_wm.py and scripts/train_agent.py.

Round = split by episode -> fit Q-net state stats (frozen after Round 0) -> train ensemble from
scratch -> quality gates -> Dyna-DQN (k = 0 if any gate fails) -> write artefacts + run.json.
"""
from __future__ import annotations

import copy
import hashlib
import json
import subprocess
import time
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import torch
import yaml

from .agents.dyna_dqn import DynaDQN
from .dataset import build_transitions, load_round, split_by_episode
from .envs.dream_env import DreamEnv
from .models.ensemble import Ensemble, build_wm_transitions, evaluate_gates
from .normalize import fit_norm_stats, save_norm_stats

REPO = Path(__file__).resolve().parents[2]
CONFIG = REPO / "config"
DATA_RAW = REPO / "data" / "raw"


def load_yaml(name):
    return yaml.safe_load((CONFIG / name).read_text())


def config_hashes():
    return {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(CONFIG.glob("*"))
            if p.is_file()}


def git_commit():
    try:
        return subprocess.check_output(["git", "-C", str(REPO), "rev-parse", "HEAD"], text=True).strip()
    except (subprocess.CalledProcessError, OSError):
        return "unknown"


def load_rounds(round_ids, data_root=DATA_RAW):
    episodes = []
    for r in round_ids:
        episodes += load_round(Path(data_root) / str(r))
    return episodes


def split(episodes, seed, val_frac):
    ids = [m["episode_id"] for _, m in episodes]
    train_ids, val_ids = split_by_episode(ids, val_frac=val_frac, seed=seed)
    train_set, val_set = set(train_ids), set(val_ids)
    train = [e for e in episodes if e[1]["episode_id"] in train_set]
    val = [e for e in episodes if e[1]["episode_id"] in val_set]
    return train, val


def fit_sigma_scale(ens, X, Y, iters=60):
    """Per-output s so that mean((Y-mu)^2 / (s^2*within + between)) = 1 (moment-matched mixture).

    within = mean member variance (scaled by s^2 via predict), between = member-mean variance (unscaled).
    Bisection on log s^2; the left side is monotone decreasing in s^2.
    """
    means, stds = ens.predict(X)
    mu = means.mean(axis=0)
    within = (stds ** 2).mean(axis=0)
    between = means.var(axis=0)
    err2 = (Y - mu) ** 2
    lo, hi = np.full(Y.shape[1], -20.0), np.full(Y.shape[1], 20.0)
    for _ in range(iters):
        mid = 0.5 * (lo + hi)
        ratio = (err2 / (np.exp(mid) * within + between + 1e-30)).mean(axis=0)
        lo = np.where(ratio > 1, mid, lo)   # too wide errors-ratio big -> need bigger s^2
        hi = np.where(ratio > 1, hi, mid)
    return np.sqrt(np.exp(0.5 * (lo + hi)))


def train_ensemble(train_eps, val_eps, cfg, seed):
    """Fit the 5-member world model from scratch and evaluate the PRD 10.3 quality gates."""
    ec = cfg["ensemble"]
    X_tr, Y_tr = build_wm_transitions(train_eps)
    X_va, Y_va = build_wm_transitions(val_eps)
    torch.manual_seed(seed)
    ens = Ensemble(n_members=ec["members"], hidden=tuple(ec["hidden"]), seed=seed,
                   min_logvar_init=ec.get("min_logvar_init", -10.0))
    val_nll = ens.fit(X_tr, Y_tr, X_va, Y_va, lr=ec["lr"], weight_decay=ec["weight_decay"],
                      batch=ec["batch"], max_epochs=ec["max_epochs"], patience=ec["patience"],
                      logvar_bound_reg=ec["logvar_bound_reg"])
    # Recalibrate predicted widths on the TRAIN split: the raw sigmas run ~3x wider than the real
    # errors (see STATUS.md). Fitting on train keeps the validation gates an honest test.
    ens.sigma_scale = fit_sigma_scale(ens, X_tr, Y_tr)
    metrics, passed, detail = evaluate_gates(ens, val_eps, cfg)
    # Reference scale for DreamEnv's "model is unsure" cutoff (PRD 10.4): median per-sample std.
    means, _ = ens.predict(X_va)
    disagreement_median = [float(np.median(means[:, :, j].std(axis=0))) for j in (0, 1)]
    info = {
        "val_nll_per_member": [float(v) for v in val_nll],
        "gates": metrics,
        "gate_detail": {k: bool(v) for k, v in detail.items()},
        "planning_allowed": bool(passed),
        "disagreement_median": disagreement_median,
        "sigma_scale": [float(v) for v in ens.sigma_scale],
    }
    return ens, info


def save_ensemble(ens, path):
    torch.save({"members": [m.state_dict() for m in ens.members], "stats": ens.stats,
                "sigma_scale": ens.sigma_scale}, path)


def run_round(round_ids, out_dir, seed=0, cfg=None, k=None, n_updates=None, init_q=None,
              norm_stats=None, data_root=DATA_RAW, log=print, cql=False, al_alpha=0.0,
              episode_ids=None):
    """Run one full round and write artefacts + run.json into out_dir.

    cfg: train.yaml dict (defaults to config/train.yaml). Passed explicitly by tests to shrink sizes.
    k: planning ratio requested (default cfg); forced to 0 if any world-model gate fails.
    init_q: path to a previous round's qnet.pt to warm-start Q (PRD 11.2).
    norm_stats: path to a frozen norm_stats.json; if None, fit on this round's TRAIN split (Round 0).
    cql: add the CQL(alpha) penalty -- the PRD 11 divergence fallback, logged as a PRD change.
    """
    t0 = time.time()
    cfg = copy.deepcopy(cfg if cfg is not None else load_yaml("train.yaml"))
    val_frac = load_yaml("scenarios.yaml")["wm_val_frac"]
    k_req = cfg["planning_ratio_k"] if k is None else k
    n_upd = cfg["updates_per_round"] if n_updates is None else n_updates

    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    episodes = load_rounds(round_ids, data_root)
    if episode_ids is not None:  # E2 data-budget subset (dataset.nested_budgets)
        keep = set(episode_ids)
        episodes = [e for e in episodes if e[1]["episode_id"] in keep]
    train_eps, val_eps = split(episodes, seed, val_frac)
    log(f"rounds {round_ids}: {len(train_eps)} train / {len(val_eps)} val episodes")

    if norm_stats is None:
        norm = fit_norm_stats(train_eps)
    else:
        norm = json.loads(Path(norm_stats).read_text())
    save_norm_stats(norm, out / "norm_stats.json")

    ens, wm = train_ensemble(train_eps, val_eps, cfg, seed)
    save_ensemble(ens, out / "ensemble.pt")
    k_eff = k_req if wm["planning_allowed"] else 0
    log(f"gates: {wm['gate_detail']} -> k={k_eff} (requested {k_req})")

    trans = build_transitions(train_eps, norm)
    rng = np.random.default_rng(seed)
    n_probe = min(cfg["q_probe_states"], len(trans["a"]))
    probe = trans["s"][rng.choice(len(trans["a"]), size=n_probe, replace=False)]
    return_scale = float(np.mean(np.abs(trans["r"])) / (1.0 - cfg["gamma"]))

    agent = DynaDQN(cfg, seed=seed, use_cql=cql, al_alpha=al_alpha)
    if init_q is not None:
        ckpt = torch.load(init_q)
        agent.q.load_state_dict(ckpt["q"])
        agent.q_target.load_state_dict(ckpt["q_target"])
    agent.k = k_eff

    env = None
    if k_eff > 0:
        env = DreamEnv(train_eps, ens, norm, rollout_horizon=cfg["rollout_horizon"],
                       disagreement_kappa=cfg["disagreement_kappa"],
                       disagreement_median=tuple(wm["disagreement_median"]),
                       pre_brake_frac=cfg["rollout_start_pre_brake_frac"],
                       pre_brake_s=cfg["rollout_start_pre_brake_s"], seed=seed)

    def sample_fn(batch_size, rng_):
        idx = rng_.integers(0, len(trans["a"]), size=batch_size)
        return (trans["s"][idx], trans["a"][idx], trans["r"][idx], trans["s2"][idx],
                trans["mask2"][idx])

    probe_history = []

    def on_probe(n, diverged, mean_max_q):
        probe_history.append({"update": n, "mean_max_q": mean_max_q, "diverged": bool(diverged)})
        if diverged:
            log(f"WARNING update {n}: mean max Q {mean_max_q:.2f} exceeds 3x return scale "
                f"{return_scale:.2f}. PRD 11: CQL fallback is a human decision -- log it as a change.")

    agent.train_round(sample_fn, n_updates=n_upd, dream_env=env, rollout_every=cfg["rollout_every"],
                      rollouts_per_refresh=cfg["rollouts_per_refresh"], probe_states=probe,
                      probe_return_scale=return_scale, log_every=max(1, n_upd // 20),
                      on_probe=on_probe)
    log(f"Dyna-DQN: {n_upd} updates, k={k_eff}, {time.time() - t0:.0f}s")

    torch.save({"q": agent.q.state_dict(), "q_target": agent.q_target.state_dict()}, out / "qnet.pt")

    run = {
        "created_utc": datetime.now(timezone.utc).isoformat(),
        "round_ids": list(round_ids),
        "seed": seed,
        "k_requested": k_req,
        "k_effective": k_eff,
        "n_updates": n_upd,
        "cql": bool(cql),
        "al_alpha": float(al_alpha),
        "init_q": str(init_q) if init_q else None,
        "episode_subset": len(episode_ids) if episode_ids is not None else None,
        "norm_stats_frozen_from": str(norm_stats) if norm_stats else "this round's train split",
        "git_commit": git_commit(),
        "config_sha256": config_hashes(),
        "val_frac": val_frac,
        "episode_manifest": {"train": sorted(m["episode_id"] for _, m in train_eps),
                             "val": sorted(m["episode_id"] for _, m in val_eps)},
        "world_model": wm,
        "return_scale": return_scale,
        "probe_history": probe_history,
        "duration_s": round(time.time() - t0, 1),
    }
    (out / "run.json").write_text(json.dumps(run, indent=1, default=float))
    return run
