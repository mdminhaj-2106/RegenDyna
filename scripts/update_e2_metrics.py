"""Build reports/tables/e2_metrics.csv (dev) and e2_test_metrics.csv (T1-T5) from Simulink logs.

Columns: budget,k,k_eff,equal_budget,seed,return
  - e2_metrics.csv      : mean dev return over seeds 5001-5020 (from data/eval/dev_*)
  - e2_test_metrics.csv : mean test return over T1-T5 (from data/eval/test_*)
  - k_eff               : effective planning ratio from run.json (0 when PRD 10.3 gates fail)

Reads:
  - Frozen budget-120 runs: r0_k{0,5}_cql_al0.9_s{0,1,2}
  - E2 ablation runs: e2_b<B>_k<K>[_eq]_s<S>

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


def mean_return(eval_dir: Path, glob_pat: str) -> tuple[float, int]:
    pqs = sorted(eval_dir.glob(glob_pat))
    if not pqs:
        return float("nan"), 0
    rets = [episode_metrics(pd.read_parquet(p))["return"] for p in pqs]
    return float(sum(rets) / len(rets)), len(rets)


def collect_rows(eval_root: Path, runs_root: Path, split: str) -> pd.DataFrame:
    dir_prefix = "test_" if split == "test" else "dev_"
    pq_glob = "test_p20_T*.parquet" if split == "test" else "dev_p20_s*.parquet"

    rows = []
    seen = set()
    for eval_dir in sorted(eval_root.glob(f"{dir_prefix}*")):
        if not eval_dir.is_dir():
            continue
        run_name = eval_dir.name[len(dir_prefix):]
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

        k_eff = k
        rj = runs_root / run_name / "run.json"
        if rj.is_file():
            meta = json.loads(rj.read_text())
            k = int(meta.get("k_requested", k))
            k_eff = int(meta.get("k_effective", k))
            seed = int(meta.get("seed", seed))

        ret, n_eps = mean_return(eval_dir, pq_glob)
        if n_eps == 0:
            continue
        key = (budget, k, eq, seed)
        if key in seen and m_r0:
            continue
        seen.add(key)
        rows = [r for r in rows if (r["budget"], r["k"], r["equal_budget"], r["seed"]) != key]
        rows.append({
            "budget": budget,
            "k": k,
            "k_eff": k_eff,
            "equal_budget": eq,
            "seed": seed,
            "return": round(ret, 4),
        })

    df = pd.DataFrame(rows, columns=["budget", "k", "k_eff", "equal_budget", "seed", "return"])
    if len(df):
        df = df.sort_values(["budget", "k", "equal_budget", "seed"]).reset_index(drop=True)
    return df


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--eval-root", default=str(ROOT / "data" / "eval"))
    ap.add_argument("--runs-root", default=str(ROOT / "runs"))
    ap.add_argument("--out-dir", default=str(ROOT / "reports" / "tables"))
    args = ap.parse_args()

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    for split, fname in [("dev", "e2_metrics.csv"), ("test", "e2_test_metrics.csv")]:
        df = collect_rows(Path(args.eval_root), Path(args.runs_root), split)
        if split == "dev" or len(df) > 0:
            out = out_dir / fname
            df.to_csv(out, index=False)
            print(f"wrote {len(df)} rows to {out}")
            if len(df):
                print(df.to_string(index=False))


if __name__ == "__main__":
    main()
