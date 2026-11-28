# PRD v1.0 changelog (PRD §1 change policy)

Each entry: what changed, why, evidence, status. "Pending" = applied in code on the user's call,
awaiting team sign-off.

## C1 (2026-10-05): CQL α = 1 enabled (PRD 11 divergence fallback, D10). Pending

- **Why:** Plain Double DQN diverged on Round 0. Mean max-Q on the 2k probe set reached 1194
  (k = 0) and 106 (k = 5) against a discounted return scale of 7.7. PRD 11 trigger: ±3×.
- **Evidence:** `runs/olddata_r0_k0_s0/run.json`, `runs/olddata_r0_k5_s0/run.json` (probe_history).
- **Change:** `scripts/train_agent.py --cql` (recorded as `"cql": true` in run.json).
- **Scope:** the penalty applies to real-data (D_real) updates only, not planning updates. With CQL
  on D_model as well, the 3 k=5 seeds each collapsed onto a different arbitrary action (u = 1,
  0.3, 0; dev return 77.6 / 34.5 / 14.1). D_model is the agent's own rollouts, so the penalty
  keeps boosting the current greedy action. Archived as `runs/cqlall_*`.

## C2 (2026-10-05): torque deficit counted only while braking (PRD 7.7). Pending

- **Why:** δ = max(0, T_req − T_rg − T_fr)/T_req is undefined as T_req → 0. The logger's
  `max(T_req, 1)` guard turned onset/release samples with a few N·m of request into 50–220 %
  "deficits" (Round 0 max 2.39), which dominated the deficit reward term and the H4 metric.
- **Change:** `simulink/run_episode.m` counts δ only on 10 ms samples with T_req > 50 N·m (the
  PRD's braking threshold). Round 0 regenerated with the same seeds: physics identical (ΣE_rec
  unchanged), max δ 2.39 → 0.17. Old data kept in `data/raw/0_old_deficit/`.

## C3 (2026-10-05): B3 predicts deficit = 0 (PRD 13). Pending

- **Why:** B3 must optimise "the same objective as the agent". The agent's deficit is the
  measured one, which the closed-loop friction fill (eq. 8) keeps near zero. The earlier B3 code
  modelled δ = (1 − u)², i.e. no friction at all, which forces u = 1 and makes B3 a copy of B1.
- **Change:** B3 is now compiled into `policy_1hz` (`build_model.m`), with reward weights read
  from `config/reward.yaml` at build time; `policy_block.m` case 3 kept in sync.

## C4 (2026-10-06): advantage learning, α = 0.9 (PRD 11 loss). Pending, experimental

- **Why:** in braking states the 11 Q-values span ~25-27 and are jagged, while one second of u=1
  vs u=0.6 is worth ~0.1 reward. The action gap is below the net's fitting error, so the greedy
  ranking is partly noise (STATUS 2026-10-06). Round 1 did not fix it.
- **Change:** `scripts/train_agent.py --al-alpha 0.9`: target y -= α·(max_a Q̄(s,a) − Q̄(s,a)) over
  legal actions (Bellemare et al. 2016). Network shape unchanged, so D11 export/parity still holds.
  Toy check (`tests/test_dyna_dqn.py`): true gap 0.1 → learned gap 0.80 vs 0.10 without.
- **Status:** beats the plain loss in Simulink on all 3 seeds for both arms (k=5: 75.0 → 81.9,
  k=0: 71.5 → 85.6). Recommended for adoption, pending team sign-off.

## C5 (2026-10-06): "normalised std" for the rollout cut-off defined as relative (PRD 10.4). REJECTED

- **Why:** PRD 10.4 truncates imagined rollouts when the ensemble's *normalised* std of ΔT_b or
  ΔSOC exceeds 2× its validation median; "normalised" is not defined. The code used raw std, which
  grows with the size of the predicted change, so bold regen looked "unsure": at braking, raw std
  cut 59% of u=1 steps vs 22-26% at u=0-0.3. D_model was skewed toward what follows timid
  choices, and the k=5 + AL agent started braking events timidly (mean onset u 0.76 vs 0.90 for k=0).
- **Ruled out first:** WM energy error past the regen cap (0.001 reward/step); noise bias in
  sampled imagined rewards (~0.002, u-independent); WM reward at braking onsets (matches real).
- **Change:** `Ensemble.normalised_disagreement`: std / (|mean| + 0.3·output std), used for both
  the median and the cut-off. Floor 0.3 picked as the most action-neutral (cut rate at braking
  63 / 43 / 45 / 51% for u = 0 / 0.3 / 0.6 / 1).
- **Result:** worse. k=5 + AL with the relative cut-off: 73.9 / 86.3 / 69.3 (mean 76.5) vs 81.9 with
  raw std; seed 0's Q diverged downward (mean max-Q −372); braking onsets got more timid (mean
  onset u 0.61). Reverted to raw std. The cut-off skew is real but is not the main reason planning hurts.

---

## Sprint decisions (2026-11-28, coordinated in GitHub Issue #1)

### D-1 (2026-11-28): C1–C4 approved as implemented. Approved
- C1 (CQL α=1 on `D_real` only), C2 (braking-only deficit `T_req > 50 N·m`), C3 (B3 compiled with
  predicted deficit 0), and C4 (advantage learning α=0.9) are approved for the final sprint.

### D-2 (2026-11-28): H1 reported under both protocols. Approved
- Report both (a) PRD as written (100k real updates + k planning) and (b) equal total gradient
  budget (`k=5` with `100k / 6 = 16,666` real updates + `83,330` imagined updates = 100k total) to
  isolate the 6× over-training confound. H1 verdict is evaluated on held-out T1–T5 (`e2_test_metrics.csv`)
  with dev returns (`e2_metrics.csv`) as supporting evidence.

### D-3 (2026-11-28): Calibration gate post-hoc width recalibration. Approved
- Keep `fit_sigma_scale` (fit on the training split so validation stays honest) and report it
  explicitly as a post-hoc recalibration alongside per-output z-spreads.

### D-4 (2026-11-28): H4 reported as measured miss. Approved
- Report H4 (`deficit > 5%` in `< 0.5%` of braking steps) honestly as a measured miss, citing B0
  friction-only (13.4% on dev, 10.6% on test) as the physical floor caused by the 0.15 s friction-lag
  actuator transient.

### D-5 (2026-11-28): Drop JC08 from training sampler. Approved
- `jc08_raw.pdf` was a test-procedure regulation rather than a speed trace; training uses the 4
  sourced cycles (`WLTP_Class3`, `UDDS`, `HWFET`, `NEDC`).

### D-6 (2026-11-28): Scope adjustments for final sprint. Approved
- Round 2 is stretch only (PRD §16 minimum tier item 1); E2 covers full budgets `{20, 40, 80, 120}`
  × `k ∈ {0, 5}` × seeds `{0, 1, 2}` plus the 3 equal-budget `k=5 @ 120` arms (`k=1` dropped per §16).

### D-7 (2026-11-28): Exact AIS-137 MIDC kept for T2 and T5. Approved
- `cycles/midc.mat` implements ARAI AIS-137 / UNECE Reg 83 low-power MIDC (4 × ECE-15 urban + 400 s
  EUDC-90 capped at 90 km/h). Its 0–780 s urban prefix shares the ECE-15 speed profile with training
  `nedc.mat`; T2 (38 °C, SOC 0.70) and T5 (8 °C, SOC 0.50 rolling) evaluate unseen thermal/SOC/grade
  regimes on a partly seen speed trace, while T1, T3 (`ghat_descent`), and T4 are strictly unseen traces.

### D-8 (2026-11-28): Policy freeze rule and locked choice (`m3-policy-frozen`). Locked
- **Rule (dev-only, prior to any agent T1–T5 run):** pick the config with the highest mean dev
  return over 3 seeds among `{k=0 @ 120, k=5 @ 120 PRD, k=5 @ 120 equal-budget}`; export median seed
  as the single headline policy and evaluate all 3 seeds on T1–T5 for mean ± std.
- **Dev results (20 dev scenarios 5001–5020, CQL + AL 0.9):**
  - `k=0 @ 120` (`r0_k0_cql_al0.9_s{0,1,2}`): 84.97 / 88.10 / 83.85 → **85.64 ± 2.20** (**WINNER**; median = **seed 0**)
  - `k=5 eq @ 120` (`e2_b120_k5_eq_s{0,1,2}`): 85.82 / 85.24 / 84.19 → **85.08 ± 0.83** (secondary arm)
  - `k=5 PRD @ 120` (`r0_k5_cql_al0.9_s{0,1,2}`): 80.13 / 81.89 / 83.78 → **81.93 ± 1.82** (secondary arm)
- **Frozen weights SHA-256 (committed before T1–T5 evaluation):**
  - `r0_k0_cql_al0.9_s0/qnet_weights.mat` (headline median): `4dd418335ac12449cac4480d1d7db62686bf55b98751e63bd78ce6b647daa231`
  - `r0_k0_cql_al0.9_s1/qnet_weights.mat`: `902af12460f63a1694806ed5adaa4ef63b3eff05cea86b6887fafd46d9224df9`
  - `r0_k0_cql_al0.9_s2/qnet_weights.mat`: `3ffe5c6174c41b8eb8de504b535782d952a0538fd382bd4db2196b3774d83246`
