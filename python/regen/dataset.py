"""Episode logs -> transitions (PRD v1.0 sections 7.10, 8.1, 9.4). Owner: R2.

MATLAB writes one <episode_id>.parquet + <episode_id>.json per episode under data/raw/<round>/.
This module is the ONLY place Python reads them. It refuses unknown schema versions (risk R7).
"""
from __future__ import annotations

import json
from pathlib import Path

import pandas as pd

LOG_SCHEMA_VERSION = 1

# column -> unit, exactly PRD section 7.10. Order is not significant.
LOG_COLUMNS = {
    "t": "s", "v": "m/s", "v_next": "m/s",
    "grade": "%", "grade_ahead": "%", "T_amb": "degC",
    "T_req": "N*m", "P_trac": "W", "braking": "bool",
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

    TODO(R2): 11-feature state from PRD 8.1 (use normalize.py), action index = round(u_cmd*10),
    reward via reward.reward_from_log, action mask of s' (braking -> all 11, else only index 0),
    last row of an episode is a TIME LIMIT -> still bootstrap (PRD 8.4).
    """
    raise NotImplementedError


def split_by_episode(episode_ids, val_frac=0.10, seed=0):
    """World-model validation split: by EPISODE, never by row (PRD 9.4). TODO(R2)."""
    raise NotImplementedError


def nested_budgets(meta_list, budgets=(20, 40, 80, 120), seed=0):
    """Nested Round-0 subsets stratified by behaviour policy_id (PRD 9.4, experiment E2). TODO(R2)."""
    raise NotImplementedError
