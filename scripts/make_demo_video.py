"""Generate a 3-minute animated demo video of T3 (ghat descent) from Simulink eval logs (PRD G6).

Reads the real T3 Parquet logs (never synthetic data) and renders a 1280x720 H.264 MP4 via
matplotlib FuncAnimation + ffmpeg (~180 s duration):
  - Panel 1: Speed (km/h) & road grade (%) over the 17 km ghat route (3 km flat -> 12 km -7% -> 2 km flat)
  - Panel 2: Regen share u_cmd (DQN k=0 + AL frozen median seed 0, Dyna k=5 eq + AL, B1, B3)
  - Panel 3: Battery SOC crossing the 0.90 f_SOC derating knee + live f_SOC(SOC) factor
  - Panel 4: Cumulative recovered energy E_rec [Wh] + live telemetry HUD

Usage:
  .venv/bin/python scripts/make_demo_video.py --out reports/demo_T3.mp4
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.animation as animation  # noqa: E402
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "python"))

from regen.limits import load_limit_params  # noqa: E402


def compute_f_soc(soc: np.ndarray, lp) -> np.ndarray:
    return np.interp(soc, lp.f_soc[0], lp.f_soc[1])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(ROOT / "reports" / "demo_T3.mp4"))
    ap.add_argument("--duration-s", type=float, default=180.0, help="target video length in seconds")
    ap.add_argument("--fps", type=int, default=10)
    args = ap.parse_args()

    lp = load_limit_params()
    base = ROOT / "data" / "eval"
    series = {
        "DQN k=0 + AL (frozen s0)": (base / "test_r0_k0_cql_al0.9_s0" / "test_p20_T3.parquet", "#2a78d6", 2.2),
        "Dyna k=5 eq + AL (s1)": (base / "test_e2_b120_k5_eq_s1" / "test_p20_T3.parquet", "#1baf7a", 1.8),
        "B1 max-regen": (base / "test_baselines" / "test_p1_T3.parquet", "#eb6834", 1.5),
        "B3 myopic": (base / "test_baselines" / "test_p3_T3.parquet", "#e87ba4", 1.3),
        "B2 rule-based": (base / "test_baselines" / "test_p2_T3.parquet", "#eda100", 1.2),
    }

    logs = {lbl: pd.read_parquet(p) for lbl, (p, _, _) in series.items()}
    ref = logs["B1 max-regen"]
    t = ref["t"].to_numpy(float)
    v_kph = ref["v"].to_numpy(float) * 3.6
    grade_pct = ref["grade"].to_numpy(float) * 100.0
    dist_km = np.cumsum(ref["v"].to_numpy(float)) / 1000.0
    n_steps = len(t)

    # Precompute cumulative E_rec and f_SOC for each policy
    cum_erec = {lbl: df["E_rec"].to_numpy(float).cumsum() for lbl, df in logs.items()}
    soc_arr = {lbl: df["SOC"].to_numpy(float) for lbl, df in logs.items()}
    u_arr = {lbl: np.where(df["braking"].to_numpy(bool), df["u_cmd"].to_numpy(float), np.nan)
             for lbl, df in logs.items()}
    fsoc_b1 = compute_f_soc(soc_arr["B1 max-regen"], lp)
    fsoc_dqn = compute_f_soc(soc_arr["DQN k=0 + AL (frozen s0)"], lp)

    # Map video frames evenly across the full T3 episode (plus a 5 s final hold)
    hold_frames = int(5 * args.fps)
    anim_frames = int(round(args.duration_s * args.fps)) - hold_frames
    step_indices = np.round(np.linspace(1, n_steps - 1, anim_frames)).astype(int)
    frame_steps = np.concatenate([step_indices, np.full(hold_frames, n_steps - 1, dtype=int)])

    # Dark engineering blueprint aesthetic matching presentation v2
    BG = "#0c131d"
    PANEL = "#111b29"
    GRID = "#223247"
    INK = "#e8f0f8"
    MUTED = "#8fa3bc"
    WARN = "#ff5c5c"
    VOLT = "#f2c94c"

    plt.rcParams.update({
        "figure.facecolor": BG,
        "axes.facecolor": PANEL,
        "axes.edgecolor": GRID,
        "axes.labelcolor": INK,
        "text.color": INK,
        "xtick.color": MUTED,
        "ytick.color": MUTED,
        "grid.color": GRID,
    })

    fig = plt.figure(figsize=(12.8, 7.2), dpi=100)
    gs = fig.add_gridspec(4, 1, height_ratios=[1.15, 1.0, 1.15, 1.1], hspace=0.32,
                          left=0.075, right=0.92, top=0.86, bottom=0.07)
    axes = [fig.add_subplot(gs[i]) for i in range(4)]

    title_txt = fig.text(0.075, 0.945,
                         "RegenDyna · Held-Out Test T3: 12 km Ghat Descent (−7% avg, 30 °C, SOC₀ = 0.85)",
                         fontsize=13, fontweight="bold", color=INK)
    hud_txt = fig.text(0.075, 0.90, "", fontsize=10, family="monospace", color=VOLT)

    # Panel 0: Speed & Grade (static faint full trace + animated live trace)
    ax0 = axes[0]
    ax0.plot(t, v_kph, color="#334a66", lw=1.0, alpha=0.5)
    line_v, = ax0.plot([], [], color="#56ccf2", lw=2.0, label="Speed [km/h]")
    ax0.set_xlim(0, t[-1])
    ax0.set_ylim(-2, 65)
    ax0.set_ylabel("Speed [km/h]", fontsize=8.5)
    ax0.grid(True, alpha=0.45)

    ax0g = ax0.twinx()
    ax0g.fill_between(t, 0, grade_pct, color="#ff6b6b", alpha=0.14)
    line_g, = ax0g.plot([], [], color="#ff8a80", lw=1.3, alpha=0.9, label="Grade [%]")
    ax0g.set_ylim(-10, 2)
    ax0g.set_ylabel("Grade [%]", fontsize=8.5, color="#ff8a80")
    ax0g.tick_params(axis="y", colors="#ff8a80")
    ax0g.spines["top"].set_visible(False)
    ax0.set_title("1. Exogenous Drive Cycle & Ghat Grade (identical motion under every controller)",
                  fontsize=9, loc="left", color=MUTED, pad=3)

    # Panel 1: Regen share u_cmd while braking
    ax1 = axes[1]
    u_lines = {}
    for lbl, (_, col, lw) in series.items():
        ln, = ax1.plot([], [], color=col, lw=lw, label=lbl)
        u_lines[lbl] = ln
    ax1.set_xlim(0, t[-1])
    ax1.set_ylim(-0.05, 1.12)
    ax1.set_ylabel("Regen share u", fontsize=8.5)
    ax1.grid(True, alpha=0.45)
    ax1.legend(loc="upper left", bbox_to_anchor=(0.0, 1.24), ncol=5, frameon=False, fontsize=7.8)

    # Panel 2: SOC crossing 0.90 derating knee + f_SOC
    ax2 = axes[2]
    ax2.axhline(0.90, color=WARN, ls="--", lw=1.2, alpha=0.85)
    ax2.text(25, 0.9015, "f_SOC derating knee (SOC = 0.90)", color=WARN, fontsize=7.8)
    soc_lines = {}
    for lbl, (_, col, lw) in series.items():
        ln, = ax2.plot([], [], color=col, lw=lw)
        soc_lines[lbl] = ln
    ax2.set_xlim(0, t[-1])
    ax2.set_ylim(0.835, 0.915)
    ax2.set_ylabel("Battery SOC", fontsize=8.5)
    ax2.grid(True, alpha=0.45)

    ax2f = ax2.twinx()
    line_fsoc_b1, = ax2f.plot([], [], color="#eb6834", ls=":", lw=1.4, alpha=0.85, label="f_SOC (B1)")
    line_fsoc_dqn, = ax2f.plot([], [], color="#2a78d6", ls="-.", lw=1.4, alpha=0.9, label="f_SOC (DQN)")
    ax2f.set_ylim(0.88, 1.02)
    ax2f.set_ylabel("f_SOC factor", fontsize=8.5, color=MUTED)
    ax2f.spines["top"].set_visible(False)
    ax2.set_title("3. Battery SOC Saturation & Active Regen Limit Derating (f_SOC)",
                  fontsize=9, loc="left", color=MUTED, pad=3)

    # Panel 3: Cumulative E_rec [Wh]
    ax3 = axes[3]
    e_lines = {}
    for lbl, (_, col, lw) in series.items():
        ln, = ax3.plot([], [], color=col, lw=lw)
        e_lines[lbl] = ln
    ax3.set_xlim(0, t[-1])
    ax3.set_ylim(0, 3250)
    ax3.set_ylabel("Cumul. E_rec [Wh]", fontsize=8.5)
    ax3.set_xlabel("Time [s]  (T3 Ghat Descent: 0–215 s flat approach · 215–1220 s −7% descent · 1220–1369 s flat exit)",
                   fontsize=8.5)
    ax3.grid(True, alpha=0.45)
    ax3.set_title("4. Cumulative Recovered Energy [Wh]  (B0 friction-only = 0 Wh)",
                  fontsize=9, loc="left", color=MUTED, pad=3)

    # Synchronized vertical playheads across all 4 panels
    cursors = [ax.axvline(0, color=VOLT, lw=1.0, alpha=0.7) for ax in axes]
    for ax in axes:
        ax.spines["top"].set_visible(False)
        ax.spines["right"].set_visible(False)

    def update(frame_idx):
        k = int(frame_steps[frame_idx])
        tk = t[:k + 1]
        line_v.set_data(tk, v_kph[:k + 1])
        line_g.set_data(tk, grade_pct[:k + 1])
        for lbl in series:
            u_lines[lbl].set_data(tk, u_arr[lbl][:k + 1])
            soc_lines[lbl].set_data(tk, soc_arr[lbl][:k + 1])
            e_lines[lbl].set_data(tk, cum_erec[lbl][:k + 1])
        line_fsoc_b1.set_data(tk, fsoc_b1[:k + 1])
        line_fsoc_dqn.set_data(tk, fsoc_dqn[:k + 1])
        for c in cursors:
            c.set_xdata([t[k], t[k]])

        dqn_e = cum_erec["DQN k=0 + AL (frozen s0)"][k]
        dyna_e = cum_erec["Dyna k=5 eq + AL (s1)"][k]
        b1_e = cum_erec["B1 max-regen"][k]
        b2_e = cum_erec["B2 rule-based"][k]
        hud_txt.set_text(
            f"t={t[k]:4.0f}s | dist={dist_km[k]:5.2f} km | v={v_kph[k]:4.1f} km/h | grade={grade_pct[k]:+5.1f}% | "
            f"SOC(DQN/B1)={soc_arr['DQN k=0 + AL (frozen s0)'][k]:.3f}/{soc_arr['B1 max-regen'][k]:.3f} | "
            f"E_rec [Wh] DQN:{dqn_e:4.0f}  Dyna-eq:{dyna_e:4.0f}  B1:{b1_e:4.0f}  B2:{b2_e:4.0f}"
        )
        return [line_v, line_g, line_fsoc_b1, line_fsoc_dqn, hud_txt, *cursors,
                *u_lines.values(), *soc_lines.values(), *e_lines.values()]

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    anim = animation.FuncAnimation(fig, update, frames=len(frame_steps), interval=1000 / args.fps, blit=True)
    writer = animation.FFMpegWriter(
        fps=args.fps,
        codec="libx264",
        bitrate=1800,
        extra_args=["-pix_fmt", "yuv420p", "-movflags", "+faststart"],
    )
    print(f"Rendering {len(frame_steps)} frames ({len(frame_steps)/args.fps:.1f} s) to {out_path} ...", flush=True)
    anim.save(str(out_path), writer=writer, dpi=100)
    plt.close(fig)
    print(f"Done: {out_path} ({out_path.stat().st_size / 1e6:.2f} MB)")


if __name__ == "__main__":
    main()
