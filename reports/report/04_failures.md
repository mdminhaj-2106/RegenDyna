# 4 What broke, and how each failure was found

Every fix below was triggered by a measurement and is recorded in `docs/PRD_CHANGELOG.md`.

| # | Failure | Symptom (measured) | Fix | Change |
|---|---|---|---|---|
| 1 | Fake deficits | deficit as a ratio of a near-zero request at pedal onset | count deficit only while T_req > 50 N·m | C2 |
| 2 | Q-value divergence | mean max-Q on the probe set reached 1 194 against a return scale of ≈ 7 | CQL α = 1 on real-data updates | C1 |
| 3 | CQL on imagined data | each seed locked onto one arbitrary u (dev returns 77.6 / 34.5 / 14.1) | CQL on D_real only | C1 |
| 4 | Broken B3 | the one-step baseline always chose u = 1, i.e. it was B1 | fixed its search; predicted deficit = 0 | C3 |
| 5 | Train/deploy input mismatch | Simulink state ≠ training state; 94 % action agreement | log T_req at the interval start and the true previous current (schema v2) → 100 % | schema v2 |
| 6 | Vanishing action gap | in braking states, Q-values of different u differed by ≈ 0.1 on a value of ≈ 26, below fitting noise | advantage learning α = 0.9; dev return 71.5 → 85.6 | C4 |

**Rejected:** C5, a relative definition of the rollout cut-off. Dev return fell to 76.5 and one seed
diverged, so it was reverted.

**Over-estimation (failure 2).** With offline data and a max over 11 actions, actions that are rare
in the logs receive random over-estimates. The max selects them, the target inherits them, and
bootstrapping compounds the error: the "deadly triad" of function approximation, bootstrapping and
off-policy data. CQL pushes down actions not supported by the data. Its side effect is caution: the
agent prefers actions it has seen, which contributes to the timid behaviour discussed in Section 7.

**Action gap (failure 6).** Before the fix, the Q-values in a typical braking state were jagged
(u = 0.5: 27.1, u = 0.6: 25.6, u = 0.8: 27.2), so the argmax was largely noise. Advantage learning
subtracts α·(max_a Q(s,a) − Q(s,a)) in the target. It spread the same state's values to 6.6–11.3,
with u = 1 clearly highest.

**Planning vs update count.** Under the PRD protocol, k = 5 performs 600 000 gradient updates per
round (100 000 real + 500 000 imagined), while k = 0 performs 100 000. On the development set k = 5
scored 81.9 against 85.6. A control run of k = 0 with 600 000 *real* updates scored 82.9, so about 2.7
of the 3.7-point gap comes from extra updates (over-training on fixed data under CQL and advantage
learning), and only about 1.0 from the imagined data itself, which is within the seed spread. The fair
test of planning is therefore at an equal total update budget, which Section 5 reports.
