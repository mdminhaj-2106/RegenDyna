"""World-model ensemble against synthetic fake logs (PRD 10). No Simulink needed."""
from __future__ import annotations

import numpy as np

from regen.dataset import load_round
from regen.models.ensemble import (WM_INPUTS, WM_OUTPUTS, Ensemble, build_wm_transitions,
                                    evaluate_gates, fit_wm_norm_stats)


def test_build_wm_transitions_shapes(fake_round0):
    episodes = load_round(fake_round0)
    X, Y = build_wm_transitions(episodes)
    n_expected = sum(len(df) - 1 for df, _ in episodes)
    assert X.shape == (n_expected, len(WM_INPUTS))
    assert Y.shape == (n_expected, len(WM_OUTPUTS))
    assert np.isfinite(X).all() and np.isfinite(Y).all()


def test_fit_wm_norm_stats_roundtrip(fake_round0):
    episodes = load_round(fake_round0)
    X, Y = build_wm_transitions(episodes)
    stats = fit_wm_norm_stats(X, Y)
    assert set(stats["inputs"]) == set(WM_INPUTS)
    assert set(stats["outputs"]) == set(WM_OUTPUTS)
    for s in list(stats["inputs"].values()) + list(stats["outputs"].values()):
        assert s["std"] > 0


def test_ensemble_fit_predict_and_gates(fake_round0):
    episodes = load_round(fake_round0)
    train, val = episodes[:6], episodes[6:]
    X_train, Y_train = build_wm_transitions(train)
    X_val, Y_val = build_wm_transitions(val)

    ens = Ensemble(n_members=2, hidden=(16, 16), seed=0)   # tiny/fast for the test, not PRD sizing
    ens.fit(X_train, Y_train, X_val, Y_val, max_epochs=3, patience=2, batch=64)

    mean, std = ens.predict(X_val, member=0)
    assert mean.shape == (X_val.shape[0], len(WM_OUTPUTS))
    assert (std > 0).all()

    means_all, stds_all = ens.predict(X_val)
    assert means_all.shape == (2, X_val.shape[0], len(WM_OUTPUTS))

    dz, y = ens.sample_step(X_val[0], member=0, rng=np.random.default_rng(1))
    assert dz.shape == (3,) and y.shape == (4,)

    soc_std, tb_std = ens.disagreement(X_val[0])
    assert soc_std >= 0 and tb_std >= 0

    cfg = {"gates": {"r2_min": -1e9, "soc_mae_20step": 1e9, "tb_mae_20step_K": 1e9,
                      "calib_2sigma": [0.0, 1.0]}}
    metrics, passed, detail = evaluate_gates(ens, val, cfg)
    assert isinstance(passed, (bool, np.bool_))
    assert passed   # thresholds above are deliberately unpassable-to-fail, just checking it runs
    assert set(detail) == {"r2_dSOC", "r2_dTb", "r2_Erec", "soc_mae_20step", "tb_mae_20step", "calibration"}
