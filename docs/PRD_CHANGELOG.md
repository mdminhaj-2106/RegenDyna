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
