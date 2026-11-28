"""Generate PRD §14.2 E2 sample-efficiency figure from e2_metrics.csv and e2_test_metrics.csv.

Outputs: reports/figures/e2_sample_efficiency.png
  - Left panel : Held-out test return (T1-T5, H1 verdict) vs Round-0 episodes {20, 40, 80, 120}
  - Right panel: Dev return (5001-5020, supporting evidence) vs Round-0 episodes {20, 40, 80, 120}
  - Hollow markers indicate arms where PRD §10.3 world-model gates disabled planning (k_eff = 0).
  - Diamond marker at 120 eps shows equal-budget Dyna k=5 (100k total updates).
"""
from __future__ import annotations

from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
INK, MUTED = "#0b0b0b", "#52514e"


def style(ax):
    ax.spines[["top", "right"]].set_visible(False)
    ax.spines[["left", "bottom"]].set_color(MUTED)
    ax.tick_params(colors=MUTED, labelsize=8.5)
    ax.grid(True, color="#e6e5e0", linewidth=0.8)
    ax.set_axisbelow(True)


def plot_panel(ax, df: pd.DataFrame, baselines: dict[str, float], title: str):
    k0 = df[(df.k == 0) & (~df.equal_budget)]
    k5 = df[(df.k == 5) & (~df.equal_budget)]
    k5_eq = df[(df.k == 5) & (df.equal_budget)]

    g0 = k0.groupby("budget")["return"]
    b0, m0, s0 = g0.mean().index.to_numpy(), g0.mean().to_numpy(), g0.std().to_numpy()
    ax.plot(b0, m0, "-o", color="#2a78d6", lw=2.2, ms=6.5, label="DQN k=0 + AL (100k real)")
    ax.fill_between(b0, m0 - s0, m0 + s0, color="#2a78d6", alpha=0.16)

    g5 = k5.groupby("budget")["return"]
    b5, m5, s5 = g5.mean().index.to_numpy(), g5.mean().to_numpy(), g5.std().to_numpy()
    ax.plot(b5, m5, "-", color="#eb6834", lw=2.0, label="Dyna k=5 + AL (PRD 600k)")
    ax.fill_between(b5, m5 - s5, m5 + s5, color="#eb6834", alpha=0.14)

    # Mark each k=5 budget with filled circle if any k_eff>0 else hollow circle (gate failed -> k_eff=0)
    for b, m in zip(b5, m5):
        sub = k5[k5.budget == b]
        n_active = int((sub.k_eff > 0).sum())
        if n_active == 0:
            ax.plot(b, m, "o", color="#eb6834", mfc="white", mew=2.0, ms=7.5, zorder=5)
            ax.annotate("gate fail\n(k_eff=0)", (b, m), xytext=(0, -24), textcoords="offset points",
                        ha="center", fontsize=7.2, color="#c0392b")
        elif n_active < len(sub):
            ax.plot(b, m, "o", color="#eb6834", mfc="#f7c6b0", mew=1.8, ms=7.5, zorder=5)
            ax.annotate(f"{n_active}/{len(sub)} k_eff=5", (b, m), xytext=(0, -18),
                        textcoords="offset points", ha="center", fontsize=7.0, color=MUTED)
        else:
            ax.plot(b, m, "o", color="#eb6834", ms=6.5, zorder=5)

    if len(k5_eq):
        me, se = float(k5_eq["return"].mean()), float(k5_eq["return"].std())
        ax.errorbar([120], [me], yerr=[se], fmt="D", color="#1baf7a", ms=7.5, capsize=4, lw=1.8,
                    zorder=6, label="Dyna k=5 eq + AL (100k total)")

    for lbl, val, col, ls, dy, va in [
        ("B3 myopic", baselines["B3"], "#c4457b", "--", -0.6, "top"),
        ("B2 rule-based", baselines["B2"], "#c48400", ":", 0.6, "bottom"),
    ]:
        ax.axhline(val, color=col, ls=ls, lw=1.3, alpha=0.9)
        ax.text(21, val + dy, f"{lbl} ({val:.1f})", fontsize=7.5, color=col, fontweight="bold", va=va)

    ax.set_xticks([20, 40, 80, 120])
    ax.set_xlim(14, 128)
    lo, hi = ax.get_ylim()
    ax.set_ylim(lo, max(hi, baselines["B3"] + 2.5))
    ax.set_xlabel("Real Round-0 training episodes", fontsize=9, color=MUTED)
    ax.set_ylabel("Mean episode return (locked reward)", fontsize=9, color=MUTED)
    ax.set_title(title, fontsize=10, loc="left", color=INK)
    ax.legend(fontsize=7.8, frameon=False, loc="lower right")
    style(ax)


def main():
    tdir = ROOT / "reports" / "tables"
    dev_df = pd.read_csv(tdir / "e2_metrics.csv")
    test_df = pd.read_csv(tdir / "e2_test_metrics.csv")
    test_all = pd.read_csv(tdir / "test_metrics.csv")
    dev_all = pd.read_csv(tdir / "dev_metrics.csv")

    test_base = {
        "B3": float(test_all[test_all.policy == "B3 myopic"]["return"].mean()),
        "B2": float(test_all[test_all.policy == "B2 rule-based"]["return"].mean()),
    }
    dev_base = {
        "B3": float(dev_all[dev_all.policy == "B3 myopic"]["return"].mean()),
        "B2": float(dev_all[dev_all.policy == "B2 rule-based"]["return"].mean()),
    }

    fig, axes = plt.subplots(1, 2, figsize=(13.2, 5.0))
    plot_panel(axes[0], test_df, test_base, "A. Held-out test set T1–T5 (H1 verdict)")
    plot_panel(axes[1], dev_df, dev_base, "B. Development set 5001–5020 (supporting)")
    fig.suptitle("Experiment E2 — Sample Efficiency vs Real Data Budget (mean ± 1 std over 3 seeds; hollow = gate-disabled)",
                 fontsize=11, color=INK, x=0.01, ha="left")
    fig.tight_layout()
    out = ROOT / "reports" / "figures" / "e2_sample_efficiency.png"
    fig.savefig(out, dpi=160)
    plt.close(fig)
    print(f"wrote {out}")

    for name, df in [("DEV", dev_df), ("TEST", test_df)]:
        print(f"\n=== {name} E2 SUMMARY ===")
        for (b, k, eq), g in df.groupby(["budget", "k", "equal_budget"]):
            ke = "/".join(str(int(x)) for x in g.sort_values("seed")["k_eff"])
            print(f"b={b:3d} k={k} eq={str(eq):5s} k_eff={ke:5s}  mean={g['return'].mean():6.2f} ± {g['return'].std():5.2f}")


if __name__ == "__main__":
    main()
