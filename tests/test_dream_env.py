"""DreamEnv: gymnasium check_env, mask correctness, logged-action replay reproduces SOC (PRD 15.4)."""
from __future__ import annotations

import numpy as np
from gymnasium.utils.env_checker import check_env

from regen.dataset import load_round
from regen.envs.dream_env import DreamEnv
from regen.models.ensemble import Ensemble, build_wm_transitions
from regen.normalize import N_ACTIONS, N_STATE, fit_norm_stats


def _fit_tiny_ensemble(episodes):
    X, Y = build_wm_transitions(episodes)
    ens = Ensemble(n_members=2, hidden=(16, 16), seed=0)
    ens.fit(X, Y, X, Y, max_epochs=3, patience=2, batch=64)
    return ens


def test_dream_env_gymnasium_check(fake_round0):
    episodes = load_round(fake_round0)
    ens = _fit_tiny_ensemble(episodes)
    norm_stats = fit_norm_stats(episodes)
    env = DreamEnv(episodes, ens, norm_stats, seed=0)
    check_env(env, skip_render_check=True)


def test_dream_env_action_mask(fake_round0):
    episodes = load_round(fake_round0)
    ens = _fit_tiny_ensemble(episodes)
    norm_stats = fit_norm_stats(episodes)
    env = DreamEnv(episodes, ens, norm_stats, rollout_horizon=5, seed=0)
    obs, info = env.reset(seed=0)
    assert obs.shape == (N_STATE,)
    mask = info["action_mask"]
    assert mask.shape == (N_ACTIONS,)
    assert mask[0]   # action 0 is always legal
    if not mask.all():
        assert mask.sum() == 1   # not braking -> only action 0

    for _ in range(5):
        legal = np.flatnonzero(mask)
        a = int(np.random.default_rng(0).choice(legal))
        obs, r, terminated, truncated, info = env.step(a)
        assert np.isfinite(r)
        mask = info["action_mask"]
        assert mask[0] and (mask.all() or mask.sum() == 1)
        if terminated or truncated:
            break


def test_dream_env_replay_reproduces_soc_roughly(fake_round0):
    """Replaying the LOGGED actions through DreamEnv, starting from the logged start state,
    should track the logged SOC reasonably closely if the model has fit the data at all -- this
    is a wiring/sanity check (tiny model, tiny data), not the PRD's real gate-tolerance check."""
    episodes = load_round(fake_round0)
    ens = _fit_tiny_ensemble(episodes)
    norm_stats = fit_norm_stats(episodes)
    df, _meta = episodes[0]
    env = DreamEnv([(df, _meta)], ens, norm_stats, rollout_horizon=len(df) - 1,
                    pre_brake_frac=0.0, seed=0)
    obs, info = env.reset(seed=0)
    # rollout_horizon = len(df)-1 forces the uniform-start range to collapse to exactly {0}
    assert env._t0 == 0
    soc_path = [env._z[0]]
    for h in range(len(df) - 2):
        row = df.iloc[h]
        a = int(round(float(row["u_cmd"]) * 10)) if bool(row["braking"]) else 0
        obs, r, terminated, truncated, info = env.step(a)
        soc_path.append(env._z[0])
        if terminated or truncated:
            break
    logged_soc = df["SOC"].to_numpy(float)[: len(soc_path)]
    assert np.all(np.isfinite(soc_path))
    assert np.all(np.abs(np.array(soc_path) - logged_soc) < 0.5)   # loose: same ballpark, not diverged
