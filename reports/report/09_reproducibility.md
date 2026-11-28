# 10 Reproducibility

- **Code and tags.** `sprint-baseline-2026-11-28` (state before the final sprint), `m1-cycles` (test
  cycles + baseline test evaluation), `m3-policy-frozen` (policy frozen on development data, before
  any agent ran on T1–T5), `v1.0-final` (this report).
- **Runs.** Each `runs/<id>/run.json` records the git commit, SHA-256 of every config file, seeds, the
  episode-ID manifest (train/val), world-model gate values and k_effective. Each evaluation directory
  holds `eval.json` with the SHA-256 of the evaluated `qnet_weights.mat`, the git commit and the limit
  map hash.
- **Artefacts.** Data, trained models (ensembles, Q-networks, exported weights, all seeds) and the demo
  video are attached to the `v1.0-final` GitHub release with `SHA256SUMS.txt`.
- **Numbers.** All tables and figures are produced by `scripts/make_figures.py` from the logs. The
  presentation reads the same tables through `presentation/final/build_final.py`, and hypothesis
  verdicts are computed from them with the thresholds in Section 1.6.
- **Re-running.** `pytest` → `scripts/train_agent.py` / `scripts/run_ablation.py` →
  `python -m regen.export.export_weights` → `run_eval_list.m` / `run_test_eval.m` →
  `scripts/make_figures.py`.
