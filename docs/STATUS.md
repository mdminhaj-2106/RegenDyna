# Status log

Newest entry on top. Every work session (human or Claude) appends one entry: done / next / blockers.

## 2026-09-29: scaffold created (W1, day 1)

**Done**

- Repo layout per PRD §15.2. All five configs are filled with the PRD v1.0 values.
- Python: `limits.py` (eq. 6), `reward.py` (eq. 10–11), `models/qnet.py` (MLP + action masking),
  the `dataset.py` loader with schema validation, and `eval/metrics.degradation_proxy` are
  implemented. The remaining modules are stubs with their spec in the docstrings.
- Tests: `test_reward.py` (5) and `test_limits.py` (6) pass. The parity and DreamEnv tests are
  skipped until their pieces exist.
- MATLAB: `init_params.m`, `regen_limit.m`, `export_limits_grid.m` and the `policy_block.m`
  skeleton (B0, B1 and the Q-policy forward pass) are written but **untested in MATLAB**. The
  other `.m` files are stubs.

**Next (W1 checklist)**

- [ ] Put `RegenDyna_PRD.pdf` in `docs/`.
- [ ] Fill in the role names (R1 Sim, R2 Data/infra, R3 RL, R4 Integration/report).
- [ ] **Licence check:** Powertrain Blockset + Drive Cycle Data add-on, MinGW-w64 (Rapid
      Accelerator), and optionally Parallel Computing Toolbox. Record the result here (risks R1, R2).
- [ ] R1: run `export_limits_grid` in MATLAB, then `pytest tests/test_limits_parity.py`, so the
      first parity check passes.
- [ ] R1: `make_motor_map.m`, then start `ev_regen.slx`.
- [ ] R2: `normalize.py` and `dataset.build_transitions` against a synthetic fake Parquet log (so
      Python work isn't blocked by Simulink).
- [ ] R3: `models/ensemble.py` and `DreamEnv` against the same synthetic logs.
- [ ] Team: resolve the open questions in CLAUDE.md.

**Blockers:** none yet.
