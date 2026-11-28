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

import json
from pathlib import Path

import numpy as np

STATE_FEATURES = [
    "v", "T_req_norm", "braking", "grade", "grade_ahead", "SOC",
    "T_b", "T_amb", "regen_avail", "u_prev", "I_prev_norm",
]
Z_SCORED = ["v", "grade", "grade_ahead", "T_b", "T_amb"]
N_STATE = len(STATE_FEATURES)
N_ACTIONS = 11


def fit_norm_stats(train_episodes):
    """mean/std for Z_SCORED features on the Round 0 TRAINING split (PRD 8.1).

    train_episodes: iterable of (df, meta) as returned by dataset.load_round/load_episode.
    """
    values = {f: [] for f in Z_SCORED}
    for df, _meta in train_episodes:
        for f in Z_SCORED:
            values[f].append(df[f].to_numpy(dtype=float))
    stats = {}
    for f, chunks in values.items():
        arr = np.concatenate(chunks) if chunks else np.array([0.0])
        std = float(arr.std())
        stats[f] = {"mean": float(arr.mean()), "std": std if std > 1e-9 else 1.0}
    return stats


def save_norm_stats(stats, path):
    Path(path).write_text(json.dumps(stats, indent=2, sort_keys=True))


def load_norm_stats(path):
    return json.loads(Path(path).read_text())


def make_state(row, prev_row, norm_stats):
    """Build the 11-vector for one step. Must match simulink/policy_block.m exactly (PRD 8.1).

    row: current interval's log row (pandas Series, columns per PRD 7.10).
    prev_row: previous interval's row, or None for the first row of an episode.
    """
    # T_req_obs = request at the START of the interval, i.e. what the 1 Hz policy block sees.
    # (row["T_req"] is the mean over the coming second, which the policy cannot observe.)
    T_req = float(row["T_req_obs"])
    raw = {
        "v": float(row["v"]),
        "T_req_norm": T_req / 5000.0,
        "braking": float(bool(row["braking"])),
        "grade": float(row["grade"]),
        "grade_ahead": float(row["grade_ahead"]),
        "SOC": float(row["SOC"]),
        "T_b": float(row["T_b"]),
        "T_amb": float(row["T_amb"]),
        "regen_avail": float(np.clip(float(row["T_rg_max"]) / max(T_req, 50.0), 0.0, 2.0)),
        "u_prev": float(prev_row["u_cmd"]) if prev_row is not None and bool(prev_row["braking"]) else 0.0,
        "I_prev_norm": float(prev_row["I_mean"]) / (1.5 * 113.0) if prev_row is not None else 0.0,
    }
    vec = np.empty(N_STATE, dtype=np.float32)
    for i, name in enumerate(STATE_FEATURES):
        x = raw[name]
        if name in Z_SCORED:
            s = norm_stats[name]
            x = (x - s["mean"]) / s["std"]
        vec[i] = x
    return vec
