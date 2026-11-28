"""Episode logs -> transitions (PRD v1.0 sections 7.10, 8.1, 9.4). Owner: R2.

MATLAB writes one <episode_id>.parquet + <episode_id>.json per episode under data/raw/<round>/.
This module is the ONLY place Python reads them. It refuses unknown schema versions (risk R7).
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd

LOG_SCHEMA_VERSION = 2   # v2: + T_req_obs (2026-10-06)

# column -> unit, exactly PRD section 7.10. Order is not significant.
LOG_COLUMNS = {
    "t": "s", "v": "m/s", "v_next": "m/s",
    "grade": "%", "grade_ahead": "%", "T_amb": "degC",
    "T_req": "N*m", "T_req_obs": "N*m", "P_trac": "W", "braking": "bool",
    "SOC": "-", "T_b": "degC", "V1": "V",
    "T_rg_max": "N*m", "u_cmd": "-", "u_eff": "-",
    "E_rec": "Wh", "E_out": "Wh", "E_brake": "Wh",
    "I_mean": "A", "I_peak": "A", "c_chg": "C",
    "deficit": "-",
}

# sidecar JSON must contain at least these keys
SIDECAR_KEYS = [
    "schema_version", "episode_id", "round", "scenario", "policy_id", "seed",
    "model_git_hash", "limits_json_hash",
]


def load_episode(parquet_path: Path | str) -> tuple[pd.DataFrame, dict]:
    parquet_path = Path(parquet_path)
    meta = json.loads(parquet_path.with_suffix(".json").read_text())
    if meta.get("schema_version") != LOG_SCHEMA_VERSION:
        raise ValueError(f"{parquet_path.name}: schema_version {meta.get('schema_version')} "
                         f"!= supported {LOG_SCHEMA_VERSION}")
    missing_keys = [k for k in SIDECAR_KEYS if k not in meta]
    if missing_keys:
        raise ValueError(f"{parquet_path.name}: sidecar missing {missing_keys}")
    df = pd.read_parquet(parquet_path)
    missing = sorted(set(LOG_COLUMNS) - set(df.columns))
    if missing:
        raise ValueError(f"{parquet_path.name}: missing columns {missing}")
    df = df.sort_values("t").reset_index(drop=True)
    return df, meta


def load_round(round_dir: Path | str) -> list[tuple[pd.DataFrame, dict]]:
    return [load_episode(p) for p in sorted(Path(round_dir).glob("*.parquet"))]


def build_transitions(episodes, norm_stats):
    """Turn episode logs into (s, a, r, s', mask', is_time_limit) arrays.

    One transition per consecutive row pair (i, i+1) within an episode: an n-row episode yields
    n-1 transitions (there is no logged row past the cycle end to build s' for the last row).
    The final transition of each episode is marked is_time_limit=True but is bootstrapped exactly
    like every other transition (PRD 8.4) -- there is no true terminal state in this MDP.
    """
    from .normalize import N_ACTIONS, make_state
    from .reward import load_reward_weights, reward_from_log

    w = load_reward_weights()
    s, a, r, s2, mask2, time_limit = [], [], [], [], [], []
    for df, _meta in episodes:
        df = df.sort_values("t").reset_index(drop=True)
        rewards = reward_from_log(df, w)
        n = len(df)
        for i in range(n - 1):
            row, next_row = df.iloc[i], df.iloc[i + 1]
            prev_row = df.iloc[i - 1] if i > 0 else None
            s.append(make_state(row, prev_row, norm_stats))
            s2.append(make_state(next_row, row, norm_stats))
            a.append(int(round(float(row["u_cmd"]) * 10.0)) if bool(row["braking"]) else 0)
            r.append(float(rewards[i]))
            m = np.zeros(N_ACTIONS, dtype=bool)
            m[0] = True
            if bool(next_row["braking"]):
                m[:] = True
            mask2.append(m)
            time_limit.append(i + 1 == n - 1)
    return {
        "s": np.stack(s).astype(np.float32),
        "a": np.asarray(a, dtype=np.int64),
        "r": np.asarray(r, dtype=np.float32),
        "s2": np.stack(s2).astype(np.float32),
        "mask2": np.stack(mask2),
        "time_limit": np.asarray(time_limit, dtype=bool),
    }


def split_by_episode(episode_ids, val_frac=0.10, seed=0):
    """World-model validation split: by EPISODE, never by row (PRD 9.4)."""
    ids = sorted(episode_ids)
    if not ids:
        return [], []
    rng = np.random.default_rng(seed)
    order = rng.permutation(len(ids))
    n_val = max(1, round(len(ids) * val_frac))
    val_pos = set(order[:n_val].tolist())
    val = [ids[i] for i in range(len(ids)) if i in val_pos]
    train = [ids[i] for i in range(len(ids)) if i not in val_pos]
    return train, val


def nested_budgets(meta_list, budgets=(20, 40, 80, 120), seed=0):
    """Nested Round-0 subsets stratified by behaviour policy_id (PRD 9.4, experiment E2).

    Each policy's episode IDs are shuffled once, then budget b takes a fixed-order prefix of each
    policy's list sized in proportion to b/len(round0). Bigger budgets are supersets of smaller
    ones because they only extend those prefixes.
    """
    round0 = [m for m in meta_list if m.get("round") == 0]
    total = len(round0)
    by_policy: dict[int, list[str]] = {}
    for m in round0:
        by_policy.setdefault(m["policy_id"], []).append(m["episode_id"])
    rng = np.random.default_rng(seed)
    for pid in by_policy:
        ids = sorted(by_policy[pid])
        rng.shuffle(ids)
        by_policy[pid] = ids
    out = {}
    for b in budgets:
        frac = b / total if total else 0.0
        subset = []
        for ids in by_policy.values():
            k = round(len(ids) * frac)
            subset.extend(ids[:k])
        out[b] = subset
    return out
