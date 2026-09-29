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
    """TODO(R2): return dict of every metric above for one episode log."""
    raise NotImplementedError
