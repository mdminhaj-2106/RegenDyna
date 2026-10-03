"""One-off: parse cycles/raw_downloads/*.txt into clean t_s,v_ms CSVs (m/s) next to this file.
Run again only if raw_downloads/ changes. `simulink/convert_cycle_csvs.m` turns these CSVs into
the cycles/<name>.mat files run_episode.m actually loads. See cycles/README.md.

Sources, as downloaded (see cycles/README.md for what's still missing -- JC08, MIDC):
  UDDS/HWFET/US06: EPA dynamometer drive schedules, tab-separated, speed in mph.
  NEDC: UN/ECE urban (ECE-15) + extra-urban (EUDC) components, tab-separated, speed in km/h;
        full NEDC = 4x urban then 1x extra-urban.
  WLTP Class 3b: this vehicle is well above the 34 W/kg Class-3a/3b split (~69 W/kg), so Class 3b
        phases apply; wrapped plain-text speed list, km/h, implicit 1 Hz.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd

HERE = Path(__file__).parent
RAW = HERE / "raw_downloads"
MPH_TO_MS = 0.44704
KPH_TO_MS = 1 / 3.6


def parse_simple(path, speed_factor, skiprows=2):
    df = pd.read_csv(path, sep="\t", skiprows=skiprows, header=None, names=["t_s", "v_raw"],
                      engine="python").dropna()
    return df["t_s"].to_numpy(float), df["v_raw"].to_numpy(float) * speed_factor


def parse_wrapped(path, speed_factor):
    vals = []
    with open(path) as f:
        for line in f:
            vals.extend(float(x) for x in line.split())
    v_ms = np.asarray(vals, dtype=float) * speed_factor
    t_s = np.arange(len(v_ms), dtype=float)
    return t_s, v_ms


def write_csv(name, t_s, v_ms):
    pd.DataFrame({"t_s": t_s, "v_ms": v_ms}).to_csv(HERE / f"{name}.csv", index=False)
    print(f"{name}: {len(t_s)} samples, {t_s[0]:.0f}-{t_s[-1]:.0f} s, v_ms max={v_ms.max():.2f}")


def main():
    for name, fname in [("udds", "udds_raw.txt"), ("hwfet", "hwfet_raw.txt"),
                         ("us06", "us06_raw.txt")]:
        write_csv(name, *parse_simple(RAW / fname, MPH_TO_MS))

    t_u, v_u = parse_simple(RAW / "nedc_urban_component_raw.txt", KPH_TO_MS)
    t_e, v_e = parse_simple(RAW / "nedc_extra_urban_component_raw.txt", KPH_TO_MS)
    dt = t_u[1] - t_u[0]
    assert abs(dt - 1.0) < 1e-6 and abs((t_e[1] - t_e[0]) - 1.0) < 1e-6, "expected 1 Hz source data"
    t_nedc, v_nedc, t_cursor = [], [], 0.0
    for seg in [v_u] * 4 + [v_e]:   # 4x urban then 1x extra-urban (full NEDC)
        seg_t = t_cursor + np.arange(len(seg), dtype=float) * dt
        t_nedc.append(seg_t)
        v_nedc.append(seg)
        t_cursor = seg_t[-1] + dt
    write_csv("nedc", np.concatenate(t_nedc), np.concatenate(v_nedc))

    write_csv("wltp_class3", *parse_wrapped(RAW / "wltp_class3b_raw.txt", KPH_TO_MS))


if __name__ == "__main__":
    main()
