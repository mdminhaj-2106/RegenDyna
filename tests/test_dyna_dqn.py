"""Dyna-DQN against synthetic fake logs + a tiny DreamEnv (PRD 11). No Simulink needed."""
from __future__ import annotations

import numpy as np
import torch
import yaml

from regen.agents.dyna_dqn import DynaDQN, ReplayBuffer
from regen.dataset import build_transitions, load_round
from regen.envs.dream_env import DreamEnv
from regen.models.ensemble import Ensemble, build_wm_transitions
from regen.normalize import N_ACTIONS, N_STATE, fit_norm_stats

TRAIN_CFG_PATH = "config/train.yaml"


def _train_cfg():
    with open(TRAIN_CFG_PATH) as f:
        return yaml.safe_load(f)


def test_replay_buffer_push_and_sample():
    buf = ReplayBuffer(capacity=10)
    rng = np.random.default_rng(0)
    for i in range(15):   # more than capacity -> exercises FIFO wraparound
        mask = np.ones(N_ACTIONS, dtype=bool)
        buf.push(np.full(N_STATE, i, dtype=np.float32), i % N_ACTIONS, float(i),
                  np.full(N_STATE, i + 1, dtype=np.float32), mask)
    assert len(buf) == 10
    s, a, r, s2, mask2 = buf.sample(5, rng)
    assert s.shape == (5, N_STATE) and mask2.shape == (5, N_ACTIONS)


def test_dyna_dqn_update_runs_and_loss_is_finite(fake_round0):
    cfg = _train_cfg()
    episodes = load_round(fake_round0)
    norm_stats = fit_norm_stats(episodes)
    trans = build_transitions(episodes, norm_stats)

    agent = DynaDQN(cfg, seed=0)
    rng = np.random.default_rng(0)

    def sample_fn(batch_size, rng_):
        idx = rng_.integers(0, len(trans["a"]), size=batch_size)
        return trans["s"][idx], trans["a"][idx], trans["r"][idx], trans["s2"][idx], trans["mask2"][idx]

    losses = [agent.update(sample_fn(32, rng)) for _ in range(5)]
    assert all(np.isfinite(losses))

    obs = trans["s"][0]
    mask = trans["mask2"][0]
    a_greedy = agent.act(obs, mask, eps=0.0)
    assert mask[a_greedy]
    a_random = agent.act(obs, mask, eps=1.0)
    assert mask[a_random]


def test_dyna_dqn_refresh_model_buffer_and_train_round(fake_round0):
    cfg = _train_cfg()
    episodes = load_round(fake_round0)
    norm_stats = fit_norm_stats(episodes)
    trans = build_transitions(episodes, norm_stats)

    X, Y = build_wm_transitions(episodes)
    ens = Ensemble(n_members=2, hidden=(16, 16), seed=0)
    ens.fit(X, Y, X, Y, max_epochs=2, patience=1, batch=64)
    env = DreamEnv(episodes, ens, norm_stats, rollout_horizon=5, seed=0)

    agent = DynaDQN(cfg, seed=0)
    agent.refresh_model_buffer(env, n_rollouts=3, eps=0.3)
    assert len(agent.model_buffer) > 0

    def sample_fn(batch_size, rng_):
        idx = rng_.integers(0, len(trans["a"]), size=batch_size)
        return trans["s"][idx], trans["a"][idx], trans["r"][idx], trans["s2"][idx], trans["mask2"][idx]

    agent.k = 1
    agent.train_round(sample_fn, n_updates=10, dream_env=env, rollout_every=5,
                       rollouts_per_refresh=2, probe_states=trans["s"][:4],
                       probe_return_scale=1.0, log_every=5,
                       on_probe=lambda n, diverged, mmq: None)


def test_divergence_probe_shape(fake_round0):
    cfg = _train_cfg()
    episodes = load_round(fake_round0)
    norm_stats = fit_norm_stats(episodes)
    trans = build_transitions(episodes, norm_stats)
    agent = DynaDQN(cfg, seed=0)
    diverged, mean_max_q = agent.check_divergence(trans["s"][:8], return_scale=1.0)
    assert isinstance(bool(diverged), bool)
    assert np.isfinite(mean_max_q)


def test_advantage_learning_widens_action_gap():
    """One braking state, a bandit with rewards 1.0 (a=10) vs 0.9 (a=6), next state non-braking
    with reward 0. Advantage learning must leave a wider Q gap between the two than plain DDQN."""
    cfg = _train_cfg()
    s = np.zeros((2, N_STATE), dtype=np.float32)
    s[:, 2] = 1.0                                   # braking flag
    a = np.array([10, 6])
    r = np.array([1.0, 0.9], dtype=np.float32)
    s2 = np.zeros((2, N_STATE), dtype=np.float32)   # not braking -> only action 0 legal
    mask2 = np.zeros((2, N_ACTIONS), dtype=bool)
    mask2[:, 0] = True
    gaps = {}
    for alpha in (0.0, 0.9):
        agent = DynaDQN(cfg, seed=0, al_alpha=alpha)
        for _ in range(3000):
            agent.update((s, a, r, s2, mask2))
        with torch.no_grad():
            q = agent.q(torch.as_tensor(s[:1])).numpy()[0]
        gaps[alpha] = q[10] - q[6]
    assert gaps[0.0] > 0.05                          # plain DDQN learns the true ~0.1 gap
    assert gaps[0.9] > 3 * gaps[0.0]                 # AL widens it (theory ~1/(1-0.9) = 10x)
