"""Export Q-net + norm stats to MATLAB (PRD v1.0 section 12, decision D11). Owner: R4.

Writes qnet_weights.mat with W1,b1,W2,b2,W3,b3 (MATLAB orientation: W is [out x in], b is a column)
plus mu, sd, zmask (11x1, normalize.STATE_FEATURES order; mu=0, sd=1 where zmask is false).
In MATLAB, `W = load('qnet_weights.mat')` is exactly the struct run_episode.m expects as opts.qnet_W.
Parity: tests/test_qnet_parity.py against simulink/qnet_parity.m.

Usage: python -m regen.export.export_weights runs/<id>   (reads qnet.pt + norm_stats.json there)
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import scipy.io
import torch

from ..models.qnet import QNet
from ..normalize import STATE_FEATURES, Z_SCORED, load_norm_stats


def norm_vectors(norm_stats):
    mu = np.array([norm_stats[f]["mean"] if f in Z_SCORED else 0.0 for f in STATE_FEATURES])
    sd = np.array([norm_stats[f]["std"] if f in Z_SCORED else 1.0 for f in STATE_FEATURES])
    zmask = np.array([f in Z_SCORED for f in STATE_FEATURES], dtype=float)
    return mu, sd, zmask


def export_qnet(qnet, norm_stats, out_path):
    col = lambda x: np.asarray(x, dtype=np.float64).reshape(-1, 1)  # noqa: E731
    w = {k: v.detach().double().numpy() for k, v in qnet.state_dict().items()}
    mu, sd, zmask = norm_vectors(norm_stats)
    scipy.io.savemat(out_path, {
        "W1": w["l1.weight"], "b1": col(w["l1.bias"]),
        "W2": w["l2.weight"], "b2": col(w["l2.bias"]),
        "W3": w["l3.weight"], "b3": col(w["l3.bias"]),
        "mu": col(mu), "sd": col(sd), "zmask": col(zmask),
    })


def load_run_qnet(run_dir):
    q = QNet()
    q.load_state_dict(torch.load(Path(run_dir) / "qnet.pt")["q"])
    return q.double().eval()


if __name__ == "__main__":
    run = Path(sys.argv[1])
    export_qnet(load_run_qnet(run), load_norm_stats(run / "norm_stats.json"), run / "qnet_weights.mat")
    print(f"wrote {run / 'qnet_weights.mat'}")
