"""Reward (PRD v1.0 section 8.3, decisions D5 + D7).

Computed ONLY here, from logged (or world-model-predicted) physics -- never inside Simulink.
Real and imagined transitions must both be scored by `compute_reward`.

    r_t = 0.1 E_rec
          - 1.0  g(T_b) * max(0, c_bar - 0.5)^2         high-current stress
          - 0.05 |u_t - u_{t-1}| * 1[braking_{t-1}]      chatter
          - 0.05 max(0, T_b - 45)^2                      over-temperature
          - 2.0  delta_bar^2                             torque deficit
    g(T) = 1 + max(0, (25 - T)/15) + max(0, (T - 35)/10)

Interpretation choices (see CLAUDE.md "open questions"):
  * T_b is the battery temperature at the START of the interval (the logged value).
  * c_bar is the mean CHARGING C-rate over the interval (column `c_chg`, >= 0).
"""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import numpy as np
import yaml

from .limits import CONFIG_DIR


@dataclass(frozen=True)
class RewardWeights:
    energy_weight: float
    stress_weight: float
    stress_c0: float
    chatter_weight: float
    overtemp_weight: float
    overtemp_limit_C: float
    deficit_weight: float
    g_cold_ref_C: float
    g_cold_span: float
    g_hot_ref_C: float
    g_hot_span: float


def load_reward_weights(path: Path | str = CONFIG_DIR / "reward.yaml") -> RewardWeights:
    d = yaml.safe_load(Path(path).read_text())
    return RewardWeights(**{k: float(v) for k, v in d.items()})


def stress_multiplier(T_b_C, w: RewardWeights):
    T = np.asarray(T_b_C, dtype=float)
    return (
        1.0
        + np.maximum(0.0, (w.g_cold_ref_C - T) / w.g_cold_span)
        + np.maximum(0.0, (T - w.g_hot_ref_C) / w.g_hot_span)
    )


def reward_terms(E_rec_Wh, c_chg, u, u_prev, braking_prev, T_b_C, deficit, w: RewardWeights):
    """Return a dict of the five (signed) reward terms. All args broadcast (numpy arrays ok)."""
    E_rec_Wh, c_chg, u, u_prev, T_b_C, deficit = (
        np.asarray(a, dtype=float) for a in (E_rec_Wh, c_chg, u, u_prev, T_b_C, deficit)
    )
    braking_prev = np.asarray(braking_prev, dtype=float)
    return {
        "energy": w.energy_weight * E_rec_Wh,
        "stress": -w.stress_weight * stress_multiplier(T_b_C, w)
        * np.maximum(0.0, c_chg - w.stress_c0) ** 2,
        "chatter": -w.chatter_weight * np.abs(u - u_prev) * braking_prev,
        "overtemp": -w.overtemp_weight * np.maximum(0.0, T_b_C - w.overtemp_limit_C) ** 2,
        "deficit": -w.deficit_weight * deficit ** 2,
    }


def compute_reward(E_rec_Wh, c_chg, u, u_prev, braking_prev, T_b_C, deficit, w: RewardWeights):
    terms = reward_terms(E_rec_Wh, c_chg, u, u_prev, braking_prev, T_b_C, deficit, w)
    return sum(terms.values())


def reward_from_log(df, w: RewardWeights | None = None):
    """Score a per-episode log DataFrame (schema PRD section 7.10). Rows must be in time order."""
    w = w or load_reward_weights()
    u = df["u_cmd"].to_numpy(float)
    brk = df["braking"].to_numpy(bool)
    u_prev = np.concatenate([[0.0], u[:-1]])
    brk_prev = np.concatenate([[False], brk[:-1]])
    u_prev = np.where(brk_prev, u_prev, 0.0)  # state feature 10: 0 if previous step not braking
    return compute_reward(
        df["E_rec"].to_numpy(float), df["c_chg"].to_numpy(float), u, u_prev, brk_prev,
        df["T_b"].to_numpy(float), df["deficit"].to_numpy(float), w,
    )
