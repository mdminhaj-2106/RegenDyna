"""E2 data-budget grid and the equal-budget H1 check (PRD 14.2, sprint decision D-6 in issue #1).

Each arm calls training.run_round on a nested Round-0 subset (dataset.nested_budgets, stratified by
behaviour policy) and writes runs/<prefix>_b<budget>_k<k>[_eq]_s<seed>/. Norm stats stay frozen
from the given Round-0 norm_stats.json (PRD 9.3). CQL + AL 0.9 match the frozen agent (C1, C4).

Equal budget (--equal-budget): k=5 with n_updates/(1+k) real updates, so k=5 does the same total
number of gradient steps as k=0 (100k). This separates "imagination" from "more updates" (STATUS s9).

Arms run in parallel processes (one torch thread each by default). Skips arms whose run.json exists.

Usage:
  python scripts/run_ablation.py --norm-stats runs/r0_k0_cql_al0.9_s0/norm_stats.json \
      --budgets 20 40 120 --ks 0 5 --seeds 0 1 2 --equal-budget --workers 5
  python scripts/run_ablation.py ... --n-updates 500 --budgets 20 --seeds 0   # smoke test
"""
import argparse
import json
import os
import sys
import time
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "python"))


def run_arm(arm, args):
    import torch
    torch.set_num_threads(args.threads)
    from regen.training import run_round
    out = Path(arm["out"])
    logf = open(out.parent / f"{out.name}.log", "a", buffering=1)
    log = lambda m: print(m, file=logf)  # noqa: E731
    t0 = time.time()
    run = run_round([0], str(out), seed=arm["seed"], k=arm["k"], n_updates=arm["n_updates"],
                    norm_stats=args.norm_stats, data_root=args.data_root, log=log, cql=True,
                    al_alpha=args.al_alpha, episode_ids=arm["episode_ids"])
    run["ablation"] = {k: v for k, v in arm.items() if k != "episode_ids"}
    (out / "run.json").write_text(json.dumps(run, indent=1, default=float))
    return arm["out"], run["k_effective"], round(time.time() - t0)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--norm-stats", required=True, help="frozen Round-0 norm_stats.json")
    ap.add_argument("--data-root", default=str(ROOT / "data" / "raw"))
    ap.add_argument("--budgets", type=int, nargs="+", default=[20, 40, 80, 120])
    ap.add_argument("--ks", type=int, nargs="+", default=[0, 5])
    ap.add_argument("--seeds", type=int, nargs="+", default=[0, 1, 2])
    ap.add_argument("--equal-budget", action="store_true",
                    help="also run k=5 at the largest budget with n_updates/6 real updates")
    ap.add_argument("--n-updates", type=int, default=None, help="default config 100000")
    ap.add_argument("--al-alpha", type=float, default=0.9)
    ap.add_argument("--subset-seed", type=int, default=0, help="nested_budgets shuffle seed")
    ap.add_argument("--prefix", default="e2")
    ap.add_argument("--workers", type=int, default=max(1, (os.cpu_count() or 2) // 2))
    ap.add_argument("--threads", type=int, default=1)
    args = ap.parse_args()

    import yaml
    from regen.dataset import load_round, nested_budgets
    metas = [m for _, m in load_round(Path(args.data_root) / "0")]
    subsets = nested_budgets(metas, budgets=tuple(args.budgets), seed=args.subset_seed)
    n_upd = args.n_updates or yaml.safe_load((ROOT / "config" / "train.yaml").read_text())["updates_per_round"]

    arms = []
    for b in args.budgets:
        for k in args.ks:
            for s in args.seeds:
                arms.append(dict(budget=b, k=k, seed=s, n_updates=n_upd, equal_budget=False))
    if args.equal_budget:
        b = max(args.budgets)
        for s in args.seeds:
            arms.append(dict(budget=b, k=5, seed=s, n_updates=n_upd // 6, equal_budget=True))
    for a in arms:
        a["episode_ids"] = subsets[a["budget"]]
        a["n_episodes"] = len(a["episode_ids"])
        a["out"] = str(ROOT / "runs" / f"{args.prefix}_b{a['budget']}_k{a['k']}{'_eq' if a['equal_budget'] else ''}_s{a['seed']}")
    todo = [a for a in arms if not (Path(a["out"]) / "run.json").exists()]
    print(f"{len(arms)} arms, {len(todo)} to run, {args.workers} workers", flush=True)
    for a in todo:
        Path(a["out"]).parent.mkdir(parents=True, exist_ok=True)

    with ProcessPoolExecutor(max_workers=args.workers) as ex:
        futs = {ex.submit(run_arm, a, args): a for a in todo}
        for f in as_completed(futs):
            try:
                out, k_eff, dt = f.result()
                print(f"DONE {Path(out).name} k_eff={k_eff} {dt}s", flush=True)
            except Exception as e:  # report, keep the other arms going
                print(f"FAILED {Path(futs[f]['out']).name}: {e!r}", flush=True)


if __name__ == "__main__":
    main()
