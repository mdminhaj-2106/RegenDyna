"""Generate dev-set tables and figures from Simulink eval logs into reports/ (PRD 14, goal G5).

No hand-edited numbers: everything below is computed from data/eval/* and runs/*/run.json.

Usage:
  python scripts/make_figures.py --agent "Dyna k=5=data/eval/dev_r0_k5_cql_s0" \
      --agent "DQN k=0=data/eval/dev_r0_k0_cql_s0" --runs runs/r0_k5_cql_s0 runs/r0_k0_cql_s0

ponytail: dev set only (seeds 5001-5020, training distribution). E1-E4 on the PRD 9.4 test set
(T1-T5) reuse episode_metrics/plot code here once the final policy is frozen.
"""
import argparse
import json
import sys
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "python"))

from regen.eval.metrics import episode_metrics  # noqa: E402

BASELINES = {0: "B0 friction", 1: "B1 max-regen", 2: "B2 rule-based", 3: "B3 myopic"}
# Fixed categorical order (dataviz reference palette); colour follows the policy, never its rank.
PALETTE = ["#2a78d6", "#1baf7a", "#eb6834", "#eda100", "#4a3aa7", "#e87ba4", "#008300"]
INK, MUTED = "#0b0b0b", "#52514e"
PANELS = [("return", "Return (locked reward)", "higher is better"),
          ("eta_rec", "Recovery efficiency  η_rec", "higher is better"),
          ("degradation_D", "Degradation proxy D", "lower is better"),
          ("peak_c_chg", "Peak charge C-rate", "lower is better"),
          ("deficit_gt5_share", "Braking steps with deficit > 5%", "lower is better"),
          ("mean_du", "Mean |Δu| while braking", "lower is better")]


def load_eval(baseline_dir, agents, split="dev"):
    rows = []
    if split == "test":
        for p in sorted(Path(baseline_dir).glob("test_p*_T*.parquet")):
            parts = p.stem.split("_")
            pid, tid = int(parts[1][1:]), parts[2]
            if pid in BASELINES:
                rows.append({"policy": BASELINES[pid], "seed": tid, "path": p})
        for label, dirs in agents:
            for run, d in enumerate(dirs.split(",")):
                for p in sorted(Path(d).glob("test_p20_T*.parquet")):
                    tid = p.stem.split("_")[2]
                    rows.append({"policy": label, "seed": tid, "run": run, "path": p})
    else:
        for p in sorted(Path(baseline_dir).glob("dev_p*_s*.parquet")):
            pid, seed = int(p.stem.split("_")[1][1:]), int(p.stem.split("_s")[1])
            if pid in BASELINES:
                rows.append({"policy": BASELINES[pid], "seed": seed, "path": p})
        for label, dirs in agents:   # dirs: comma-separated eval dirs, one per training seed
            for run, d in enumerate(dirs.split(",")):
                for p in sorted(Path(d).glob("dev_p20_s*.parquet")):
                    rows.append({"policy": label, "seed": int(p.stem.split("_s")[1]), "run": run,
                                 "path": p})
    out = []
    for r in rows:
        m = episode_metrics(pd.read_parquet(r["path"]))
        out.append({"policy": r["policy"], "seed": r["seed"], "run": r.get("run", 0), **m})
    return pd.DataFrame(out)


def summary_table(df, order, split="dev"):
    cols = [c for c, _, _ in PANELS] + ["E_rec_Wh", "net_Wh_per_km", "max_T_b", "max_deficit",
                                        "mean_u_braking"]
    g = df.groupby("policy")[cols]
    mean, std = g.mean().loc[order], g.std().loc[order]
    ref = df[df.policy == "B1 max-regen"].groupby("seed").mean(numeric_only=True)
    lines = ["| policy | " + " | ".join(cols) + " | return > B1 (scenarios) |",
             "|---" * (len(cols) + 2) + "|"]
    for pol in order:
        sub = df[df.policy == pol].groupby("seed").mean(numeric_only=True)   # mean over train seeds
        wins = int((sub["return"] > ref["return"].reindex(sub.index)).sum()) if len(ref) else 0
        cells = [f"{mean.loc[pol, c]:.3g} ± {std.loc[pol, c]:.2g}" for c in cols]
        lines.append(f"| {pol} | " + " | ".join(cells) + f" | {wins}/{len(sub)} |")
    lines += ["", f"Mean {split} return per training seed (each over all {split} scenarios):", "",
              "| policy | " + " | ".join(f"seed {r}" for r in sorted(df.run.unique())) + " |",
              "|---" * (df.run.nunique() + 1) + "|"]
    for pol in order:
        per = df[df.policy == pol].groupby("run")["return"].mean()
        if len(per) > 1:
            lines.append(f"| {pol} | " + " | ".join(f"{v:.1f}" for v in per) + " |")
    return "\n".join(lines)


def style(ax):
    ax.spines[["top", "right"]].set_visible(False)
    ax.spines[["left", "bottom"]].set_color(MUTED)
    ax.tick_params(colors=MUTED, labelsize=8)
    ax.grid(axis="y", color="#e6e5e0", linewidth=0.8)
    ax.set_axisbelow(True)


def bars(df, order, colors, path, split="dev"):
    fig, axes = plt.subplots(2, 3, figsize=(15, 7))
    for ax, (col, title, note) in zip(axes.flat, PANELS):
        means = [df[df.policy == p][col].mean() for p in order]
        stds = [df[df.policy == p][col].std() for p in order]
        x = np.arange(len(order))
        ax.bar(x, means, width=0.7, color=[colors[p] for p in order], yerr=stds,
               error_kw={"ecolor": MUTED, "elinewidth": 1, "capsize": 3})
        for i, p in enumerate(order):   # per-scenario dots show the spread, not just the mean
            v = df[df.policy == p][col].to_numpy()
            ax.scatter(np.full(len(v), i) + np.linspace(-0.2, 0.2, len(v)), v, s=6, color=INK,
                       alpha=0.35, linewidths=0, zorder=3)
        ax.set_xticks(x, [p.replace(" ", "\n", 1) for p in order], fontsize=6.5, color=INK)
        ax.set_title(f"{title}\n", fontsize=10, color=INK, loc="left")
        ax.text(0, 1.02, note, transform=ax.transAxes, fontsize=7.5, color=MUTED)
        style(ax)
    n = df.seed.nunique()
    label = "PRD 9.4 held-out test scenarios (T1–T5)" if split == "test" else f"{n} held-out dev scenarios"
    fig.suptitle(f"Simulink evaluation on {label} (mean ± 1 std, dots = scenarios)",
                 fontsize=11, color=INK, x=0.01, ha="left")
    fig.tight_layout()
    fig.savefig(path, dpi=160)
    plt.close(fig)


def timeseries(paths, colors, seed, path, t_window=None, split="dev"):
    logs = {pol: pd.read_parquet(p) for pol, p in paths.items()}
    ref = next(iter(logs.values()))
    if t_window is None:
        if split == "test":
            t_window = (0, len(ref))   # full held-out episode (E4: T3 full descent / T4 full US06)
        else:   # 3-minute window where the agent's u differs most from B1's
            u = [d["u_cmd"] for d in logs.values()]
            diff = (u[0] - u[1]).abs().rolling(180, center=True).sum().fillna(0)
            c = int(diff.idxmax())
            t_window = (max(0, c - 90), min(len(ref), c + 90))
    sl = slice(*t_window)
    n_panels = 6 if split == "test" else 4
    fig, axes = plt.subplots(n_panels, 1, figsize=(11.5, 11.2 if split == "test" else 8.5), sharex=True)
    t = ref["t"].iloc[sl]
    axes[0].plot(t, ref["v"].iloc[sl] * 3.6, color=INK, lw=1.5)
    axes[0].set_ylabel("speed\n[km/h]", fontsize=8, color=MUTED)
    ax2 = axes[0].twinx()   # shaded braking request: context band, not a second y-scale of data
    ax2.fill_between(t, 0, ref["T_req"].iloc[sl].where(ref["braking"].iloc[sl], 0), color="#e6e5e0",
                     step="post")
    ax2.set_yticks([])
    ax2.set_zorder(-1)
    axes[0].set_zorder(1)
    axes[0].patch.set_visible(False)
    axes[0].set_title("Speed (line) and braking request (grey band) are identical for every policy",
                      fontsize=9, color=INK, loc="left")
    for pol, d in reversed(list(logs.items())):   # agent drawn last = on top
        kw = {"color": colors[pol], "lw": 2.0 if pol == next(iter(logs)) else 1.3, "label": pol}
        axes[1].step(t, d["u_cmd"].iloc[sl], where="post", **kw)
        axes[2].plot(t, d["c_chg"].iloc[sl], **kw)
        axes[3].plot(t, d["E_rec"].iloc[sl].cumsum(), **kw)
        if split == "test":
            axes[4].plot(t, d["SOC"].iloc[sl], **kw)
            axes[5].plot(t, d["T_b"].iloc[sl], **kw)
    axes[1].set_ylabel("regen share u", fontsize=8, color=MUTED)
    axes[2].set_ylabel("charge C-rate", fontsize=8, color=MUTED)
    axes[3].set_ylabel("recovered\nenergy [Wh]", fontsize=8, color=MUTED)
    if split == "test":
        axes[4].axhline(0.90, color="#c0392b", ls="--", lw=1.0, alpha=0.7)
        axes[4].set_ylabel("SOC\n(0.90 derate)", fontsize=8, color=MUTED)
        axes[5].axhline(45.0, color="#c0392b", ls="--", lw=1.0, alpha=0.7)
        axes[5].set_ylabel("T_b [°C]\n(45 °C limit)", fontsize=8, color=MUTED)
        axes[5].set_xlabel("time [s]", fontsize=8, color=MUTED)
    else:
        axes[3].set_xlabel("time [s]", fontsize=8, color=MUTED)
    axes[1].legend(fontsize=8, frameon=False, ncol=len(logs), loc="upper left",
                   bbox_to_anchor=(0, 1.28))
    for ax in axes:
        style(ax)
    prefix_lbl = "Test" if split == "test" else "Dev"
    fig.suptitle(f"{prefix_lbl} scenario {seed}: what each policy does with the same braking events",
                 fontsize=11, color=INK, x=0.01, ha="left")
    fig.tight_layout()
    fig.savefig(path, dpi=160)
    plt.close(fig)


def training_curves(runs, colors_list, path):
    fig, ax = plt.subplots(figsize=(7, 3.8))
    for i, r in enumerate(runs):
        d = json.loads((Path(r) / "run.json").read_text())
        h = d["probe_history"]
        lbl = (f"{Path(r).name} (k={d['k_effective']}{', CQL' if d.get('cql') else ''}"
               f"{', AL ' + format(d['al_alpha'], 'g') if d.get('al_alpha') else ''})")
        ax.plot([p["update"] for p in h], [p["mean_max_q"] for p in h], color=colors_list[i % len(colors_list)],
                lw=2, label=lbl)
        scale = d["return_scale"]
    ax.set_yscale("log")
    ax.axhspan(0.5, 3 * scale, color="#e6e5e0", zorder=0)
    ax.text(0.99, 0.02, "below 3× return scale (PRD 11 divergence threshold); log axis", transform=ax.transAxes,
            ha="right", fontsize=7.5, color=MUTED)
    ax.set_xlabel("gradient updates on real data", fontsize=8, color=MUTED)
    ax.set_ylabel("mean max_a Q on probe set", fontsize=8, color=MUTED)
    ax.legend(fontsize=8, frameon=False)
    ax.set_title("Q-value stability during training", fontsize=10, color=INK, loc="left")
    style(ax)
    fig.tight_layout()
    fig.savefig(path, dpi=160)
    plt.close(fig)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--split", choices=["dev", "test"], default="dev")
    ap.add_argument("--baselines", default=None)
    ap.add_argument("--agent", action="append", default=[], help='"label=eval_dir"')
    ap.add_argument("--runs", nargs="*", default=[], help="run dirs for the training curve")
    ap.add_argument("--seed", default=None, help="scenario for time-series plot (int for dev, T1..T5 for test)")
    ap.add_argument("--out", default="reports")
    args = ap.parse_args()

    split = args.split
    baselines = args.baselines or ("data/eval/test_baselines" if split == "test" else "data/eval/dev_baselines")
    agents = [tuple(a.rsplit("=", 1)) for a in args.agent]
    df = load_eval(baselines, agents, split=split)
    order = [a for a, _ in agents] + [b for b in BASELINES.values() if b in set(df.policy)]
    # Baselines keep fixed slots across every run; agents take the remaining slots in order.
    base_slot = {"B0 friction": 4, "B1 max-regen": 2, "B2 rule-based": 3, "B3 myopic": 5}
    free = [c for i, c in enumerate(PALETTE) if i not in base_slot.values()]
    colors = {p: PALETTE[base_slot[p]] if p in base_slot else free.pop(0) for p in order}
    out = Path(args.out)
    (out / "figures").mkdir(parents=True, exist_ok=True)
    (out / "tables").mkdir(parents=True, exist_ok=True)

    prefix = "test" if split == "test" else "dev"
    df.to_csv(out / "tables" / f"{prefix}_metrics.csv", index=False)
    (out / "tables" / f"{prefix}_summary.md").write_text(summary_table(df, order, split=split) + "\n")
    bars(df, order, colors, out / "figures" / f"{prefix}_bars.png", split=split)

    if split == "test":
        t_targets = [args.seed] if args.seed else [t for t in ("T3", "T4") if t in set(df.seed)]
        for tid in t_targets:
            paths = {lbl: Path(d.split(",")[0]) / f"test_p20_{tid}.parquet" for lbl, d in agents[:1]
                     if (Path(d.split(",")[0]) / f"test_p20_{tid}.parquet").is_file()}
            for pid, lbl in [(1, "B1 max-regen"), (3, "B3 myopic")]:
                bp = Path(baselines) / f"test_p{pid}_{tid}.parquet"
                if bp.is_file():
                    paths[lbl] = bp
            if len(paths) >= 2:
                timeseries(paths, colors, tid, out / "figures" / f"test_timeseries_{tid}.png", split="test")
    else:
        seed = int(args.seed) if args.seed is not None else None
        if seed is None and agents:   # scenario where the agent's behaviour departs most from B1
            dif = {}
            for sd in df[df.policy == order[0]].seed.unique():
                a = pd.read_parquet(Path(agents[0][1].split(",")[0]) / f"dev_p20_s{sd:04d}.parquet")
                b = pd.read_parquet(Path(baselines) / f"dev_p1_s{sd:04d}.parquet")
                dif[sd] = float((a["u_cmd"] - b["u_cmd"]).abs().sum())
            seed = int(max(dif, key=dif.get))
        if seed is not None:
            paths = {lbl: Path(d.split(",")[0]) / f"dev_p20_s{seed:04d}.parquet" for lbl, d in agents[:1]}
            paths["B1 max-regen"] = Path(baselines) / f"dev_p1_s{seed:04d}.parquet"   # 2nd = window ref
            paths["B3 myopic"] = Path(baselines) / f"dev_p3_s{seed:04d}.parquet"
            timeseries(paths, colors, seed, out / "figures" / f"dev_timeseries_s{seed}.png")
    if args.runs:
        training_curves(args.runs, PALETTE, out / "figures" / "training_q.png")
    print(summary_table(df, order, split=split))
    print(f"figures + tables in {out}/")


if __name__ == "__main__":
    main()
