"""normalize.py + dataset.build_transitions against synthetic fake logs (PRD 8.1, 9.4).
No Simulink needed: fake_round0 (conftest.py) writes schema-shaped parquet+json to disk, so this
exercises the same loader/normalize/dataset code path real MATLAB output will hit.
"""
from __future__ import annotations

import numpy as np

from regen.dataset import build_transitions, load_round, nested_budgets, split_by_episode
from regen.normalize import N_ACTIONS, N_STATE, Z_SCORED, fit_norm_stats, load_norm_stats, save_norm_stats


def test_fit_and_roundtrip_norm_stats(fake_round0, tmp_path):
    episodes = load_round(fake_round0)
    stats = fit_norm_stats(episodes)
    assert set(stats) == set(Z_SCORED)
    for f in Z_SCORED:
        assert stats[f]["std"] > 0

    path = tmp_path / "norm_stats.json"
    save_norm_stats(stats, path)
    reloaded = load_norm_stats(path)
    assert reloaded == stats


def test_build_transitions_shapes_and_masking(fake_round0):
    episodes = load_round(fake_round0)
    stats = fit_norm_stats(episodes)
    trans = build_transitions(episodes, stats)

    n_expected = sum(len(df) - 1 for df, _ in episodes)
    assert trans["s"].shape == (n_expected, N_STATE)
    assert trans["s2"].shape == (n_expected, N_STATE)
    assert trans["a"].shape == (n_expected,)
    assert trans["r"].shape == (n_expected,)
    assert trans["mask2"].shape == (n_expected, N_ACTIONS)
    assert trans["a"].min() >= 0 and trans["a"].max() <= 10

    # mask2 is exactly {index 0} when s2 is not braking, else all 11 (PRD eq. 9)
    braking_next = trans["s2"][:, 2] > 0.5  # feature 2 = braking flag, unscaled 0/1
    assert np.array_equal(trans["mask2"][~braking_next], np.tile([True] + [False] * 10, (int((~braking_next).sum()), 1)))
    assert trans["mask2"][braking_next].all()

    # exactly one True per episode (its last transition)
    assert trans["time_limit"].sum() == len(episodes)


def test_split_by_episode_is_disjoint_and_covers_all():
    ids = [f"ep{i:03d}" for i in range(20)]
    train, val = split_by_episode(ids, val_frac=0.10, seed=0)
    assert set(train) | set(val) == set(ids)
    assert set(train) & set(val) == set()
    assert len(val) == 2


def test_nested_budgets_are_nested(fake_round0):
    episodes = load_round(fake_round0)
    meta_list = [meta for _, meta in episodes]
    out = nested_budgets(meta_list, budgets=(2, 4, 8), seed=0)
    assert set(out[2]) <= set(out[4]) <= set(out[8])
