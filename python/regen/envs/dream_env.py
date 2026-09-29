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


class DreamEnv:  # TODO(R3): subclass gymnasium.Env
    pass
