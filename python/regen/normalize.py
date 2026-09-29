"""State features + frozen normalisation (PRD v1.0 section 8.1). Owner: R2.

11 features, in THIS order (the MATLAB policy block relies on it):
  0 v (z)            1 T_req/5000         2 braking flag       3 grade (z)
  4 grade_ahead (z)  5 SOC                6 T_b (z)            7 T_amb (z)
  8 clip(T_rg_max / max(T_req, 50), 0, 2)  9 u_{t-1} (0 if prev step not braking)
 10 I_mean_{t-1} / (1.5 * 113 A)

z-score stats come from the Round 0 TRAINING split only, are frozen in norm_stats.json,
and are reused everywhere (world model, DreamEnv, Q-net, Simulink policy block).
"""
from __future__ import annotations

STATE_FEATURES = [
    "v", "T_req_norm", "braking", "grade", "grade_ahead", "SOC",
    "T_b", "T_amb", "regen_avail", "u_prev", "I_prev_norm",
]
Z_SCORED = ["v", "grade", "grade_ahead", "T_b", "T_amb"]
N_STATE = len(STATE_FEATURES)
N_ACTIONS = 11


def fit_norm_stats(train_episodes):
    """TODO(R2): mean/std for Z_SCORED (+ world-model inputs/outputs) on Round 0 train split."""
    raise NotImplementedError


def save_norm_stats(stats, path):
    raise NotImplementedError


def load_norm_stats(path):
    raise NotImplementedError


def make_state(row, prev_row, norm_stats):
    """TODO(R2): build the 11-vector for one step. Must match simulink/policy_block.m exactly."""
    raise NotImplementedError
