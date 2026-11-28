# RegenDyna: plain-language context note (for a separate clarification session)

Paste this into a new chat to continue Q&A about how the system works. Facts are as of 6 Oct 2026.
Project rules: `CLAUDE.md`. Status: `docs/STATUS.md`. Spec: `docs/RegenDyna_PRD.pdf`.

## The problem
An EV braking each second picks u ∈ {0, 0.1, …, 1.0}: the share of braking done by the motor as a
generator (regen, recovers energy). Friction pads always fill the rest, so the car's motion is
identical for every u; only energy and battery wear change. Reward per second = +energy recovered
− battery stress (high charge current, worse when cold/hot) − overheating above 45 °C − switching u
− braking shortfall. It's sequential: regen hard now → hotter battery → less regen later.

## Two kinds of neural network (the usual source of confusion)
| | Q-network ("the agent") | World model |
|---|---|---|
| Job | choose u | imitate the battery physics for practice |
| In | 11 state numbers | 13 numbers (battery state, this second's speed/brake request/grade, u…) |
| Out | 11 Q-values, one per u (pick the largest) | 7 physical values (ΔSOC, ΔT_b, ΔV1, Wh recovered, current, C-rate, shortfall) |
| Count | 1 MLP 11-256-256-11 | 5 MLPs 13-200-200-200 → 7 means + 7 log-variances |

Not softmax classification: there are no "correct action" labels, only rewards, so each output is
a value estimate ("total future reward if I pick this u"), not a probability.

## Learning from logs (real example, drive r0_p10_s0005, seconds 77-79)
Each Simulink drive is a table with one row per second. Two consecutive rows = one lesson
(state, action, reward, next state). Second 78: state = 11 numbers (speed, brake request, braking
flag, grade now/ahead, SOC 0.402, battery temp 41.6 °C, air temp, regen available, last u 0.9,
last current); action u = 0.7; reward 0.183; next state from second 79.
Q-learning update: the net said Q(s, 0.7) = 26.71. Target = 0.183 + 0.99 × max Q(next) =
0.183 + 0.99 × 26.32 = 26.24. Nudge the weights toward 26.24. Repeat on batches of 256 rows,
100k times (~140k rows from 108 drives). Variant used: Double DQN.

## CQL and the failure it fixed
Only the score of the action actually taken gets corrected, but targets use the MAX over all 11.
Rarely-seen actions' over-estimates leaked into targets and compounded: scores reached 1194
(true scale ~7). CQL adds "push all 11 scores down a little, push the logged action's score up",
so rarely-seen actions can't float up. Side effect: caution. It's the PRD's documented fallback.
It applies to real-data updates only (applying it to imagined data made each seed lock onto one
arbitrary u).

## World model, intervals, merging
Each net outputs a best guess (the value actually used) plus "how wrong I might be" (σ, trained
with Gaussian negative log-likelihood). The 5 nets are trained on different resamples of the data.
Merging = averaging, not union: combined guess = mean of the 5 guesses; combined uncertainty =
average own σ² + spread between the 5 guesses (law of total variance).
The ± is used only for 2 checks: (1) stop an imagined drive if the 5 nets disagree > 2× their usual
amount; (2) before practice is allowed, ~95% of real values must fall inside ±2σ (PRD band 90-98%),
plus accuracy gates (R² ≥ 0.95 etc.). If a gate fails, no practice that round (k = 0).
Open issue: raw σ is 2-4× too wide (the simulator is nearly noise-free); a per-output correction
factor is applied. A floor on σ was found and fixed; the remaining cause is unknown.

## Imagined practice (Dyna, k = 5)
Every 1000 updates: 512 imagined drives, each up to 20 imagined seconds. Start from a real logged
moment (usually just before braking). Each second: the agent picks u; one random net of the 5
predicts the battery response; the battery state is carried forward; speed and brake request come
from the real log; score with the same reward.py. Each imagined second becomes an extra lesson.
k = 5 → 5 imagined-lesson updates per real-lesson update.

## Results (Simulink, 20 unseen dev scenarios, 3 training seeds)
B1 always-max 89.3 | B3 best-this-second 88.8 | **Dyna k=5 75.0** | k=0 (no practice) 71.5 |
B2 industry-style rule 67.4 | B0 pads only −3.5. The agent beats B2, practice helps a bit and is
more consistent, but it loses to max regen. Round 1 (each agent drives 30 drives, retrain) did not
help (70.9 / 72.3 / 73.3).

## Current problem
In a typical braking state the 11 Q-values span ~25.0-27.2 and are jagged (u=0.5: 27.1,
u=0.6: 25.6, u=0.8: 27.2). The real one-second difference between u=1 and u=0.6 is ~0.1 reward,
on a total of ~26, which is below the net's fitting error. So the ranking is partly noise → timid,
inconsistent choices. Proposed fix (pending decision): advantage learning, a loss change that
widens the gap between the best action and the rest, with the network shape unchanged.

## Bugs found and fixed in sessions 8-9
Fake braking-shortfall numbers (divide by ~0 at pedal onset/release); Q explosion (→ CQL); CQL on
imagined data; broken B3 baseline (always picked u = 1); different inputs in Simulink vs training
(agreement 94% → 100%).
