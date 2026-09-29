"""Hand-computed reward cases (PRD 15.4)."""
import numpy as np
import pytest

from regen.reward import compute_reward, load_reward_weights, reward_terms, stress_multiplier

W = load_reward_weights()


def test_zero_braking_is_zero():
    r = compute_reward(E_rec_Wh=0, c_chg=0, u=0, u_prev=0, braking_prev=0, T_b_C=25, deficit=0, w=W)
    assert r == pytest.approx(0.0)


def test_g_multiplier_points():
    assert stress_multiplier(25, W) == pytest.approx(1.0)
    assert stress_multiplier(30, W) == pytest.approx(1.0)
    assert stress_multiplier(10, W) == pytest.approx(2.0)
    assert stress_multiplier(45, W) == pytest.approx(2.0)


def test_pure_greedy_step_at_1C_25C():
    # 1 s at 1C ~ 11.1 Wh -> energy 1.11; stress 1*(1-0.5)^2 = 0.25
    r = compute_reward(E_rec_Wh=11.1, c_chg=1.0, u=1.0, u_prev=1.0, braking_prev=1,
                       T_b_C=25, deficit=0, w=W)
    assert r == pytest.approx(1.11 - 0.25)


def test_overtemp_and_chatter_and_deficit():
    t = reward_terms(E_rec_Wh=0, c_chg=0, u=0.2, u_prev=0.8, braking_prev=1,
                     T_b_C=47, deficit=0.1, w=W)
    assert t["overtemp"] == pytest.approx(-0.05 * 4)
    assert t["chatter"] == pytest.approx(-0.05 * 0.6)
    assert t["deficit"] == pytest.approx(-2.0 * 0.01)


def test_one_step_optimum_matches_prd():
    # PRD 8.3: c* = 0.5 + 0.555/g  -> ~1.06C at 25 C, ~0.78C at 45 C
    c = np.linspace(0, 1.5, 15001)
    for T, expected in [(25, 1.055), (45, 0.7775)]:
        r = compute_reward(E_rec_Wh=11.1 * c, c_chg=c, u=0, u_prev=0, braking_prev=0,
                           T_b_C=T, deficit=0, w=W)
        assert c[np.argmax(r)] == pytest.approx(expected, abs=1e-3)
