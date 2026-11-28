# 3 Method

## 3.1 Decision process

**Action.** u ∈ {0, 0.1, …, 1.0}, chosen at 1 Hz. When the vehicle is not braking (T_req ≤ 50 N·m)
only u = 0 is legal. The mask applies to action selection *and* to the max in every Bellman target
(D6).

**State (11 features).** Speed, T_req/5 000, braking flag, grade, grade 1 s ahead, SOC, T_b, T_amb,
regen headroom clip(T_rg,max / max(T_req, 50), 0, 2), previous u (0 if the previous step was not
braking), and previous mean current/(1.5·113). Speed, grades and temperatures are z-scored with
statistics fitted on the Round-0 training split and then frozen.

**Horizon.** γ = 0.99 (≈ 100 s). Episodes end on a time limit, so the last transition is bootstrapped,
not treated as terminal.

## 3.2 Reward (D5, D7)

    r = 0.1·E_rec − 1.0·g(T_b)·max(0, c̄ − 0.5)² − 0.05·|u_t − u_{t−1}|·1[brk_{t−1}]
        − 0.05·max(0, T_b − 45)² − 2.0·δ̄²
    g(T) = 1 + max(0, (25 − T)/15) + max(0, (T − 35)/10)

with E_rec in Wh and c̄ the mean charging C-rate over the second. The reward is computed only in
Python from logged physics, so the data can be re-scored without re-simulating. There is no SOC term,
because recovered energy already rewards charge. Balancing the energy gain against the stress cost
gives a one-step optimal charge rate of about 1.06 C at 25 °C and 0.78 C at 45 °C (verified by
`tests/test_reward.py`).

## 3.3 Agent: Double DQN

A Q-network 11–256–256–11 (ReLU) scores all actions. The target is

    y = r + γ · Q_target( s′, argmax_{a′ ∈ legal(s′)} Q_online(s′, a′) )

trained with a Huber loss, Adam (3e-4), batch 256, gradient clip 10, soft target updates τ = 0.005,
and 100 000 real-data updates per round, over seeds 0, 1 and 2. Two additions were needed (Section 4):
a conservative Q-learning penalty α·(log Σ_a e^{Q(s,a)} − Q(s, a_data)) with α = 1 on real-data
updates only (C1, the PRD's documented divergence fallback), and advantage learning with α = 0.9 (C4).
The agent is about 400 hand-written lines and uses no RL framework.

## 3.4 World model (D9)

A factored model learns only the battery's response, p(Δz, y | z, x, u), where z = (SOC, T_b, V₁),
x is the exogenous input replayed from real logs (speed, T_req, grade, T_amb, …) and
y = (E_rec, Ī, c̄, δ̄) are the quantities the reward needs. It has 13 inputs and 7 Gaussian outputs
(mean and log-variance), and five members, each 3 × 200 SiLU, trained on bootstrap resamples with a
negative-log-likelihood loss plus a 0.01-weighted log-variance bound. The model is retrained from
scratch every round. Because the road and driver are replayed, the network never has to imagine the
chaotic part of the problem.

**Quality gates (PRD §10.3).** Planning is allowed only if one-step R² ≥ 0.95 for ΔSOC, ΔT_b and
E_rec, 20-step open-loop SOC MAE < 0.005, 20-step T_b MAE < 0.5 K, and 2σ coverage lies in 90–98 %.
If any gate fails, k is forced to 0. For the frozen agent's model (`runs/r0_k0_cql_al0.9_s0`): R² =
0.9999 / 0.9989 / 0.9991, SOC MAE 5.4e-5, T_b MAE 0.0009 K, coverage 96.9 %.

**Calibration (disclosed workaround).** The raw predicted widths were 2–4× too wide. Moving the
log-variance floor from −10 to −20 removed a pinning effect but not the over-width. We fit a
per-output σ scale on the *training* split (`fit_sigma_scale`) so the validation gates remain an
honest test. With it, coverage falls inside the 90–98 % band, but the per-output z-spread is still
0.6–0.9 rather than 1. We report it as a post-hoc recalibration, not native calibration.

## 3.5 Deep Dyna-Q (D10)

Each real-data update is followed by k imagined updates drawn from a separate 400k-transition buffer
D_model, which is never mixed with real data. Every 1 000 updates, 512 imagined rollouts of horizon
20 s are generated: 80 % start in the 5 s before a braking onset, a random ensemble member predicts
each step, actions follow ε = 0.1, the exogenous inputs come from the real episode, and a rollout is
truncated when member disagreement exceeds twice its validation median.

## 3.6 Data (D8)

Round 0 contains 120 episodes from four designed behaviour policies: 40 uniform-random per step, 30
random-constant per braking event, 20 greedy (u = 1) and 30 ε-greedy (0.3). Splits are by episode,
never by row. The development set is scenarios 5001–5020, unseen episodes from the training
distribution, and it was used for every design decision. The held-out test set was run once, after
the policy was frozen:

| Test | Cycle · terrain | T_amb | SOC₀ |
|---|---|---|---|
| T1 | US06 · rolling | 30 °C | 0.60 |
| T2 | MIDC · flat | 38 °C | 0.70 |
| T3 | Ghat descent −7 %, 12 km | 30 °C | 0.85 |
| T4 | US06 · mixed | 44 °C | 0.50 |
| T5 | MIDC · rolling | 8 °C | 0.50 |

MIDC is the exact AIS-137 low-power cycle (4 × ECE-15 + EUDC-90). Its urban phase shares the ECE-15
profile with the NEDC used in training, so T2 and T5 test unseen thermal, SOC and grade conditions on
a partly seen speed trace (change D-7). T1, T3 and T4 use cycles absent from training.

**Experiment E2 (data budget, H1).** Nested Round-0 subsets of {20, 40, 80, 120} episodes,
stratified by behaviour policy, are crossed with k ∈ {0, 5} and seeds {0, 1, 2}. An extra arm trains
k = 5 at 120 episodes with an *equal total update budget* (16 667 real + 83 333 imagined updates)
to separate the effect of imagination from the effect of more updates.

## 3.7 Baselines

- **B0** friction only (u = 0).
- **B1** always maximum regen (u = 1), the industry rule.
- **B2** rule-based, rate-limited to ±0.2 per second.
- **B3** one-step optimiser of the same reward, with predicted deficit 0 (C3). B3 is the key rival:
  it shares the agent's objective but has no look-ahead.

## 3.8 Policy freeze

The final agent was chosen by a rule agreed before any agent ran on the test set: the configuration
with the highest mean development return over three seeds among {k = 0, k = 5 PRD protocol, k = 5
equal budget} at 120 episodes. The winner is k = 0 with CQL and advantage learning (85.6), frozen and
tagged as `m3-policy-frozen` (change D-8). All three seeds are evaluated, and results are reported as
mean ± spread.

## 3.9 Deployment (D11)

`export_weights.py` writes the weights and normalisation constants to `qnet_weights.mat`. A MATLAB
Function block normalises the state, evaluates two ReLU layers and the output layer, masks illegal
actions and takes the argmax: about 71 000 multiply-adds per decision. The Q-net parity test confirms
Simulink matches PyTorch to 1e-5.
