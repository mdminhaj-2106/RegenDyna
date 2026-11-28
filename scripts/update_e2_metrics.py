"""Build reports/tables/e2_metrics.csv from Simulink dev eval logs + run.json manifests.

Columns: budget,k,equal_budget,seed,return (mean dev return over seeds 5001-5020).
Reads:
  - Frozen budget-120 runs: runs/r0_k{0,5}_cql_al0.9_s{0,1,2} + data/eval/dev_r0_k{0,5}_cql_al0.9_s{0,1,2}
  - E2 ablation runs: runs/e2_b<B>_k<K>[_eq]_s<S> + data/eval/dev_e2_b<B>_k<K>[_eq]_s<S>

No hand-edited numbers: every value is computed directly from the Simulink Parquet logs.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "python"))

from regen.eval.metrics import episode_metrics  # noqa: E402

E2_RE = re.compile(r"^e2_b(\d+)_k(\d+)(_eq)?_s(\d+)$")
R0_RE = re.compile(r"^r0_k(\d+)_cql_al0\.9_s(\d+)$")


def mean_dev_return(eval_dir: Path) -> tuple[float, int]:
    pqs = sorted(eval_dir.glob("dev_p20_s*.parquet"))
    if not pqs:
        return float("nan"), 0
    rets = [episode_metrics(pd.read_parquet(p))["return"] for p in pqs]
    return float(sum(rets) / len(rets)), len(rets)


def collect_rows(eval_root: Path, runs_root: Path) -> pd.DataFrame:
    rows = []
    seen = set()
    for eval_dir in sorted(eval_root.glob("dev_*")):
        if not eval_dir.is_dir():
            continue
        run_name = eval_dir.name[len("dev_"):]
        m_e2 = E2_RE.match(run_name)
        m_r0 = R0_RE.match(run_name)
        if m_e2:
            budget = int(m_e2.group(1))
            k = int(m_e2.group(2))
            eq = bool(m_e2.group(3))
            seed = int(m_e2.group(4))
        elif m_r0:
            budget = 120
            k = int(m_r0.group(1))
            eq = False
            seed = int(m_r0.group(2))
        else:
            continue

        # Verify against run.json if present
        rj = runs_root / run_name / "run.json"
        if rj.is_file():
            meta = json.loads(rj.read_text())
            k = int(meta.get("k_requested", k))
            seed = int(meta.get("seed", seed))

        ret, n_eps = mean_dev_return(eval_dir)
        if n_eps == 0:
            continue
        key = (budget, k, eq, seed)
        # Prefer explicit e2_b120_* over frozen r0_* if both exist
        if key in seen and m_r0:
            continue
        seen.add(key)
        rows = [r for r in rows if (r["budget"], r["k"], r["equal_budget"], r["seed"]) != key]
        rows.append({
            "budget": budget,
            "k": k,
            "equal_budget": eq,
            "seed": seed,
            "return": round(ret, 4),
        })

    df = pd.DataFrame(rows, columns=["budget", "k", "equal_budget", "seed", "return"])
    if len(df):
        df = df.sort_values(["budget", "k", "equal_budget", "seed"]).reset_index(drop=True)
    return df


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--eval-root", default=str(ROOT / "data" / "eval"))
    ap.add_argument("--runs-root", default=str(ROOT / "runs"))
    ap.add_argument("--out", default=str(ROOT / "reports" / "tables" / "e2_metrics.csv"))
    args = ap.parse_args()

    df = collect_rows(Path(args.eval_root), Path(args.runs_root))
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(out, index=False)
    print(f"wrote {len(df)} rows to {out}")
    if len(df):
        print(df.to_string(index=False))


if __name__ == "__main__":
    main()
