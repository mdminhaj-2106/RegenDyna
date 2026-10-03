"""Train the world-model ensemble for one round and print the quality gates (PRD 10).

Usage: python scripts/train_wm.py --rounds 0 --seed 0 --out runs/wm_r0_s0
Writes ensemble.pt and run.json (PRD 15.5) into --out.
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
    ap.add_argument("--seed", type=int, default=0)
    ap.add_argument("--out", required=True)
    args = ap.parse_args()
    # Only the world model: k=0 skips the Q-net, and n_updates=0 makes the agent loop a no-op.
    run = run_round(args.rounds, args.out, seed=args.seed, k=0, n_updates=0)
    wm = run["world_model"]
    print("validation NLL per member:", [round(v, 4) for v in wm["val_nll_per_member"]])
    for name, value in wm["gates"].items():
        ok = wm["gate_detail"][{"calibration_coverage": "calibration"}.get(name, name)]
        print(f"  {name:20s} {value:10.4f}  {'PASS' if ok else 'FAIL'}")
    print("planning allowed:", wm["planning_allowed"])


if __name__ == "__main__":
    main()
