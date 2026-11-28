# 8 Limitations

- **Simulation only, one vehicle.** The plant is our own model. The degradation metric D is a proxy
  (an Arrhenius-weighted current throughput, `eval/metrics.py`), not a cell-ageing experiment.
  Because D integrates the absolute current over the whole drive, the traction current, which is
  identical under every policy, dominates it, and D is structurally insensitive to the braking split.
  The energy-balance check V1 remains at 0.77 % against a 0.5 % target.
- **World-model calibration is a workaround.** The gates pass with a post-hoc σ scale. The
  per-output z-spread is 0.6–0.9, not 1.
- **Small test set.** Five held-out conditions, one episode each. Differences of a few return points
  per case are within the spread across training seeds.
- **Gate reliability at low data.** With 20 or 40 episodes the validation split holds only 2–4
  episodes, so gate outcomes are noisy. Planning was switched off for every 40-episode seed.
- **Specification changes.** CQL (C1), braking-only deficit (C2), B3's deficit model (C3), advantage
  learning (C4) and the sprint decisions D-1 to D-8 (including the MIDC overlap, D-7, and the freeze
  rule, D-8) are logged with their evidence in `docs/PRD_CHANGELOG.md`.
- **Minimum tier applied (PRD §16).** Refresh rounds after the freeze (Round 2) and the k = 1 arm were
  not run.

# 9 Future work

- Remove the cool-pack timidity: data-coverage-aware CQL weights, more exploration at low C-rate.
- Make planning usable at low data: larger validation splits, natively calibrated variances, an
  adaptive k that grows with model confidence.
- A policy-sensitive degradation metric (charge-only throughput, or an electrochemical ageing model).
- Route preview from navigation as the grade-ahead input. Longer look-ahead features.
- Continuous actions (SAC/TD3) compared against the 11-level DQN. Hybrid and one-pedal driving
  (scope deliberately excluded, risk R8).
