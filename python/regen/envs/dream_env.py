"""DreamEnv: imagined rollouts / counterfactual replay (PRD v1.0 section 10.4). Owner: R3.

gymnasium.Env, action_space Discrete(11), observation_space Box(11), info["action_mask"].
- Start: pick a real episode + t0 (80% within 5 s before a braking onset, 20% uniform); start
  state from the log.
- Step: exogenous x_{t0..t0+H} replayed from THAT episode; random ensemble member per step;
  z_{t+1} = z_t + dz; limits + braking flag via limits.py; reward via reward.py.
- Horizon H = 20; truncate early if normalised ensemble std of dT_b or dSOC > kappa x val median.
- Transitions go to D_model (FIFO 400k), never mixed with D_real.
Test: replaying logged actions must reproduce logged SOC within gate tolerance (test_dream_env).
"""
from __future__ import annotations

import gymnasium as gym
import numpy as np
import pandas as pd
from gymnasium import spaces

from ..limits import load_limit_params, regen_limit_wheel_Nm
from ..normalize import N_ACTIONS, N_STATE, make_state
from ..reward import compute_reward, load_reward_weights


class DreamEnv(gym.Env):
    metadata = {"render_modes": []}

    def __init__(self, episodes, ensemble, norm_stats, rollout_horizon: int = 20,
                 disagreement_kappa: float = 2.0, disagreement_median=(1.0, 1.0),
                 pre_brake_frac: float = 0.8, pre_brake_s: float = 5.0, seed: int = 0):
        """episodes: list of (df, meta) REAL episodes to replay exogenous data from (PRD D9).
        disagreement_median: (soc_std_median, tb_std_median) from validation data (PRD 10.3/10.4)
        -- ponytail: defaults to (1.0, 1.0) if the caller hasn't calibrated these yet; that makes
        the truncation gate a no-op (nothing exceeds kappa*1.0 in practice for a well-fit model),
        so training still runs, it just isn't actually enforcing the "model is unsure" cutoff.
        Pass the real medians (e.g. from evaluate_gates's validation run) before Round 1+.
        """
        super().__init__()
        self.episodes = [(df.sort_values("t").reset_index(drop=True), meta) for df, meta in episodes]
        self.ensemble = ensemble
        self.norm_stats = norm_stats
        self.H = rollout_horizon
        self.kappa = disagreement_kappa
        self.soc_std_median, self.tb_std_median = disagreement_median
        self.pre_brake_frac = pre_brake_frac
        self.pre_brake_s = pre_brake_s
        self.lp = load_limit_params()
        self.rw = load_reward_weights()
        self.rng = np.random.default_rng(seed)
        self.action_space = spaces.Discrete(N_ACTIONS)
        self.observation_space = spaces.Box(low=-np.inf, high=np.inf, shape=(N_STATE,), dtype=np.float32)
        self._df = None
        self._t0 = None
        self._h = None
        self._z = None            # (SOC, T_b, V1)
        self._u_prev = 0.0
        self._braking_prev = False
        self._I_prev = 0.0

    def _find_braking_onsets(self, df):
        b = df["braking"].to_numpy(bool)
        return np.where(b[1:] & ~b[:-1])[0] + 1

    def _regen_limit(self):
        return regen_limit_wheel_Nm(np.array([self._row_v]), np.array([self._z[0]]),
                                     np.array([self._z[1]]), self.lp)[0]

    def _obs_and_mask(self, row, braking):
        pseudo = row.copy()
        pseudo["SOC"], pseudo["T_b"], pseudo["V1"] = self._z[0], self._z[1], self._z[2]
        self._row_v = row["v"]
        pseudo["T_rg_max"] = self._regen_limit()
        prev = pd.Series({"u_cmd": self._u_prev, "braking": self._braking_prev, "I_mean": self._I_prev})
        obs = make_state(pseudo, prev, self.norm_stats).astype(np.float32)
        mask = np.zeros(N_ACTIONS, dtype=bool)
        mask[0] = True
        if braking:
            mask[:] = True
        return obs, mask

    def reset(self, *, seed=None, options=None):
        super().reset(seed=seed)
        if seed is not None:
            self.rng = np.random.default_rng(seed)
        df, _meta = self.episodes[self.rng.integers(len(self.episodes))]
        n = len(df)
        onsets = self._find_braking_onsets(df)
        if len(onsets) > 0 and self.rng.random() < self.pre_brake_frac:
            onset = onsets[self.rng.integers(len(onsets))]
            lo = max(0, onset - int(round(self.pre_brake_s)))
            t0 = int(self.rng.integers(lo, onset + 1))
        else:
            t0 = int(self.rng.integers(0, max(n - self.H - 1, 1)))
        self._df, self._t0, self._h = df, t0, 0
        row0 = df.iloc[t0]
        self._z = np.array([row0["SOC"], row0["T_b"], row0["V1"]], dtype=np.float64)
        self._u_prev = 0.0
        self._braking_prev = False
        self._I_prev = 0.0 if t0 == 0 else float(df["I_mean"].iloc[t0 - 1])
        obs, mask = self._obs_and_mask(row0, bool(row0["braking"]))
        return obs, {"action_mask": mask}

    def step(self, action):
        df, i = self._df, self._t0 + self._h
        if i + 1 >= len(df):
            row = df.iloc[i]
            obs, mask = self._obs_and_mask(row, bool(row["braking"]))
            return obs, 0.0, False, True, {"action_mask": mask}

        row, next_row = df.iloc[i], df.iloc[i + 1]
        braking = bool(row["braking"])
        u = (action / 10.0) if braking else 0.0

        T_rg_max = regen_limit_wheel_Nm(np.array([row["v"]]), np.array([self._z[0]]),
                                         np.array([self._z[1]]), self.lp)[0]
        x = np.array([self._z[0], self._z[1], self._z[2], row["v"], row["v_next"], row["T_req"],
                      row["P_trac"], row["grade"], row["T_amb"], u, T_rg_max, float(braking),
                      self._I_prev], dtype=np.float64)
        member = int(self.rng.integers(self.ensemble.n_members))
        dz, y = self.ensemble.sample_step(x, member, self.rng)
        E_rec, I_mean, c_chg, deficit = y
        T_b_start = self._z[1]
        r = compute_reward(E_rec, c_chg, u, self._u_prev, self._braking_prev, T_b_start, deficit, self.rw)

        soc_std, tb_std = self.ensemble.disagreement(x)
        unsure = (soc_std > self.kappa * max(self.soc_std_median, 1e-9) or
                  tb_std > self.kappa * max(self.tb_std_median, 1e-9))

        self._z = self._z + dz
        self._z[0] = float(np.clip(self._z[0], 0.0, 1.0))
        self._u_prev = u
        self._braking_prev = braking
        self._I_prev = I_mean
        self._h += 1

        obs, mask = self._obs_and_mask(next_row, bool(next_row["braking"]))
        truncated = bool(unsure or self._h >= self.H)
        return obs, float(r), False, truncated, {"action_mask": mask}
