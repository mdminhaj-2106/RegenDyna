"""End-to-end round on synthetic episodes: artefacts exist and run.json has the PRD 15.5 fields."""
import copy
import json

import yaml

from regen.training import CONFIG, run_round


def _tiny_cfg():
    cfg = yaml.safe_load((CONFIG / "train.yaml").read_text())
    cfg["ensemble"].update(members=2, hidden=[16, 16], max_epochs=3, patience=2, batch=64)
    cfg.update(q_probe_states=8, rollouts_per_refresh=2, rollout_every=2, rollout_horizon=5)
    return copy.deepcopy(cfg)


def test_round_writes_artefacts_and_run_json(fake_round0, tmp_path):
    data_root = tmp_path / "raw"
    out = tmp_path / "run"
    run = run_round([0], out, seed=0, cfg=_tiny_cfg(), k=1, n_updates=4, data_root=data_root,
                    log=lambda *_: None)

    for name in ("norm_stats.json", "ensemble.pt", "qnet.pt", "run.json"):
        assert (out / name).exists(), name

    saved = json.loads((out / "run.json").read_text())
    for key in ("git_commit", "config_sha256", "episode_manifest", "world_model", "seed",
                "k_requested", "k_effective", "probe_history"):
        assert key in saved, key
    assert set(saved["episode_manifest"]["train"]).isdisjoint(saved["episode_manifest"]["val"])
    assert saved["k_requested"] == 1
    assert saved["k_effective"] in (0, 1)
    assert run["world_model"]["planning_allowed"] == (saved["k_effective"] == 1)


def test_frozen_norm_stats_are_reused(fake_round0, tmp_path):
    data_root = tmp_path / "raw"
    first = tmp_path / "r0"
    run_round([0], first, seed=0, cfg=_tiny_cfg(), k=0, n_updates=2, data_root=data_root,
              log=lambda *_: None)
    second = tmp_path / "r1"
    run_round([0], second, seed=0, cfg=_tiny_cfg(), k=0, n_updates=2, data_root=data_root,
              init_q=first / "qnet.pt", norm_stats=first / "norm_stats.json", log=lambda *_: None)
    assert json.loads((second / "norm_stats.json").read_text()) == \
        json.loads((first / "norm_stats.json").read_text())
