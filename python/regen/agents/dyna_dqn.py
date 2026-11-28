"""Deep Dyna-Q with Double DQN (PRD v1.0 section 11, Algorithm 1, decision D10). Owner: R3.

One round:
  1 re-score D_real with reward.py
  2 train ensemble; evaluate gates; if any fails -> k = 0
  3 init Q (or warm-start from previous round); target <- Q
  4 for n in 1..100k:
       if k>0 and n % 1000 == 1: 512 imagined rollouts (H<=20, eps=0.1) -> D_model
       Update(batch 256 from D_real)                    # direct RL
       k x Update(batch 256 from D_model)               # planning
  Update: a* = argmax_{a in A(s')} Q(s',a); y = r + gamma * Qbar(s', a*)  (bootstrap at time limits)
          Huber(delta=1), grad-norm clip 10, soft target tau=0.005, Adam 3e-4
Divergence watch: mean max_a Q on a fixed 2k-state probe set; if it leaves ~+/-3x the discounted
return scale, enable CQL (alpha=1) and log it as a PRD change.
"""
from __future__ import annotations

import numpy as np
import torch
from torch import nn

from ..models.qnet import QNet, braking_mask, masked_q
from ..normalize import N_ACTIONS, N_STATE, STATE_FEATURES

BRAKING_IDX = STATE_FEATURES.index("braking")   # raw 0/1 flag, never z-scored


class ReplayBuffer:
    """Fixed-capacity FIFO buffer of (s, a, r, s2, mask2) transitions, numpy-backed."""

    def __init__(self, capacity: int, n_state: int = N_STATE, n_actions: int = N_ACTIONS):
        self.capacity = capacity
        self.s = np.zeros((capacity, n_state), dtype=np.float32)
        self.a = np.zeros(capacity, dtype=np.int64)
        self.r = np.zeros(capacity, dtype=np.float32)
        self.s2 = np.zeros((capacity, n_state), dtype=np.float32)
        self.mask2 = np.zeros((capacity, n_actions), dtype=bool)
        self.size = 0
        self.pos = 0

    def push(self, s, a, r, s2, mask2):
        i = self.pos
        self.s[i], self.a[i], self.r[i], self.s2[i], self.mask2[i] = s, a, r, s2, mask2
        self.pos = (self.pos + 1) % self.capacity
        self.size = min(self.size + 1, self.capacity)

    def sample(self, batch_size: int, rng: np.random.Generator):
        idx = rng.integers(0, self.size, size=batch_size)
        return self.s[idx], self.a[idx], self.r[idx], self.s2[idx], self.mask2[idx]

    def __len__(self):
        return self.size


class DynaDQN:
    """Hand-written Deep Dyna-Q, Double DQN (D10). No RL framework (PRD 15.1)."""

    def __init__(self, train_cfg: dict, seed: int = 0, device: str = "cpu", use_cql: bool = False,
                 al_alpha: float = 0.0):
        torch.manual_seed(seed)
        self.device = device
        hidden = tuple(train_cfg["qnet_hidden"])
        self.q = QNet(hidden=hidden).to(device)
        self.q_target = QNet(hidden=hidden).to(device)
        self.q_target.load_state_dict(self.q.state_dict())
        self.opt = torch.optim.Adam(self.q.parameters(), lr=train_cfg["lr"])
        self.gamma = train_cfg["gamma"]
        self.tau = train_cfg["target_tau"]
        self.huber_delta = train_cfg["huber_delta"]
        self.grad_clip = train_cfg["grad_clip_norm"]
        self.k = train_cfg["planning_ratio_k"]
        self.batch_size = train_cfg["batch"]
        self.use_cql = use_cql
        self.cql_alpha = train_cfg.get("cql_alpha_fallback", 1.0)
        # Advantage learning (Bellemare et al. 2016): y -= al_alpha * (max_a Qbar(s,a) - Qbar(s,a)).
        # Widens the action gap ~1/(1-al_alpha)x without changing the Q-net shape (D11 parity).
        # PRD_CHANGELOG C4. 0 = plain Double DQN.
        self.al_alpha = al_alpha
        self.rng = np.random.default_rng(seed)
        self.model_buffer = ReplayBuffer(train_cfg["model_buffer_capacity"])

    def _to_tensors(self, batch):
        s, a, r, s2, mask2 = batch
        t = lambda x, dt: torch.as_tensor(x, dtype=dt, device=self.device)  # noqa: E731
        return t(s, torch.float32), t(a, torch.int64), t(r, torch.float32), t(s2, torch.float32), t(mask2, torch.bool)

    def update(self, batch, cql: bool = True) -> float:
        """cql=False for planning batches: D_model is the agent's own (eps-greedy) rollouts, so the CQL
        penalty there would keep boosting whatever action is currently greedy (seen: each seed locked
        onto a different arbitrary u). Conservatism belongs on the fixed real data only."""
        s, a, r, s2, mask2 = self._to_tensors(batch)
        with torch.no_grad():
            a_star = masked_q(self.q(s2), mask2).argmax(dim=1)                 # online net SELECTS
            y = r + self.gamma * masked_q(self.q_target(s2), mask2).gather(1, a_star.unsqueeze(1)).squeeze(1)
            if self.al_alpha > 0:
                qt_s = masked_q(self.q_target(s), braking_mask(s[:, BRAKING_IDX] > 0.5))
                gap = qt_s.max(dim=1).values - qt_s.gather(1, a.unsqueeze(1)).squeeze(1)
                y = y - self.al_alpha * gap
        q_all = self.q(s)
        q_sa = q_all.gather(1, a.unsqueeze(1)).squeeze(1)
        loss = nn.functional.huber_loss(q_sa, y, delta=self.huber_delta)
        if self.use_cql and cql:
            loss = loss + self.cql_alpha * (torch.logsumexp(q_all, dim=1) - q_sa).mean()
        self.opt.zero_grad()
        loss.backward()
        nn.utils.clip_grad_norm_(self.q.parameters(), self.grad_clip)
        self.opt.step()
        with torch.no_grad():
            for tp, p in zip(self.q_target.parameters(), self.q.parameters()):
                tp.mul_(1 - self.tau).add_(p, alpha=self.tau)
        return float(loss.item())

    def act(self, obs, mask, eps: float = 0.0):
        """Masked eps-greedy action for one observation (used to drive DreamEnv rollouts)."""
        if self.rng.random() < eps:
            return int(self.rng.choice(np.flatnonzero(mask)))
        with torch.no_grad():
            qv = self.q(torch.as_tensor(obs, dtype=torch.float32, device=self.device).unsqueeze(0))
            qv = masked_q(qv, torch.as_tensor(mask, dtype=torch.bool, device=self.device).unsqueeze(0))
            return int(qv.argmax(dim=1).item())

    def refresh_model_buffer(self, dream_env, n_rollouts: int, eps: float = 0.1):
        """Run n_rollouts imagined episodes in DreamEnv, push every transition to D_model (PRD 10.4)."""
        for _ in range(n_rollouts):
            obs, info = dream_env.reset()
            mask = info["action_mask"]
            done = False
            while not done:
                a = self.act(obs, mask, eps=eps)
                next_obs, r, terminated, truncated, info = dream_env.step(a)
                next_mask = info["action_mask"]
                self.model_buffer.push(obs, a, r, next_obs, next_mask)
                obs, mask = next_obs, next_mask
                done = terminated or truncated

    def check_divergence(self, probe_states, return_scale: float):
        """Mean max_a Q on a fixed probe set (PRD 11 trap box). Returns (diverged, mean_max_q).
        Enabling CQL on divergence is a human call to make and log (PRD change policy, section 1),
        not something this method does automatically."""
        with torch.no_grad():
            qv = self.q(torch.as_tensor(probe_states, dtype=torch.float32, device=self.device))
            mean_max_q = float(qv.max(dim=1).values.mean().item())
        return abs(mean_max_q) > 3 * abs(return_scale), mean_max_q

    def train_round(self, real_sample_fn, n_updates: int = 100_000, dream_env=None,
                     rollout_every: int = 1000, rollouts_per_refresh: int = 512,
                     probe_states=None, probe_return_scale: float | None = None,
                     log_every: int = 1000, on_probe=None):
        """One round of Algorithm 1. real_sample_fn(batch_size, rng) -> (s,a,r,s2,mask2) sampled
        from D_real. `on_probe(n, diverged, mean_max_q)` is called every log_every updates if a
        probe set is given."""
        for n in range(1, n_updates + 1):
            if self.k > 0 and dream_env is not None and n % rollout_every == 1:
                self.refresh_model_buffer(dream_env, rollouts_per_refresh)
            self.update(real_sample_fn(self.batch_size, self.rng))
            for _ in range(self.k):
                if len(self.model_buffer) >= self.batch_size:
                    self.update(self.model_buffer.sample(self.batch_size, self.rng), cql=False)
            if probe_states is not None and n % log_every == 0:
                diverged, mean_max_q = self.check_divergence(probe_states, probe_return_scale or 1.0)
                if on_probe is not None:
                    on_probe(n, diverged, mean_max_q)
