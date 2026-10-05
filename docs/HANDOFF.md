# HANDOFF: read this first in a new session

Snapshot as of 2026-10-05. Read `CLAUDE.md` (project rules), then this file, then the newest entry
in `docs/STATUS.md`. The PRD (`docs/RegenDyna_PRD.pdf`, v1.0 LOCKED) wins over everything else.
Changing a locked decision needs a PRD §1 changelog entry; do not change the gates or the locked
config to make a check pass.

## What the project is

ME3106 mini-project, IIT Patna, 8 weeks (29 Sep to 17 Nov 2026). A regen-braking policy picks the
regen share u in {0, 0.1, ..., 1.0} once per second while braking. Simulink simulates the car and
writes logs. Python learns from the logs with Deep Dyna-Q (Double DQN plus a 5-member world model).
The two sides share files only: no live bridge.

## Current state

- Last commit: `932dcab`. Working tree is clean except untracked raw downloads and `smoketest.mat`
  (both deliberately untracked). `AGENTS.md` was deleted at the user's request.
- Tests: `source .venv/bin/activate && python -m pytest -q` gives 28 passed, 1 skipped (the skip is
  the qnet parity test, which needs `export_weights.py`, still a stub).
- Round-0 data: 120 episodes in `data/raw/0/` (gitignored), plus `manifest.json`. Policy mix 40 / 30 /
  20 / 30 for policies 10 / 11 / 12 / 13. Four cycles only: WLTP_Class3, UDDS, HWFET, NEDC. JC08 is
  missing. Generated in Normal mode, which matches Rapid exactly.
- Nothing is running. Background MATLAB processes are finished.

## Simulink / MATLAB (`simulink/`)

- Build the model with `addpath('simulink'); build_model` (writes `ev_regen.slx`, gitignored).
  Run MATLAB from the terminal with `/Applications/MATLAB_R2026b.app/bin/matlab -batch "..."`.
- Working: `make_motor_map`, `export_limits_grid` (parity test passes), `scenario_sampler`,
  `run_episode` (Rapid by default in `run_batch`), `run_batch`, `verify_model`.
- `verify_model`: V7 determinism passes. V1 energy balance reads 0.77% against a 0.5% limit and is
  unresolved. Coulomb counting matches to 0.01%, so it's probably 1 Hz logging resolution, not
  confirmed. V2 to V6 are TODO (see comments in the file).
- Hard-won lessons (keep these):
  - Set a MATLAB Function block's sample time with `set_param(path, 'SystemSampleTime', ...)`. The
    `Stateflow.EMChart.SampleTime` property silently does nothing.
  - No `persistent` declared inside a switch-case branch.
  - Don't call `policy_block.m` as an external function from the compiled block. Its cases are
    inlined into `policy_1hz` (keep both in sync). B3 (policy 3) needs file I/O and is not in the
    compiled model.
  - Wheel-side vs motor-side torque: `T_req`, `T_rg_max` and the logged `T_rg_act` are wheel-side.
    Convert to motor-side before combining with the traction command.
  - Multi-line `matlab -batch "..."` strings break in this shell. Put the code in a `.m` file and
    call it by name.
- License: only one Simulink session at a time. Parallel MATLAB processes fail with license -5.3 / 5006.
- Drive cycles are `cycles/<name>.mat` (`t_s`, `v_ms`). Source of truth:
  `cycles/convert_raw_cycles.py`. JC08 and MIDC are missing; the downloaded PDFs were wrong documents.

## Python (`python/regen/`, `scripts/`)

- Done and tested: `limits`, `reward`, `normalize`, `dataset`, `models/qnet`, `models/ensemble`,
  `envs/dream_env`, `agents/dyna_dqn`, `training` (one full round, writes `run.json` per PRD 15.5).
- CLIs: `scripts/train_wm.py --rounds 0 --seed 0 --out runs/<id>` (world model and gates only);
  `scripts/train_agent.py --rounds 0 --k 5 --seed 0 [--n-updates N --init-q ... --norm-stats ...]`.
  Round 1 and 2 should pass `--norm-stats` from Round 0 (norm stats are frozen after Round 0).
- Stubs still open: `eval/metrics.py`, `export/export_weights.py`, `scripts/make_figures.py`,
  `scripts/run_ablation.py`.

## World model status (the open problem)

- Quality gates pass only with a width recalibration. `fit_sigma_scale` in `training.py` fits a
  per-output scale on the training split (so validation stays honest) and stores it in
  `ensemble.pt`.
- Root cause found and partly fixed: the log-variance lower bound (`min_logvar`) was a floor at -10
  that predictions sat on. `config/train.yaml: min_logvar_init` is now -20, which removed the pinning
  and improved validation NLL (about -31 to -33).
- Not explained: after the floor fix, typical rows are still about 2-4x too wide. Median z^2 is
  0.05-0.09 against 0.46 for a calibrated Gaussian. The bound regulariser is ruled out (removing it
  changed the scale only slightly). Untested: whether early stopping (patience 10) stops before
  the variance head converges, and whether heavy-tailed errors (a few large misses dominate the RMS)
  drive the mismatch.
- Calibration coverage is 97.7% with the recalibration, inside the 90-98% band, but the per-output
  z-spread is still about 0.6-0.9 rather than 1. Don't present the gate pass as true calibration.

## Decisions and conventions

- Batches run in Rapid (`run_batch.m` default). Rapid works since Xcode.app (27.0) was installed.
- Anything generated (`data/`, `runs/`, `*.slx`, `*.mat` outside `cycles/`) is gitignored. Reproduce
  it with the scripts, don't commit it.
- Ponytail rules apply: no speculative abstraction, write a runnable check for non-trivial logic.
  The `ponytail:` comments in the code are the deliberate shortcuts. Each one names its upgrade path.
- The user wants direct answers and no invented claims. Report what was verified and what wasn't.
  Say so when a number is a workaround.
- Ask before any destructive action or any locked-spec change.

## Next steps, in order

1. Check whether validation NLL is still falling at the epoch early stopping fires, for the
   `min_logvar_init=-20` config.
2. Compare median-based and RMS-based calibration on the heavy-tailed outputs (deficit, E_rec,
   c_chg). Decide whether the width recalibration should stay.
3. Team decision on the calibration gate (widen the band by PRD changelog, or keep the current
   workaround and document it).
4. Round-1 data (30 episodes, policy 20 with eps 0.1 on braking steps) needs `export_weights.py`
   and a working learned policy. The policy-20 path in `policy_1hz` is untested in the real model.
5. Open data: source JC08 and MIDC, then remove the cycle filter in `scenario_sampler.m`.
6. V1 energy residual (0.77%): re-check on a real cycle.

## Where to look

- `docs/STATUS.md`: per-session log, newest first.
- `simulink/README_simulink.md`: the first-run order for MATLAB.
- `cycles/README.md`: what cycle data exists and what's missing.
- `config/*.yaml|json`: locked parameters (never hard-code these numbers).
