"""Generate E3 World-Model Quality tables and figures from trained ensembles (PRD §14.2, D-3).

Outputs (all computed strictly from runs/*/ensemble.pt + run.json + validation episodes):
  - reports/tables/e3_wm_gates.csv         : per-run WM gate metrics, sigma_scale, and val z-spreads
  - reports/tables/e3_compounding_error.csv: open-loop SOC & T_b MAE across horizons h = 1..30
  - reports/figures/e3_wm_quality.png      : 3-panel publication figure (compounding error 1..30,
                                             calibration curve + per-output z-spread, budget R^2)
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
import torch  # noqa: E402
import yaml  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "python"))

from regen.dataset import load_round  # noqa: E402
from regen.limits import load_limit_params, regen_limit_wheel_Nm  # noqa: E402
from regen.models.ensemble import Ensemble, WM_OUTPUTS, build_wm_transitions  # noqa: E402

INK, MUTED = "#0b0b0b", "#52514e"


def load_saved_ensemble(run_dir: Path, cfg: dict) -> Ensemble:
    ckpt = torch.load(run_dir / "ensemble.pt", map_location="cpu", weights_only=False)
    ec = cfg["ensemble"]
    ens = Ensemble(n_members=ec["members"], hidden=tuple(ec["hidden"]),
                   min_logvar_init=ec.get("min_logvar_init", -20.0))
    for m, sd in zip(ens.members, ckpt["members"]):
        m.load_state_dict(sd)
        m.eval()
    ens.stats = ckpt["stats"]
    ens.sigma_scale = np.asarray(ckpt["sigma_scale"], dtype=float)
    return ens


def val_z_scores(ens: Ensemble, val_eps) -> np.ndarray:
    """Return per-sample standardized residuals (Y - mu) / mix_std, shape (N, 7)."""
    X, Y = build_wm_transitions(val_eps)
    means, stds = ens.predict(X)
    mu = means.mean(axis=0)
    mix_var = (stds ** 2 + means ** 2).mean(axis=0) - mu ** 2
    mix_std = np.sqrt(np.maximum(mix_var, 1e-12))
    return (Y - mu) / mix_std


def openloop_curve(ens: Ensemble, val_eps, max_h: int = 30) -> tuple[np.ndarray, np.ndarray]:
    """Compute open-loop SOC MAE and T_b MAE at every horizon h = 1..max_h."""
    lp = load_limit_params()
    soc_errs = [[] for _ in range(max_h)]
    tb_errs = [[] for _ in range(max_h)]
    for df, _meta in val_eps:
        df = df.sort_values("t").reset_index(drop=True)
        n = len(df)
        if n <= max_h:
            continue
        for t0 in range(0, n - max_h, max_h):
            z = np.array([df["SOC"].iloc[t0], df["T_b"].iloc[t0], df["V1"].iloc[t0]], dtype=float)
            I_prev = 0.0 if t0 == 0 else float(df["I_mean"].iloc[t0 - 1])
            for h in range(max_h):
                row = df.iloc[t0 + h]
                T_rg_max = regen_limit_wheel_Nm(np.array([row["v"]]), np.array([z[0]]),
                                                 np.array([z[1]]), lp)[0]
                x = np.array([z[0], z[1], z[2], row["v"], row["v_next"], row["T_req"],
                              row["P_trac"], row["grade"], row["T_amb"], row["u_cmd"], T_rg_max,
                              float(row["braking"]), I_prev], dtype=float)
                means, _ = ens.predict(x[None, :])
                mp = means.mean(axis=0)[0]
                z = z + mp[:3]
                I_prev = mp[4]
                actual = df.iloc[t0 + h + 1]
                soc_errs[h].append(abs(z[0] - actual["SOC"]))
                tb_errs[h].append(abs(z[1] - actual["T_b"]))
    return np.array([np.mean(e) for e in soc_errs]), np.array([np.mean(e) for e in tb_errs])


def style(ax):
    ax.spines[["top", "right"]].set_visible(False)
    ax.spines[["left", "bottom"]].set_color(MUTED)
    ax.tick_params(colors=MUTED, labelsize=8)
    ax.grid(True, color="#e6e5e0", linewidth=0.7)
    ax.set_axisbelow(True)


def main():
    cfg = yaml.safe_load((ROOT / "config" / "train.yaml").read_text())
    all_eps = load_round(ROOT / "data" / "raw" / "0")
    ep_by_id = {m["episode_id"]: (df, m) for df, m in all_eps}

    # Collect E3 gate metrics across Round-0 budgets {20, 40, 80, 120} (all 3 seeds)
    run_specs = [
        (20, 0, "e2_b20_k0_s0"), (20, 1, "e2_b20_k0_s1"), (20, 2, "e2_b20_k0_s2"),
        (40, 0, "e2_b40_k0_s0"), (40, 1, "e2_b40_k0_s1"), (40, 2, "e2_b40_k0_s2"),
        (80, 0, "e2_b80_k5_s0"), (80, 1, "e2_b80_k5_s1"), (80, 2, "e2_b80_k5_s2"),
        (120, 0, "r0_k5_cql_al0.9_s0"), (120, 1, "r0_k5_cql_al0.9_s1"), (120, 2, "r0_k5_cql_al0.9_s2"),
    ]

    gate_rows = []
    comp_rows = []
    z_all_120 = []

    for budget, seed, name in run_specs:
        rdir = ROOT / "runs" / name
        if not (rdir / "run.json").is_file():
            continue
        meta = json.loads((rdir / "run.json").read_text())
        wm = meta["world_model"]
        g = wm["gates"]
        val_ids = meta["episode_manifest"]["val"]
        val_eps = [ep_by_id[eid] for eid in val_ids if eid in ep_by_id]

        row = {
            "budget": budget,
            "seed": seed,
            "run": name,
            "n_val_eps": len(val_eps),
            "r2_dSOC": round(float(g["r2_dSOC"]), 5),
            "r2_dTb": round(float(g["r2_dTb"]), 5),
            "r2_Erec": round(float(g["r2_Erec"]), 5),
            "soc_mae_20step": round(float(g["soc_mae_20step"]), 6),
            "tb_mae_20step": round(float(g["tb_mae_20step"]), 5),
            "calibration_2sigma": round(float(g["calibration_coverage"]), 4),
            "planning_allowed": bool(wm["planning_allowed"]),
        }

        if budget == 120 and (rdir / "ensemble.pt").is_file():
            ens = load_saved_ensemble(rdir, cfg)
            z = val_z_scores(ens, val_eps)
            z_all_120.append(z)
            for j, oname in enumerate(WM_OUTPUTS):
                row[f"z_std_{oname}"] = round(float(np.std(z[:, j])), 3)
                row[f"sigma_scale_{oname}"] = round(float(ens.sigma_scale[j]), 3)
            soc_c, tb_c = openloop_curve(ens, val_eps, max_h=30)
            for h in range(1, 31):
                comp_rows.append({
                    "seed": seed,
                    "horizon_s": h,
                    "soc_mae": round(float(soc_c[h - 1]), 6),
                    "tb_mae_K": round(float(tb_c[h - 1]), 5),
                })
        gate_rows.append(row)

    out_tables = ROOT / "reports" / "tables"
    out_figs = ROOT / "reports" / "figures"
    out_tables.mkdir(parents=True, exist_ok=True)
    out_figs.mkdir(parents=True, exist_ok=True)

    df_gates = pd.DataFrame(gate_rows)
    df_gates.to_csv(out_tables / "e3_wm_gates.csv", index=False)
    print(f"wrote {len(df_gates)} rows to {out_tables / 'e3_wm_gates.csv'}")

    df_comp = pd.DataFrame(comp_rows)
    df_comp.to_csv(out_tables / "e3_compounding_error.csv", index=False)
    print(f"wrote {len(df_comp)} rows to {out_tables / 'e3_compounding_error.csv'}")

    # --- 3-panel publication figure ---
    fig, axes = plt.subplots(1, 3, figsize=(15.5, 4.6))

    # Panel A: Open-loop compounding error (h = 1..30) on log scale so curve + gates are both legible
    ax = axes[0]
    grp = df_comp.groupby("horizon_s")
    hs = grp["soc_mae"].mean().index.to_numpy()
    soc_m, soc_s = grp["soc_mae"].mean().to_numpy(), grp["soc_mae"].std().to_numpy()
    tb_m, tb_s = grp["tb_mae_K"].mean().to_numpy(), grp["tb_mae_K"].std().to_numpy()

    l1, = ax.plot(hs, soc_m, color="#2a78d6", lw=2.0, label="SOC MAE (gate < 5×10⁻³ @20s)")
    ax.fill_between(hs, np.maximum(soc_m - soc_s, 1e-7), soc_m + soc_s, color="#2a78d6", alpha=0.18)
    ax.axhline(5e-3, color="#2a78d6", ls="--", lw=1.0, alpha=0.75)
    l2, = ax.plot(hs, tb_m, color="#eb6834", lw=2.0, label="T_b MAE [K] (gate < 0.5 K @20s)")
    ax.fill_between(hs, np.maximum(tb_m - tb_s, 1e-6), tb_m + tb_s, color="#eb6834", alpha=0.18)
    ax.axhline(0.5, color="#eb6834", ls="--", lw=1.0, alpha=0.75)
    ax.axvline(20, color=MUTED, ls=":", lw=1.0)
    ax.set_yscale("log")
    ax.set_ylim(1e-6, 1.5)
    ax.set_xlabel("Open-loop rollout horizon [s]", fontsize=8.5, color=MUTED)
    ax.set_ylabel("Open-loop MAE (log scale: SOC / K)", fontsize=8.5, color=MUTED)
    ax.set_title("A. Compounding error h=1..30 (Round 0, 3 seeds)", fontsize=9.5, loc="left", color=INK)
    ax.legend(fontsize=7.2, frameon=False, loc="upper left", bbox_to_anchor=(0.01, 0.84))
    style(ax)

    # Panel B: Per-output z-spread on validation (D-3 transparency)
    ax = axes[1]
    z_cat = np.vstack(z_all_120)
    z_stds = [float(np.std(z_cat[:, j])) for j in range(len(WM_OUTPUTS))]
    cov2 = [float((np.abs(z_cat[:, j]) <= 2.0).mean()) for j in range(len(WM_OUTPUTS))]
    x = np.arange(len(WM_OUTPUTS))
    ax.bar(x, z_stds, color="#1baf7a", width=0.62, alpha=0.88)
    ax.axhline(1.0, color=INK, ls="--", lw=1.1, label="Ideal Gaussian (z-std = 1.0)")
    for i, (zs, c2) in enumerate(zip(z_stds, cov2)):
        ax.text(i, zs + 0.03, f"{c2*100:.1f}%", ha="center", va="bottom", fontsize=7.2, color=MUTED)
    ax.set_xticks(x, WM_OUTPUTS, rotation=25, fontsize=8)
    ax.set_ylim(0, max(1.35, max(z_stds) + 0.2))
    ax.set_ylabel("Validation z-score std (after fit_sigma_scale)", fontsize=8.5, color=MUTED)
    ax.set_title("B. Post-hoc calibration & z-spread (D-3; labels = 2σ cov.)", fontsize=9.5, loc="left", color=INK)
    ax.legend(fontsize=7.5, frameon=False, loc="upper right")
    style(ax)

    # Panel C: One-step R² vs Round-0 budget (why gates shut off planning at low N)
    ax = axes[2]
    for col, lbl, c in [("r2_dSOC", "ΔSOC R²", "#2a78d6"),
                        ("r2_dTb", "ΔT_b R²", "#eb6834"),
                        ("r2_Erec", "E_rec R²", "#4a3aa7")]:
        bg = df_gates.groupby("budget")[col]
        bs = bg.mean().index.to_numpy()
        m, s = bg.mean().to_numpy(), bg.std().to_numpy()
        ax.errorbar(bs, m, yerr=s, marker="o", lw=1.8, capsize=3, color=c, label=lbl)
    ax.axhline(0.95, color="#c0392b", ls="--", lw=1.2, label="PRD gate (R² ≥ 0.95)")
    ax.set_xticks([20, 40, 80, 120])
    ax.set_ylim(0.75, 1.01)
    ax.set_xlabel("Round-0 training episodes", fontsize=8.5, color=MUTED)
    ax.set_ylabel("Validation one-step R²", fontsize=8.5, color=MUTED)
    ax.set_title("C. Gate reliability vs data budget (E2/E3 link)", fontsize=9.5, loc="left", color=INK)
    ax.legend(fontsize=7.5, frameon=False, loc="lower right")
    style(ax)

    fig.suptitle("Experiment E3 — World-Model Ensemble Quality, Compounding Error, and Calibration (PRD §10.3, §14.2)",
                 fontsize=11, color=INK, x=0.01, ha="left")
    fig.tight_layout()
    fig.savefig(out_figs / "e3_wm_quality.png", dpi=160)
    plt.close(fig)
    print(f"wrote {out_figs / 'e3_wm_quality.png'}")
    print(df_gates[["budget", "seed", "r2_dSOC", "r2_dTb", "r2_Erec", "soc_mae_20step", "tb_mae_20step",
                    "calibration_2sigma", "planning_allowed"]].to_string(index=False))


if __name__ == "__main__":
    main()
