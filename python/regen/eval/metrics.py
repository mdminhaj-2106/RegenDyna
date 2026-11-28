"""Evaluation metrics (PRD v1.0 section 14.1). Owner: R2. Computed from SIMULINK test logs only.

eta_rec = sum E_rec / sum E_brake
net consumption Wh/km = (sum E_out - sum E_rec) / distance
peak charge C-rate; seconds with c_bar > 1C
degradation proxy D = sum |I|dt/3600 * exp((-31700 + 370.3|c|)/(R*T_b[K])) / exp(-31700/(R*298.15))
thermal: max T_b; seconds with T_b > 40 C
safety: share of braking steps with deficit > 5%; max deficit
smoothness: mean |u_t - u_{t-1}| over consecutive braking steps
return: sum r_t under the locked reward
"""
from __future__ import annotations

import numpy as np

R_GAS = 8.314


def degradation_proxy(I_mean_A, c_rate, T_b_C, dt_s=1.0):
    I = np.abs(np.asarray(I_mean_A, float))
    c = np.abs(np.asarray(c_rate, float))
    T = np.asarray(T_b_C, float) + 273.15
    rel = np.exp((-31700.0 + 370.3 * c) / (R_GAS * T)) / np.exp(-31700.0 / (R_GAS * 298.15))
    return float(np.sum(I * dt_s / 3600.0 * rel))


def episode_metrics(df):
    """Every metric above for one 1 Hz episode log (PRD 7.10 schema, rows in time order)."""
    from ..limits import load_limit_params
    from ..reward import reward_from_log

    brk = df["braking"].to_numpy(bool)
    u = df["u_cmd"].to_numpy(float)
    c = df["c_chg"].to_numpy(float)
    T_b = df["T_b"].to_numpy(float)
    deficit = df["deficit"].to_numpy(float)
    E_rec, E_out, E_brake = (float(df[k].sum()) for k in ("E_rec", "E_out", "E_brake"))
    dist_km = float(df["v"].sum()) / 1000.0           # 1 s rows
    consecutive = brk[1:] & brk[:-1]
    return {
        "return": float(reward_from_log(df).sum()),
        "E_rec_Wh": E_rec,
        "E_brake_Wh": E_brake,
        "eta_rec": E_rec / E_brake if E_brake > 0 else float("nan"),
        "net_Wh_per_km": (E_out - E_rec) / dist_km if dist_km > 0 else float("nan"),
        "peak_c_chg": float(c.max()),
        "s_above_1C": int((c > 1.0).sum()),
        "degradation_D": degradation_proxy(df["I_mean"], df["I_mean"] / load_limit_params().q_nom_Ah, T_b),
        "max_T_b": float(T_b.max()),
        "s_T_b_above_40": int((T_b > 40.0).sum()),
        "deficit_gt5_share": float((deficit[brk] > 0.05).mean()) if brk.any() else 0.0,
        "max_deficit": float(deficit[brk].max()) if brk.any() else 0.0,
        "mean_du": float(np.abs(np.diff(u))[consecutive].mean()) if consecutive.any() else 0.0,
        "mean_u_braking": float(u[brk].mean()) if brk.any() else 0.0,
    }
