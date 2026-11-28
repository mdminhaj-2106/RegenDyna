"""Flag numbers in the results sections of the report that no table supports.

    python scripts/check_report_numbers.py [sections...]   # default: 05_results 06_hypotheses 07_discussion

Every numeric value in reports/tables/*.csv is expanded into the forms a writer might use (raw,
rounded to 0-3 decimals, ×100 for shares/percentages), plus simple derived values (means over
seeds/scenarios per policy, differences between policy means). Any number with a decimal point in
the given sections that matches none of them is printed with its line, for a human to check.
Also fails on leftover [PENDING ...] markers. Exit code 1 if anything is flagged.
"""
import csv
import re
import statistics as st
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TABLES, SEC = ROOT / "reports" / "tables", ROOT / "reports" / "report"
TOL = 0.051  # a value written to 1 decimal may differ from the exact one by rounding


def floats(row):
    for v in row.values():
        try:
            yield float(v)
        except (TypeError, ValueError):
            pass


def known_values():
    vals = set()
    means = {}
    for p in TABLES.glob("*.csv"):
        rows = list(csv.DictReader(open(p, newline="")))
        for r in rows:
            vals.update(floats(r))
        if rows and "policy" in rows[0]:
            by = defaultdict(lambda: defaultdict(list))
            for r in rows:
                for k, v in r.items():
                    try:
                        x = float(v)
                    except (TypeError, ValueError):
                        continue
                    by[r["policy"]][k].append(x)
                    by[(r["policy"], r.get("seed"))][k].append(x)  # per policy x scenario
            for pol, cols in by.items():
                for k, xs in cols.items():
                    m = st.fmean(xs)
                    means[(p.stem, pol, k)] = m
                    vals.update([m, st.pstdev(xs)])
        if p.stem.startswith("e2"):
            grp = defaultdict(list)
            for r in rows:
                grp[(r["budget"], r["k"], r.get("equal_budget"))].append(float(r["return"]))
            for xs in grp.values():
                vals.update([st.fmean(xs), st.pstdev(xs), max(xs) - min(xs)])
    keys = list(means)
    for a in keys:  # pairwise differences of policy means within a table/column
        for b in keys:
            if a[0] == b[0] and a[2] == b[2] and a != b:
                vals.add(means[a] - means[b])
                if means[b]:
                    vals.add(100 * (means[a] - means[b]) / abs(means[b]))
    out = set()
    for v in vals:
        out.update([v, abs(v), 100 * v, abs(100 * v)])
    return sorted(out)


def supported(x, vals):
    import bisect
    i = bisect.bisect_left(vals, x - TOL)
    return i < len(vals) and vals[i] <= x + TOL


def main():
    names = sys.argv[1:] or ["05_results", "06_hypotheses", "07_discussion"]
    vals = known_values()
    bad = 0
    for n in names:
        p = SEC / (n if n.endswith(".md") else n + ".md")
        if not p.exists():
            print("missing", p.name)
            bad += 1
            continue
        for i, line in enumerate(p.read_text(encoding="utf-8").splitlines(), 1):
            if "PENDING" in line:
                print(f"{p.name}:{i}: PENDING marker: {line.strip()[:100]}")
                bad += 1
            if line.lstrip().startswith(("![", "|---")):
                continue
            for m in re.finditer(r"(?<![\w.])[-−]?\d[\d,]*\.\d+", line):
                x = float(m.group().replace("−", "-").replace(",", ""))
                if not supported(x, vals):
                    print(f"{p.name}:{i}: {m.group()} not found in tables   | {line.strip()[:90]}")
                    bad += 1
    print(f"{bad} flagged" if bad else "all decimal numbers traced to reports/tables")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
