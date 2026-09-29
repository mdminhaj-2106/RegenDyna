"""MATLAB vs Python limit map on a 10k-point grid, tol 1e-9 (PRD 7.6 D3, 15.4).
MATLAB side: simulink/export_limits_grid.m writes tests/fixtures/limits_grid_matlab.csv
with columns v_ms, soc, T_b_C, T_rg_max.
"""
from pathlib import Path

import numpy as np
import pytest

from regen.limits import load_limit_params, regen_limit_wheel_Nm

CSV = Path(__file__).parent / "fixtures" / "limits_grid_matlab.csv"


@pytest.mark.skipif(not CSV.exists(), reason="run simulink/export_limits_grid.m first")
def test_limits_parity():
    d = np.loadtxt(CSV, delimiter=",", skiprows=1)
    py = regen_limit_wheel_Nm(d[:, 0], d[:, 1], d[:, 2], load_limit_params())
    np.testing.assert_allclose(py, d[:, 3], rtol=0, atol=1e-9)
