# HANDOFF: read this first in a new session

Snapshot as of 2026-10-06 evening (end of session 9, FROZEN for 10 Oct). Read `CLAUDE.md` (project rules), then this file, then the newest entry
in `docs/STATUS.md`. The PRD (`docs/RegenDyna_PRD.pdf`, v1.0 LOCKED) wins over everything else.
Changing a locked decision needs a PRD §1 changelog entry; do not change the gates or the locked
config to make a check pass.

## What the project is

ME3106 mini-project, IIT Patna, 8 weeks (29 Sep to 17 Nov 2026). A regen-braking policy picks the
regen share u in {0, 0.1, ..., 1.0} once per second while braking. Simulink simulates the car and
writes logs. Python learns from the logs with Deep Dyna-Q (Double DQN plus a 5-member world model).
The two sides share files only: no live bridge.

## Current state

- Uncommitted work from session 8 (export, eval, metrics, figures, CQL, deficit fix, B3). Run
  `git status`. Generated data/runs/reports are gitignored or untracked on purpose.
- Tests: `source .venv/bin/activate && python -m pytest -q` gives 29 passed (qnet parity now runs
  against MATLAB).
- Data: `data/raw/0/` = Round 0 regenerated with the deficit fix (old one in `0_old_deficit/`);
  `data/raw/1/` = Round 1 (30 eps). Dev eval logs in `data/eval/<name>/`.
- Log schema is v2 (`T_req_obs`). FROZEN agent: `runs/r0_k0_cql_al0.9_s{0,1,2}` (k=0, CQL, advantage
  learning 0.9; dev return 85.6). `runs/r0_k5_cql_al0.9_s*` = 81.9 (planning hurts, open). Baselines
  B1 89.3, B3 88.8, B2 67.4. Details: newest `docs/STATUS.md` entry. Plain-language explainer:
  `docs/CLARIFICATION_NOTE.md`.
- Pending spec changes (user-approved, need team sign-off): `docs/PRD_CHANGELOG.md` C1-C3.

## Eval loop (how the numbers are made)

1. `python scripts/train_agent.py --rounds 0 --k 5 --seed S --cql`
2. `cd python && python -m regen.export.export_weights ../runs/<id>` (writes qnet_weights.mat)
3. `matlab -batch "addpath('simulink'); run_eval('runs/<id>/qnet_weights.mat', 'dev_<id>', 5001:5020, 20)"`
4. `python scripts/make_figures.py --agent "label=data/eval/dev_a,data/eval/dev_b" --runs runs/<id> ...`
   Baselines (0-3) are already in `data/eval/dev_baselines/`.
Round 1+: `run_batch(1, 30, struct('p20', 30), 121, 'runs/<id>/qnet_weights.mat')`, then train with
`--rounds 0 1 --init-q runs/<id>/qnet.pt --norm-stats runs/<id>/norm_stats.json`.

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
- Done in session 8: `eval/metrics.py`, `export/export_weights.py`, `scripts/make_figures.py` (dev set). Still a stub:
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

1. Planning vs update count (STATUS session 9): ~2.7 of k=5's 3.7-point deficit is the 6x update
   count, not imagination. Next: H1 at an equal total update budget (k=5 with ~17k real updates).
3. Team: sign off C1-C3, decide H4 (friction lag makes < 0.5% look unreachable), calibration gate.
4. Source MIDC + ghat cycles for T1-T5; run the frozen policy once on the test set.
5. Older items: world-model width calibration (session 7), V1 energy residual 0.77%.

## Where to look

- Presentation plan (deck story, assets, prototype, 6-person split, timeline, mechanics crash
  course, viva bank): https://claude.ai/artifact/PucyLhLwq87ZvEGgTt21dN (private to the owner).

- `docs/STATUS.md`: per-session log, newest first.
- `simulink/README_simulink.md`: the first-run order for MATLAB.
- `cycles/README.md`: what cycle data exists and what's missing.
- `config/*.yaml|json`: locked parameters (never hard-code these numbers).
