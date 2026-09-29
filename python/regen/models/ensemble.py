"""Probabilistic ensemble world model (PRD v1.0 section 10, decision D9). Owner: R3.

Learns ONLY the endogenous battery response:  p_phi(dz, y | z, x, u)
  inputs (13, z-scored): z=(SOC, T_b, V1), x=(v, v_next, T_req, P_trac, grade, T_amb), u,
                         T_rg_max (computed by limits.py), braking flag, I_mean_{t-1}
  outputs (7, z-scored): dSOC, dT_b, dV1, E_rec, I_mean, c_chg, deficit -- Gaussian mean + logvar
Do NOT learn speed / driver / limits / reward.

Spec: 5 members, each on a bootstrap resample of D_real; MLP 3x200 SiLU; PETS-style soft-bounded
logvar; loss = Gaussian NLL + 0.01*(max_logvar - min_logvar); Adam lr 1e-3, wd 1e-5, batch 256,
<=200 epochs, early stop on val NLL (patience 10). Retrain from scratch every round.
Quality gates (train.yaml:gates) decide whether planning is allowed (k -> 0 if any fails).
"""
from __future__ import annotations

WM_INPUTS = ["SOC", "T_b", "V1", "v", "v_next", "T_req", "P_trac", "grade", "T_amb",
             "u", "T_rg_max", "braking", "I_prev"]
WM_OUTPUTS = ["dSOC", "dT_b", "dV1", "E_rec", "I_mean", "c_chg", "deficit"]


class GaussianMLP:  # TODO(R3): torch nn.Module with soft-bounded logvar
    pass


class Ensemble:  # TODO(R3): fit(), predict(member=None), sample_step(), disagreement()
    pass


def evaluate_gates(ensemble, val_episodes, cfg):
    """TODO(R3): one-step R2, 20-step open-loop SOC/T_b MAE, 2-sigma calibration. Return dict + bool."""
    raise NotImplementedError
