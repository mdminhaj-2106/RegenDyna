"""Export Q-net + norm stats to MATLAB (PRD v1.0 section 12, decision D11). Owner: R4.

Writes qnet_weights.mat with W1,b1,W2,b2,W3,b3 (MATLAB orientation: W is [out x in]) plus
norm_stats (mean/std for the z-scored features, in normalize.STATE_FEATURES order).
Parity: tests/test_qnet_parity.py (1000 random states, tol 1e-5).
"""
from __future__ import annotations


def export_qnet(qnet, norm_stats, out_path):
    """TODO(R4): scipy.io.savemat(out_path, {...}). Add scipy to requirements when implemented."""
    raise NotImplementedError
