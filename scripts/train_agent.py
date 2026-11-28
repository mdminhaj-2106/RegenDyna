"""Run one Dyna-DQN round (Algorithm 1, PRD 11). Writes runs/<id>/run.json (git hash, config
hashes, seeds, episode manifest -- PRD 15.5).

Usage:
  python scripts/train_agent.py --rounds 0 --k 5 --seed 0                  # Round 0, from scratch
  python scripts/train_agent.py --rounds 0 1 --k 5 --seed 0 \
      --init-q runs/r0_k5_s0/qnet.pt --norm-stats runs/r0_k5_s0/norm_stats.json   # Round 1
Pass --n-updates 1000 for a quick check; the default is config/train.yaml's 100000.
"""
import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "python"))

from regen.training import run_round  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--rounds", type=int, nargs="+", default=[0])
    ap.add_argument("--k", type=int, default=None, help="planning ratio (default config: 5)")
    ap.add_argument("--seed", type=int, default=0)
    ap.add_argument("--n-updates", type=int, default=None)
    ap.add_argument("--init-q", default=None, help="warm-start from a previous round's qnet.pt")
    ap.add_argument("--norm-stats", default=None,
                    help="frozen norm_stats.json; omit for Round 0 (fit on its train split)")
    ap.add_argument("--cql", action="store_true",
                    help="CQL(alpha=1) penalty: PRD 11 divergence fallback (log as a PRD change)")
    ap.add_argument("--al-alpha", type=float, default=0.0,
                    help="advantage-learning alpha (0 = off; PRD_CHANGELOG C4)")
    ap.add_argument("--data-root", default=None,
                    help="dir holding <round>/ subdirs (default data/raw); per-seed refresh data")
    ap.add_argument("--out", default=None, help="default runs/r<rounds>_k<k>_s<seed>")
    args = ap.parse_args()

    k_tag = "cfg" if args.k is None else args.k
    out = args.out or f"runs/r{''.join(map(str, args.rounds))}_k{k_tag}{'_cql' if args.cql else ''}{f'_al{args.al_alpha:g}' if args.al_alpha else ''}_s{args.seed}"
    run = run_round(args.rounds, out, seed=args.seed, k=args.k, n_updates=args.n_updates,
                    init_q=args.init_q, norm_stats=args.norm_stats, cql=args.cql, al_alpha=args.al_alpha,
                    **({"data_root": args.data_root} if args.data_root else {}))
    print(f"done: k requested={run['k_requested']} effective={run['k_effective']}, "
          f"planning gates passed={run['world_model']['planning_allowed']}")
    print(f"artefacts in {out}")


if __name__ == "__main__":
    main()
