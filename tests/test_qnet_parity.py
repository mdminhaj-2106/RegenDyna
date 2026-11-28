"""Python Q-net vs MATLAB forward pass, 1000 random states, tol 1e-5 (PRD 12 D11, 15.4).

The Python side exports a random-init Q-net + norm stats, MATLAB (simulink/qnet_parity.m) runs the
policy_1hz case-20 forward pass on raw states, and we compare against torch on the same states
normalised the Python way (normalize.Z_SCORED). Skipped when MATLAB isn't installed.
"""
import shutil
import subprocess
from pathlib import Path

import numpy as np
import pytest
import torch

from regen.export.export_weights import export_qnet
from regen.models.qnet import QNet
from regen.normalize import STATE_FEATURES, Z_SCORED

ROOT = Path(__file__).resolve().parents[1]
MATLAB = shutil.which("matlab") or "/Applications/MATLAB_R2026b.app/bin/matlab"


@pytest.mark.skipif(not Path(MATLAB).exists(), reason="MATLAB not installed")
def test_qnet_parity(tmp_path):
    torch.manual_seed(0)
    q = QNet().double().eval()
    rng = np.random.default_rng(0)
    norm = {f: {"mean": float(rng.normal()), "std": float(rng.uniform(0.5, 3))} for f in Z_SCORED}
    export_qnet(q, norm, tmp_path / "w.mat")
    raw = rng.normal(size=(1000, len(STATE_FEATURES))) * 5
    np.savetxt(tmp_path / "s.csv", raw, delimiter=",")

    cmd = (f"addpath('{ROOT / 'simulink'}'); "
           f"qnet_parity('{tmp_path / 'w.mat'}', '{tmp_path / 's.csv'}', '{tmp_path / 'q.csv'}')")
    subprocess.run([MATLAB, "-batch", cmd], check=True, timeout=300)
    q_matlab = np.loadtxt(tmp_path / "q.csv", delimiter=",")

    s = raw.copy()
    for i, f in enumerate(STATE_FEATURES):
        if f in Z_SCORED:
            s[:, i] = (s[:, i] - norm[f]["mean"]) / norm[f]["std"]
    with torch.no_grad():
        q_py = q(torch.as_tensor(s)).numpy()
    np.testing.assert_allclose(q_matlab, q_py, rtol=0, atol=1e-5)
