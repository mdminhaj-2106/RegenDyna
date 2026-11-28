"""Generate custom/derived test-set drive cycles (PRD §9.4) into cycles/<name>.csv.

Outputs:
  cycles/ghat_descent.csv        : 1 Hz speed trace (t_s, v_ms) for T3:
      3 km flat approach + 12 km descent at 40-55 km/h with 12 hairpins
      (4 stop-and-go, 8 flowing slowdowns) + 2 km flat exit (~17.0 km total).
  cycles/ghat_descent_grade.csv  : distance-indexed grade profile (x_m, grade_frac)
      with 0% on [0, 3 km], -7.00% mean (modulated -5.5% to -8.5%) on [3, 15 km],
      and 0% on [15, 17+ km], with 100 m linear transition ramps.
  cycles/midc.csv                : ARAI AIS-137 / UNECE Reg 83 low-power MIDC
      (4 x ECE-15 urban from nedc_urban_component_raw.txt + 400 s EUDC-90
       capped at 90 km/h; 1180 s, ~10.7 km).

Run `simulink/convert_cycle_csvs.m` in MATLAB afterward to write the .mat files
that `simulink/run_episode.m` and `simulink/scenario_sampler.m` load.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd

HERE = Path(__file__).parent
RAW = HERE / "raw_downloads"
KPH_TO_MS = 1.0 / 3.6


def _ramp(v0_kph: float, v1_kph: float, n_sec: int) -> list[float]:
    if n_sec <= 0:
        return []
    return list(np.linspace(v0_kph, v1_kph, n_sec + 1)[1:])


def _hold(v_kph: float, n_sec: int) -> list[float]:
    return [float(v_kph)] * int(n_sec)


def _trim_segment_to_distance(speeds_kph: list[float], target_m: float, cruise_kph: float) -> list[float]:
    """Adjust trailing cruise duration so trapezoidal distance matches target_m closely."""
    v_ms = np.asarray(speeds_kph, dtype=float) * KPH_TO_MS
    dist = float(np.sum(v_ms))
    diff = target_m - dist
    cruise_ms = cruise_kph * KPH_TO_MS
    extra_s = int(round(diff / cruise_ms))
    if extra_s > 0:
        speeds_kph = speeds_kph + _hold(cruise_kph, extra_s)
    elif extra_s < 0:
        # Remove seconds from the tail only while staying at cruise speed
        trim = min(-extra_s, len(speeds_kph) - 10)
        speeds_kph = speeds_kph[:-trim] if trim > 0 else speeds_kph
    return speeds_kph


def build_ghat_descent() -> tuple[pd.DataFrame, pd.DataFrame]:
    """PRD §9.4 T3: 3 km flat approach, 12 km descent at 40-55 km/h with stop-and-go hairpins, 2 km flat."""
    # --- Segment 1: 3 km flat approach (0 -> 3000 m) ---
    seg1: list[float] = [0.0]
    seg1 += _hold(0.0, 5)
    seg1 += _ramp(0.0, 52.0, 14)       # ~1.03 m/s^2
    seg1 += _hold(52.0, 75)
    seg1 += _ramp(52.0, 20.0, 8)       # gentle town/toll slowdown (~1.1 m/s^2)
    seg1 += _hold(20.0, 5)
    seg1 += _ramp(20.0, 54.0, 10)
    seg1 += _hold(54.0, 95)
    seg1 = _trim_segment_to_distance(seg1, 3000.0, 54.0)

    # --- Segment 2: 12 km descent (3000 -> 15000 m) with 12 hairpins ---
    # 12 sectors of ~1000 m each; cruise speeds 44-55 km/h; hairpins 3, 6, 9, 11 are full stop-and-go.
    cruise_profile = [52.0, 50.0, 48.0, 54.0, 46.0, 50.0, 55.0, 48.0, 46.0, 52.0, 48.0, 50.0]
    stop_and_go = {2, 5, 8, 10}        # 0-based indices (hairpins #3, #6, #9, #11)

    seg2: list[float] = []
    v_curr = seg1[-1]
    for i, v_cruise in enumerate(cruise_profile):
        sector: list[float] = []
        sector += _ramp(v_curr, v_cruise, max(3, int(round(abs(v_cruise - v_curr) / 4.0))))
        if i in stop_and_go:
            # Cruise, brake firmly to 0 km/h at tight hairpin, wait 5 s, climb back to cruise
            sector += _hold(v_cruise, 45)
            sector += _ramp(v_cruise, 0.0, 10)   # ~1.3-1.5 m/s^2
            sector += _hold(0.0, 5)
            sector += _ramp(0.0, v_cruise, 12)   # ~1.1-1.3 m/s^2
            sector += _hold(v_cruise, 25)
        else:
            # Flowing hairpin: cruise, brake to 18 km/h, hold 4 s, accelerate back
            sector += _hold(v_cruise, 40)
            sector += _ramp(v_cruise, 18.0, 7)   # ~1.3-1.5 m/s^2
            sector += _hold(18.0, 4)
            sector += _ramp(18.0, v_cruise, 8)
            sector += _hold(v_cruise, 25)
        sector = _trim_segment_to_distance(sector, 1000.0, v_cruise)
        seg2.extend(sector)
        v_curr = seg2[-1]

    # Fine-tune total Segment 2 distance to 12,000 m
    seg2 = _trim_segment_to_distance(seg2, 12000.0, 50.0)

    # --- Segment 3: 2 km flat exit (15000 -> 17000 m) ---
    seg3: list[float] = []
    seg3 += _ramp(seg2[-1], 50.0, 4)
    seg3 += _hold(50.0, 120)
    # Trim cruise before final stop so total seg3 = 2000 m (final brake covers ~83 m)
    seg3 = _trim_segment_to_distance(seg3, 2000.0 - 83.0, 50.0)
    seg3 += _ramp(50.0, 0.0, 12)       # ~1.16 m/s^2 smooth stop
    seg3 += _hold(0.0, 5)

    v_kph = np.asarray(seg1 + seg2 + seg3, dtype=float)
    v_ms = v_kph * KPH_TO_MS
    t_s = np.arange(len(v_ms), dtype=float)

    d1 = float(np.sum(np.asarray(seg1) * KPH_TO_MS))
    d2 = float(np.sum(np.asarray(seg2) * KPH_TO_MS))
    d3 = float(np.sum(np.asarray(seg3) * KPH_TO_MS))
    total_m = float(np.trapezoid(v_ms, t_s))
    assert 2950 <= d1 <= 3050, f"approach distance {d1:.1f} m out of [2950, 3050]"
    assert 11900 <= d2 <= 12100, f"descent distance {d2:.1f} m out of [11900, 12100]"
    assert 1950 <= d3 <= 2050, f"exit distance {d3:.1f} m out of [1950, 2050]"
    assert total_m <= 18500, f"total distance {total_m:.1f} m must stay well inside 20 km grade grid"
    assert v_kph.min() >= 0.0 and v_kph.max() <= 56.0

    # --- Distance-indexed grade profile (0:10:20000 m) ---
    # Flat 0% on [0, 3000], -7.00% mean (-5.5% to -8.5%, 4 complete 3 km waves) on [3000, 15000], flat 0% after.
    x_m = np.arange(0.0, 20001.0, 10.0)
    grade = np.zeros_like(x_m)
    x_start, x_end = 3000.0, 15000.0
    ramp_half = 50.0
    for idx, x in enumerate(x_m):
        if x <= x_start - ramp_half or x >= x_end + ramp_half:
            g = 0.0
        else:
            g_core = -0.07 - 0.015 * np.sin(2.0 * np.pi * (x - x_start) / 3000.0)
            if x < x_start + ramp_half:
                w = (x - (x_start - ramp_half)) / (2.0 * ramp_half)
                g = w * g_core
            elif x > x_end - ramp_half:
                w = ((x_end + ramp_half) - x) / (2.0 * ramp_half)
                g = w * g_core
            else:
                g = g_core
        grade[idx] = g

    mask_desc = (x_m >= x_start) & (x_m <= x_end)
    mean_desc_grade = float(grade[mask_desc].mean())
    assert abs(mean_desc_grade - (-0.07)) < 5e-4, f"mean descent grade {mean_desc_grade:.5f} != -0.07"

    print(
        f"ghat_descent: {len(t_s)} s, dist={total_m/1000:.2f} km "
        f"(flat1={d1/1000:.2f}, desc={d2/1000:.2f}, flat2={d3/1000:.2f}), "
        f"v_max={v_kph.max():.1f} km/h, mean_desc_grade={mean_desc_grade*100:.2f}%"
    )
    return (
        pd.DataFrame({"t_s": t_s, "v_ms": v_ms}),
        pd.DataFrame({"x_m": x_m, "grade_frac": grade}),
    )


def build_midc() -> pd.DataFrame:
    """ARAI AIS-137 / UNECE Reg 83 low-power MIDC: 4 x ECE-15 (780 s) + 400 s EUDC-90 (max 90 km/h)."""
    df_u = pd.read_csv(
        RAW / "nedc_urban_component_raw.txt",
        sep="\t",
        skiprows=2,
        header=None,
        names=["t_s", "v_kph"],
        engine="python",
    ).dropna()
    v_u = df_u["v_kph"].to_numpy(float)
    # Remove trailing duplicate endpoint if 196 samples (0..195) -> 195 s per urban block
    if len(v_u) == 196:
        v_u = v_u[:-1]

    df_e = pd.read_csv(
        RAW / "nedc_extra_urban_component_raw.txt",
        sep="\t",
        skiprows=2,
        header=None,
        names=["t_s", "v_kph"],
        engine="python",
    ).dropna()
    v_e_std = df_e["v_kph"].to_numpy(float)
    # UNECE Reg 83 low-power EUDC / AIS-137 MIDC extra-urban (90 km/h cap, 400 s, t=0..400):
    # Matches standard EUDC through t=251 s (idle, 0->70, cruise 70, 70->50, cruise 50, 50->70, cruise 70),
    # then accelerates 70->90 over 35 s (251..286), cruises 90 for 70 s (286..356),
    # decelerates 90->50 over 14 s (356..370) and 50->0 over 10 s (370..380), idles 0 for 20 s (380..400).
    v_e_90 = list(v_e_std[:252])        # t = 0..251 (252 samples, ends at 70.0 km/h)
    v_e_90 += _ramp(70.0, 90.0, 35)     # t = 252..286
    v_e_90 += _hold(90.0, 70)           # t = 287..356
    v_e_90 += _ramp(90.0, 50.0, 14)     # t = 357..370
    v_e_90 += _ramp(50.0, 0.0, 10)      # t = 371..380
    v_e_90 += _hold(0.0, 20)            # t = 381..400
    assert len(v_e_90) == 401

    v_kph = np.concatenate([v_u] * 4 + [np.asarray(v_e_90, dtype=float)])
    t_s = np.arange(len(v_kph), dtype=float)
    v_ms = v_kph * KPH_TO_MS
    dist_km = float(np.trapezoid(v_ms, t_s)) / 1000.0
    print(f"midc: {len(t_s)} samples ({t_s[-1]:.0f} s), dist={dist_km:.2f} km, v_max={v_kph.max():.1f} km/h")
    return pd.DataFrame({"t_s": t_s, "v_ms": v_ms})


def main():
    ghat_df, grade_df = build_ghat_descent()
    ghat_df.to_csv(HERE / "ghat_descent.csv", index=False)
    grade_df.to_csv(HERE / "ghat_descent_grade.csv", index=False)

    midc_df = build_midc()
    midc_df.to_csv(HERE / "midc.csv", index=False)


if __name__ == "__main__":
    main()
