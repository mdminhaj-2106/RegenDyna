"""Regen limit map (PRD v1.0 section 7.6, decision D3).

Single source of truth is config/limits.json (+ motor/driveline params in config/vehicle.json).
simulink/init_params.m reads the SAME files; tests/test_limits_parity.py checks the two
implementations agree to 1e-9 on a 10k-point grid.

    T_rg_max = f_v(v) * min( T_max(w_m) * G * eta_d ,  V_nom * I_chg_max / (w_w * eta_rg) )
    I_chg_max = 1.5C * f_SOC(SOC) * f_T(T_b)
    T_max(w) = min(250, 110000 / w)

All torques are at the WHEEL, in N*m. Speeds in m/s unless the name says kmh.
"""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import json

import numpy as np

REPO_ROOT = Path(__file__).resolve().parents[2]
CONFIG_DIR = REPO_ROOT / "config"
SUPPORTED_SCHEMA = 1


@dataclass(frozen=True)
class LimitParams:
    i_chg_max_C: float
    eta_regen_limit: float
    v_nom: float
    q_nom_Ah: float
    f_soc: tuple[np.ndarray, np.ndarray]
    f_temp: tuple[np.ndarray, np.ndarray]
    f_speed_kmh: tuple[np.ndarray, np.ndarray]
    braking_threshold_Nm: float
    # from vehicle.json
    motor_peak_torque_Nm: float
    motor_peak_power_W: float
    gear_ratio: float
    driveline_eff: float
    wheel_radius_m: float


def load_limit_params(config_dir: Path | str = CONFIG_DIR) -> LimitParams:
    config_dir = Path(config_dir)
    lim = json.loads((config_dir / "limits.json").read_text())
    veh = json.loads((config_dir / "vehicle.json").read_text())
    if lim.get("schema_version") != SUPPORTED_SCHEMA:
        raise ValueError(f"limits.json schema_version {lim.get('schema_version')} unsupported")

    def xy(d):
        return (np.asarray(d["x"], dtype=float), np.asarray(d["y"], dtype=float))

    return LimitParams(
        i_chg_max_C=float(lim["i_chg_max_C"]),
        eta_regen_limit=float(lim["eta_regen_limit"]),
        v_nom=float(lim["v_nom"]),
        q_nom_Ah=float(lim["q_nom_Ah"]),
        f_soc=xy(lim["f_soc"]),
        f_temp=xy(lim["f_temp"]),
        f_speed_kmh=xy(lim["f_speed_kmh"]),
        braking_threshold_Nm=float(lim["braking_threshold_Nm"]),
        motor_peak_torque_Nm=float(veh["motor"]["peak_torque_Nm"]),
        motor_peak_power_W=float(veh["motor"]["peak_power_W"]),
        gear_ratio=float(veh["vehicle"]["gear_ratio"]),
        driveline_eff=float(veh["vehicle"]["driveline_eff"]),
        wheel_radius_m=float(veh["vehicle"]["wheel_radius_m"]),
    )


def _interp(x, table):
    # piecewise linear, clamped at the ends (same as MATLAB interp1(...,'linear') + clamp)
    xs, ys = table
    return np.interp(np.asarray(x, dtype=float), xs, ys)


def f_soc(soc, p: LimitParams):
    return _interp(soc, p.f_soc)


def f_temp(T_b_C, p: LimitParams):
    return _interp(T_b_C, p.f_temp)


def f_speed(v_ms, p: LimitParams):
    return _interp(np.asarray(v_ms, dtype=float) * 3.6, p.f_speed_kmh)


def i_chg_max_A(soc, T_b_C, p: LimitParams):
    one_C = p.q_nom_Ah  # 1C in amps for this pack
    return p.i_chg_max_C * one_C * f_soc(soc, p) * f_temp(T_b_C, p)


def motor_torque_max_Nm(w_motor, p: LimitParams):
    """T_max(w) = min(peak_torque, peak_power / w); w in rad/s at the motor shaft."""
    w = np.asarray(w_motor, dtype=float)
    with np.errstate(divide="ignore"):
        power_lim = np.where(w > 0, p.motor_peak_power_W / np.maximum(w, 1e-12), np.inf)
    return np.minimum(p.motor_peak_torque_Nm, power_lim)


def regen_limit_wheel_Nm(v_ms, soc, T_b_C, p: LimitParams):
    """Maximum regen torque available at the wheel, T_rg_max [N*m]. Vectorised."""
    v = np.asarray(v_ms, dtype=float)
    w_w = v / p.wheel_radius_m
    w_m = w_w * p.gear_ratio
    motor_lim = motor_torque_max_Nm(w_m, p) * p.gear_ratio * p.driveline_eff
    i_max = i_chg_max_A(soc, T_b_C, p)
    with np.errstate(divide="ignore", invalid="ignore"):
        batt_lim = np.where(
            w_w > 0,
            p.v_nom * i_max / (np.maximum(w_w, 1e-12) * p.eta_regen_limit),
            np.inf,
        )
    out = f_speed(v, p) * np.minimum(motor_lim, batt_lim)
    # at v == 0 both f_speed == 0 and batt_lim == inf -> define as 0
    return np.where(np.isfinite(out), out, 0.0)


def is_braking(T_req_Nm, p: LimitParams):
    return np.asarray(T_req_Nm, dtype=float) > p.braking_threshold_Nm
