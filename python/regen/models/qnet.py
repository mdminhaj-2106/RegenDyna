"""Q-network (PRD v1.0 sections 11.1, 12). Owner: R3.

MLP 11-256-256-11, ReLU. Exported layer-for-layer to MATLAB (export/export_weights.py) so the
forward pass must stay exactly: q = W3 relu(W2 relu(W1 s + b1) + b2) + b3. Do not add layers,
dueling heads or normalisation layers without a PRD change (D11 parity test depends on it).
"""
from __future__ import annotations

import torch
from torch import nn

from ..normalize import N_ACTIONS, N_STATE

NEG_INF = -1e9


class QNet(nn.Module):
    def __init__(self, n_in: int = N_STATE, hidden=(256, 256), n_out: int = N_ACTIONS):
        super().__init__()
        assert len(hidden) == 2, "export/parity assumes exactly 3 Linear layers"
        self.l1 = nn.Linear(n_in, hidden[0])
        self.l2 = nn.Linear(hidden[0], hidden[1])
        self.l3 = nn.Linear(hidden[1], n_out)

    def forward(self, s: torch.Tensor) -> torch.Tensor:
        return self.l3(torch.relu(self.l2(torch.relu(self.l1(s)))))


def masked_q(q: torch.Tensor, mask: torch.Tensor) -> torch.Tensor:
    """mask: bool [B, 11], True = legal. Illegal actions get -1e9 (PRD eq. 9)."""
    return torch.where(mask, q, torch.full_like(q, NEG_INF))


def braking_mask(braking: torch.Tensor) -> torch.Tensor:
    """braking: bool [B]. Braking -> all 11 legal; not braking -> only action 0."""
    B = braking.shape[0]
    mask = torch.zeros(B, N_ACTIONS, dtype=torch.bool, device=braking.device)
    mask[:, 0] = True
    mask[braking] = True
    return mask
