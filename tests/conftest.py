import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "python"))


def _make_fake_episode(episode_id, round_=0, policy_id=10, seed=0, n_rows=30):
    """A schema-shaped (PRD 7.10) but not physically-simulated episode, for testing the Python
    pipeline (normalize/dataset/reward) without needing a real Simulink run. Braking alternates
    in blocks of 5 rows so both u_cmd and the no-braking action-0 case are exercised.
    """
    rng = np.random.default_rng(seed)
    t = np.arange(n_rows, dtype=float)
    braking = (t.astype(int) // 5) % 2 == 0
    T_req = np.where(braking, 200.0 + 50.0 * rng.random(n_rows), 0.0)
    v = np.clip(20.0 - 0.15 * t + 0.5 * rng.standard_normal(n_rows), 0.0, None)
    u_cmd = np.where(braking, rng.integers(0, 11, n_rows) / 10.0, 0.0)
    SOC = np.clip(0.5 + 0.001 * np.cumsum(np.where(braking, u_cmd, 0.0)), 0.0, 1.0)
    T_b = 25.0 + 0.01 * np.cumsum(np.where(braking, u_cmd, 0.0))
    c_chg = np.where(braking, 0.3 * u_cmd + 0.1 * rng.random(n_rows), 0.0)
    df = pd.DataFrame({
        "t": t, "v": v, "v_next": np.roll(v, -1),
        "grade": rng.uniform(-2, 2, n_rows), "grade_ahead": rng.uniform(-2, 2, n_rows),
        "T_amb": np.full(n_rows, 25.0),
        "T_req": T_req, "T_req_obs": T_req, "P_trac": np.where(braking, 0.0, 5000.0 + 1000.0 * rng.random(n_rows)),
        "braking": braking,
        "SOC": SOC, "T_b": T_b, "V1": 0.1 * rng.random(n_rows),
        "T_rg_max": np.where(braking, 600.0 + 100.0 * rng.random(n_rows), 0.0),
        "u_cmd": u_cmd, "u_eff": u_cmd,
        "E_rec": np.where(braking, 3.0 * u_cmd, 0.0),
        "E_out": np.where(braking, 0.0, 2.0),
        "E_brake": np.where(braking, 3.5, 0.0),
        "I_mean": np.where(braking, -c_chg * 113.0, 5.0),
        "I_peak": np.where(braking, -1.2 * c_chg * 113.0, 8.0),
        "c_chg": c_chg,
        "deficit": np.zeros(n_rows),
    })
    meta = {
        "schema_version": 2, "episode_id": episode_id, "round": round_, "scenario": {},
        "policy_id": policy_id, "seed": seed, "model_git_hash": "deadbeef",
        "limits_json_hash": "cafef00d",
    }
    return df, meta


@pytest.fixture
def fake_episode_factory():
    return _make_fake_episode


@pytest.fixture
def fake_round0(tmp_path, fake_episode_factory):
    """Write a small Round-0-shaped set of fake episodes (parquet + json sidecar) to tmp_path,
    covering all four behaviour policies (PRD 9.2 ids 10-13), and return the directory.
    """
    out = tmp_path / "raw" / "0"
    out.mkdir(parents=True)
    policy_counts = {10: 3, 11: 2, 12: 1, 13: 2}
    ep = 0
    for policy_id, count in policy_counts.items():
        for k in range(count):
            episode_id = f"ep{ep:03d}"
            df, meta = fake_episode_factory(episode_id, round_=0, policy_id=policy_id, seed=ep)
            df.to_parquet(out / f"{episode_id}.parquet")
            (out / f"{episode_id}.json").write_text(json.dumps(meta))
            ep += 1
    return out
