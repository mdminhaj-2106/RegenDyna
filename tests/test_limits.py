"""Python-side sanity checks of the limit map (mirrors verification test V4, PRD 7.11)."""
import numpy as np
import pytest

from regen.limits import f_soc, f_temp, load_limit_params, regen_limit_wheel_Nm

P = load_limit_params()
V = 60 / 3.6  # 60 km/h


def test_hot_battery_blocks_regen():
    assert regen_limit_wheel_Nm(V, 0.5, 52.0, P) == pytest.approx(0.0)


def test_soc_taper():
    assert f_soc(0.85, P) == pytest.approx(1.0)
    assert f_soc(0.94, P) == pytest.approx(0.5)
    assert f_soc(0.99, P) == pytest.approx(0.0)
    assert regen_limit_wheel_Nm(V, 0.97, 25.0, P) < regen_limit_wheel_Nm(V, 0.5, 25.0, P)


def test_temperature_window():
    assert f_temp(25, P) == pytest.approx(1.0)
    assert f_temp(7.5, P) == pytest.approx(0.5)
    assert f_temp(45, P) == pytest.approx(0.5)


def test_low_speed_fade_and_standstill():
    assert regen_limit_wheel_Nm(0.0, 0.5, 25.0, P) == 0.0
    assert regen_limit_wheel_Nm(4 / 3.6, 0.5, 25.0, P) == 0.0
    # 10 km/h: f_v = 0.5, motor-bound (250*9*0.97 = 2182.5) -> 1091.25
    assert regen_limit_wheel_Nm(10 / 3.6, 0.5, 25.0, P) == pytest.approx(1091.25)


def test_motor_bound_at_moderate_speed():
    # 30 km/h, cool battery: motor below base speed -> 250*9*0.97 = 2182.5 N*m, unless battery binds
    lim = regen_limit_wheel_Nm(30 / 3.6, 0.5, 25.0, P)
    assert 0 < lim <= 250 * 9.0 * 0.97 + 1e-9


def test_vectorised():
    out = regen_limit_wheel_Nm(np.full(5, V), np.linspace(0.3, 1.0, 5), np.full(5, 25.0), P)
    assert out.shape == (5,) and np.all(np.diff(out) <= 1e-9)
