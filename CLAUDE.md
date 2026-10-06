# CLAUDE.md — RegenDyna

Context for Claude Code (and any teammate) to pick up this repo cold. Read this, then
`docs/STATUS.md` for where we are. The full spec is `docs/RegenDyna_PRD.pdf` (v1.0, LOCKED,
28 Sep 2026). **If this file and the PRD disagree, the PRD wins.** Flag the mismatch; don't guess.

## What this project is

ME3106 Automotive Technology mini-project, IIT Patna. The team has a CS background (PyTorch) and no
automotive background. The timeline is 8 weeks: W1 = 29 Sep 2026 and W8 = 17 Nov 2026 (submit).

When an EV brakes, the driver's requested wheel torque `T_req` can be delivered by the motor as a
generator (regen, which charges the battery) or by the friction pads (which waste it as heat). We
learn a policy that, **once per second while braking**, picks the regen share
`u ∈ {0, 0.1, …, 1.0}` (11 discrete actions). A hard-coded safety layer makes friction cover the
rest, so **the car's motion is identical under every policy**. The goal is to maximise recovered
energy while limiting battery current stress, over-temperature, chatter and torque deficit. The
trade-off is sequential (heat and SOC now limit regen later), so we use RL. Simulink episodes are
expensive, so we use **Deep Dyna-Q**: Double DQN plus a 5-member probabilistic ensemble world model
that learns **only the battery's response**. Speed, braking demand and grade are replayed from
real logs.

## Architecture (two worlds that talk only through files — D1)

```
MATLAB/Simulink (R1)                        Python (R2, R3, R4)
simulink/ev_regen.slx ──run_batch──▶ data/raw/<round>/<id>.parquet + <id>.json
                                             │ dataset.py (schema v1), reward.py
                                             ▼
                                    models/ensemble.py ─▶ envs/dream_env.py
                                             │                   │ imagined
                                             ▼                   ▼
                                    agents/dyna_dqn.py (Double DQN, k planning batches)
                                             │ export/export_weights.py
simulink/policy_block.m ◀── qnet_weights.mat + norm_stats ───────┘
(refresh rounds: the policy runs in Simulink → new episodes)
```

Python never calls MATLAB. There is no live bridge, no MATLAB Engine, no ONNX and no Simulink Coder.

## Repo map

- `config/`: **single source of truth for every number.** `vehicle.json`, `limits.json`,
  `reward.yaml`, `train.yaml`, `scenarios.yaml`. MATLAB and Python both read these files.
  Never hard-code a number that lives here.
- `simulink/`: `init_params.m` (loads config), `regen_limit.m` (eq. 6), `export_limits_grid.m`,
  `policy_block.m` (every policy behind `policy_id`), plus stubs: `make_motor_map`,
  `scenario_sampler`, `run_episode`, `run_batch`, `verify_model`. `ev_regen.slx` is **not built
  yet** (see `simulink/README_simulink.md`).
- `python/regen/`: `limits.py` ✅, `reward.py` ✅, `models/qnet.py` ✅ (plus mask helpers),
  `dataset.py` (loader ✅, transitions TODO), `normalize.py`, `models/ensemble.py`,
  `envs/dream_env.py`, `agents/dyna_dqn.py`, `eval/metrics.py` (degradation proxy ✅),
  `eval/plots.py`, `export/export_weights.py`. All stubs have their spec in the docstring.
- `scripts/`: `train_wm.py`, `train_agent.py`, `run_ablation.py`, `make_figures.py` (stubs).
- `tests/`: `test_reward.py` ✅, `test_limits.py` ✅, and three parity/env tests that are skipped
  until their pieces exist.
- `data/raw/` is git-ignored and zipped/archived per round. `reports/` holds figures, tables and
  the final report.

Run the tests with `pip install -r requirements.txt && pytest`. `pyproject.toml` puts `python/` on
the path.

## Locked decisions (don't change without the PRD §1 change policy + a changelog entry)

| ID | Decision |
|---|---|
| D1 | Batch file coupling. Simulink runs whole episodes and writes Parquet + JSON; Python learns offline. |
| D2 | Our own 1-RC ECM + lumped thermal battery (4 equations). `V1` and `T_b` must be logged. |
| D3 | One `limits.json` read by both sides; parity test to 1e-9 on a 10k grid. |
| D4 | 1 Hz decisions, ZOH; γ = 0.99. Sim step 10 ms, ode3. |
| D5 | Reward is computed **only** in Python (`reward.py`) from logged physics, so data can be re-scored without re-simulating. |
| D6 | 11 discrete actions + masking: not braking ⇒ only action 0 is legal, and masked max in every Bellman target. |
| D7 | Five-term reward with fixed weights (below). No SOC term, no jerk term. |
| D8 | Designed exploration (4 behaviour policies); test on held-out drive cycles. |
| D9 | Factored world model: learn only p(Δz, y ∣ z, x, u) with z = (SOC, T_b, V1). Replay exogenous x. |
| D10 | Deep Dyna-Q with Double DQN. CQL (α = 1) only as the documented divergence fallback. |
| D11 | The policy runs in Simulink as a hand-written MLP forward pass in a MATLAB Function block. |

## Key specs (quick reference)

**Reward** (per 1 s step, `config/reward.yaml`):
`r = 0.1·E_rec[Wh] − 1.0·g(T_b)·max(0, c̄−0.5)² − 0.05·|u_t − u_{t−1}|·1[brk_{t−1}] − 0.05·max(0, T_b−45)² − 2.0·δ̄²`,
with `g(T) = 1 + max(0,(25−T)/15) + max(0,(T−35)/10)`. The one-step optimum is c* ≈ 1.06 C at 25 °C
and ≈ 0.78 C at 45 °C (checked by a test).

**Regen limit** (wheel N·m):
`T_rg_max = f_v(v)·min(T_max(ω_m)·G·η_d, V_nom·I_chg_max/(ω_w·η_rg))`,
`I_chg_max = 1.5C·f_SOC·f_T`, `T_max(ω) = min(250, 110000/ω)`, G = 9, η_d = 0.97, η_rg = 0.85,
r_w = 0.31 m, 1C = 113 A.

**State (11, this order):** v(z), T_req/5000, braking, grade(z), grade_ahead(z), SOC, T_b(z),
T_amb(z), clip(T_rg_max/max(T_req, 50), 0, 2), u_{t−1} (0 if the previous step was not braking),
Ī_{t−1}/(1.5·113). The z-stats are fit on the Round 0 train split only and frozen in
`norm_stats.json`.

**Braking** means `T_req > 50 N·m`. Coasting gets no regen. Episodes end on a time limit, so
**bootstrap through the last step** (don't treat it as terminal).

**World model:** 13 inputs, 7 outputs (ΔSOC, ΔT_b, ΔV1, E_rec, Ī, c̄, δ̄), each a Gaussian.
3×200 SiLU layers, 5 members trained on bootstrap resamples, NLL + 0.01 logvar-bound loss. Retrain
from scratch every round. Planning is **only** allowed if all gates pass: one-step R² ≥ 0.95 for
ΔSOC, ΔT_b and E_rec; 20-step SOC MAE < 0.005; 20-step T_b MAE < 0.5 K; 2σ coverage 90–98%.

**DreamEnv:** H = 20. 80% of starts fall in the 5 s before braking onset. A random member is used
per step. Truncate when ensemble std exceeds 2× the validation median. Rollouts use ε = 0.1.
`D_model` is a 400k FIFO and is never mixed into `D_real`.

**Agent:** Q-net 11–256–256–11 ReLU; Adam 3e-4; batch 256; Huber loss; grad clip 10; soft
τ = 0.005; 100k real updates per round, each followed by k = 5 planning updates; 512 rollouts every
1000 updates; seeds 0, 1, 2.

**Data budget:** Round 0 has 120 episodes (40 uniform-random per step, 30 random-constant per event,
20 greedy, 30 ε-greedy 0.3). Rounds 1 and 2 add 30 episodes each (current policy, ε = 0.1 on
braking steps). Total: 180.

**Test set (never touch during development):**

- T1: US06 rolling, 30 °C, SOC 0.60
- T2: MIDC flat, 38 °C, SOC 0.70
- T3: ghat descent, −7%, 12 km, 30 °C, SOC 0.85
- T4: US06 mixed, 44 °C, SOC 0.50
- T5: MIDC rolling, 8 °C, SOC 0.50

**Baselines:**

- B0: friction only
- B1: u = 1
- B2: rule-based, rate-limited ±0.2/s
- B3: myopic one-step optimiser (**the key one**, H2)

**Hypotheses:**

- H1: k = 5 gives ≥ 10% higher test return than k = 0 at 20 and 40 real episodes.
- H2: the agent is ≥ B3 overall and strictly better on T3 and T4.
- H3: compared with B1, D is ≥ 15% lower and η_rec drops by ≤ 5 pp.
- H4: deficit > 5% in < 0.5% of braking steps, and the worst case is < 15%.

A measured miss is reported as a miss.

## Conventions and rules for agents working here

- Wheel-side torques in N·m, speeds in m/s (suffix `_kmh` otherwise), temperatures in °C (K only
  inside the degradation proxy), energies in Wh, current positive when **discharging**.
- Any change to the log schema (PRD §7.10) bumps `LOG_SCHEMA_VERSION` in `dataset.py` **and** the
  MATLAB writer. Python refuses unknown versions.
- Any change to the limit map, the Q-net shape or the state feature order must keep the parity
  tests green (`test_limits_parity`, `test_qnet_parity`).
- Train/val splits are **by episode**, never by row.
- Every training run writes `runs/<id>/run.json` with the git commit, config hashes, seeds and the
  episode-ID manifest (PRD §15.5). Everything is seeded.
- Figures and tables come only from `make_figures.py`. No hand-edited numbers.
- Scope creep (hybrids, SAC, one-pedal driving…) goes into "future work", not the code (risk R8).
- Keep the Dyna-DQN hand-written (~400 lines). No Stable-Baselines3 or mbrl-lib.
- **Update `docs/STATUS.md` at the end of every work session:** what was done, what's next, and
  any blockers.

## Open questions / interpretations (confirm with the team, then move to the PRD changelog)

1. **Reward T_b timing:** `reward.py` uses T_b at the **start** of the interval (the logged value).
   The PRD doesn't say start or end.
2. **Chatter at braking release:** as written, `|u_t − u_{t−1}|·1[brk_{t−1}]` with `u_t = 0` on a
   non-braking step penalises the step right after braking ends, by the last `u`. This is
   implemented literally. Decide whether that's intended.
3. **The `c_chg` column** is the mean *charging* C-rate (≥ 0) and is used as `c̄` in the stress
   term. Confirm the MATLAB logger computes it from charging current only.
4. **The parity-test grid** covers T_b from −25 to 85 °C and v from 0 to 162 km/h. Widen it if the
   sim can exceed that range.
5. **Deficit, CQL, B3:** three pending spec changes, applied in code: see `docs/PRD_CHANGELOG.md`.
