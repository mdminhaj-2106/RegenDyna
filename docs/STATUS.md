# Status log

Newest entry on top. Every work session (human or Claude) appends one entry: done / next / blockers.

Start a new session with **docs/HANDOFF.md** (current state, lessons, next steps).

## 2026-10-04: log-variance investigation (session 7)

**Found and fixed**
- The learned lower bound on log-variance (`min_logvar`, started at -10) was a hard floor. For
  15-66% of validation rows the predicted log-variance sat on it, while the true log-error was
  -10.4 to -12.5. Lowering the start to -20 (`config/train.yaml: min_logvar_init`) removed the
  pinning and improved validation NLL from about -31 to -33.

**Ruled out**
- The bound regulariser (0.01 x (max - min)): removing it changes the fitted width scale only
  from 0.11-0.29 to a similar range.

**Not yet explained**
- After the floor fix, the uncalibrated predictive spread is still about 2-4x too wide for typical
  rows (median z^2 0.05-0.09 vs 0.46 for a calibrated Gaussian; z-std about 0.45). Not overfitting:
  in-sample and validation spreads agree. Untested: whether the variance head is under-trained
  (early stopping on NLL, patience 10) or the errors are heavy-tailed (a few large misses dominate
  the RMS).
- The width recalibration (`fit_sigma_scale`) is still in place as a workaround and passes the gates.

**Next**
- [ ] Check whether validation NLL is still falling at the epoch where early stopping fires.
- [ ] Compare median-based and RMS-based calibration on the heavy-tailed outputs.

## 2026-10-03: training scripts written and smoke-tested on real Round-0 (session 6)

**Done**

- `python/regen/training.py` holds one round (PRD 10, 11, 15.5): split by episode, Q-net state
  stats frozen from Round 0, world model trained from scratch, PRD 10.3 gates, Dyna-DQN with k forced
  to 0 if any gate fails, and `run.json` with git commit, config SHA-256s, seeds and episode manifest.
- `scripts/train_wm.py` (world model only, prints gates) and `scripts/train_agent.py` (full round,
  `--rounds`, `--k`, `--seed`, `--n-updates`, `--init-q`, `--norm-stats` for Rounds 1-2).
- Tests: `tests/test_training.py` (artefacts, run.json fields, frozen norm stats). Suite: 28 passed,
  1 skipped.
- Real Round-0 (108 train / 12 val episodes): world model trains in about 3 min on CPU. 2,000 Dyna
  updates with k=5 run and Q stays inside the divergence band (max-Q 6.1 vs return scale 7.7).

**Finding: calibration gate blocks planning on real data**

- 2-sigma coverage is 99.7%, above the PRD ceiling of 98%, so planning is off (k=0) in the default run.
- Per output: dSOC coverage 100%, dT_b 99.95%, dV1 99.9%, E_rec 99.8%, I_mean 99.99%, c_chg 99.8%,
  deficit 98.6%. Predicted sigmas are 10-100x larger than the actual errors on most outputs. The
  simulator is near-deterministic, so the 90-98% band (which assumes noise) isn't a fit for it.
- Not changed. Loosening the gate is a locked-spec change under PRD section 1, so it's the team's call.
  Options: a changelog entry widening the band, or a different calibration check for deterministic
  outputs.

**Next**

- [ ] Team decision on the calibration gate (see above). Planning is blocked until it's settled.
- [ ] Full 100k-update Round-0 runs for k in {0, 1, 5} and seeds {0, 1, 2}, once the gate is decided.
- [ ] Calibrate `DreamEnv`'s disagreement median from real data; the run now writes it into `run.json`.
- [ ] Still stubs: `export_weights.py` (qnet parity), `eval/metrics.py`, `make_figures.py`,
      `run_ablation.py`.

## 2026-10-03: committed, Round-0 dataset generation (session 5)

**Done**

- Committed all work in four logical commits (RL code, Simulink pipeline, drive cycles, PRD + docs).
  Generated artifacts and unknown files are deliberately untracked: `data/raw/`, `simulink/ev_regen.slx`
  (regenerate with `build_model()`), `cycles/smoketest.mat`, the wrong JC08/MIDC PDFs, and `AGENTS.md`
  (provenance unknown -- confirm before tracking).
- Xcode: Command Line Tools were already installed. MATLAB detects them as "Xcode with Clang" 21.0.0.
  Rapid Accelerator still fails because macOS needs the full **Xcode.app** (`xcodebuild` refuses to run
  under CLT-only). Installing Xcode.app from the App Store needs the user's Apple ID, so it's a manual step.
- Round-0 generation runs in **Normal mode** (`run_batch.m`), one MATLAB process, 120 episodes
  (p10:40, p11:30, p12:20, p13:30, seeds 1-120) into `data/raw/0/`. Parallel MATLAB workers fail with
  Simulink license checkout errors (-5.3 / 5006), so the campus license is effectively one session.
- `scenario_sampler.m` draws only from cycles whose `.mat` exists. JC08 has no data, so Round-0 covers
  4 of the 5 PRD training cycles. This is a documented deviation from PRD 9.1.

**Next**

- [ ] Let Round-0 finish; check per-policy counts and error count in `runs/round0_logs/round0.log`.
- [ ] Validate the finished set with the Python loader (`load_round`, `build_transitions`) and write
      a manifest (episode IDs, cycles, seeds, git hash) per PRD 15.5.
- [ ] Install full Xcode.app, then switch `run_batch.m` to `rapid` for Round 1/2 speed.
- [ ] Source JC08 and MIDC; then remove the cycle filter in `scenario_sampler.m`.

**Blockers:** one Simulink license seat (serial runs only); Rapid Accelerator needs full Xcode.app.

## 2026-09-29: Simulink actually working (W1, day 1, session 4)

MATLAB + Simulink are now fully installed and confirmed working (`matlab -batch` runs from the
terminal). Everything below was verified by actually running it, not guessed.

**Done**

- Real drive-cycle data sourced and converted: `cycles/{udds,hwfet,us06,nedc,wltp_class3}.mat`
  (via `cycles/convert_raw_cycles.py` + `simulink/convert_cycle_csvs.m`), duration/top-speed
  sanity-checked against each standard's published numbers -- all matched closely. **jc08 and
  midc are still missing**: the downloaded PDFs were the wrong documents entirely (a Japanese
  emissions test-procedure regulation and India's vehicle registration law, respectively, not
  drive-cycle data) -- see `cycles/README.md`.
- `simulink/build_model.m` now actually builds a compiling, runnable `ev_regen.slx`. This took
  real debugging, not guessing -- see the ponytail comments left in `build_model.m` and
  `policy_block.m` at each fix site:
  - `SystemSampleTime` (set via `set_param`), not the `Stateflow.EMChart.SampleTime` property
    (which accepts the assignment silently but never applies it), is how MATLAB Function block
    sample times are actually set.
  - `persistent` declared inside a `switch`-`case` branch (not unconditionally at the function
    top) breaks Simulink's type/size inference for the whole function.
  - Calling `policy_block.m` as an external function from a MATLAB Function block breaks type
    inference once its inputs are genuine runtime variables (confirmed by isolating it) -- cases
    0/1/2/10-13/20 are now INLINED directly into `policy_1hz`'s script (a deliberate, documented
    duplicate of `policy_block.m`; keep both in sync). B3 (needs file I/O) is NOT included in the
    compiled model -- `policy_id==3` errors there; B3 baseline evaluation needs a separate
    mechanism, not yet built.
  - `physics_1` <-> `policy_1hz`'s `u_held` feedback was a same-instant algebraic loop; fixed with
    a `Memory` block (one 10 ms step of delay on an already-1-second-held signal -- free).
  - `physics_1` needed an explicit discrete `SystemSampleTime` (`0.01`) -- a MATLAB Function block
    with `persistent` state can't inherit the continuous rate it gets by default from being wired
    to the Integrators.
- **Ran a real end-to-end episode** (`simulink/smoke_run_episode.m`, Normal sim mode, the
  synthetic cycle): compiles, runs, zero NaNs, writes a valid 22-column Parquet + JSON sidecar.
  **But the physics numbers are wrong**: SOC 0.395->0.563 and `E_rec` totaling 8500 Wh over a
  312 s synthetic cycle is far too much energy recovery -- a real bug, not yet found. Next
  session should chase this before trusting any real data collection.
- Rapid Accelerator mode needs a C compiler; none is installed on this Mac (Xcode Command Line
  Tools, most likely). Round-0 batch collection needs this -- Normal mode works today but is
  much slower and is what `smoke_run_episode.m` used to get a real result without it.
- Real MATLAB<->Python parity confirmed for real (not assumed): `export_limits_grid` ran for
  real, `test_limits_parity` passes. Full suite: 26 passed, 1 skipped (qnet parity, needs
  `export_weights.py`, still a stub).

**Update, same session:** found and fixed the energy bug. It was a unit/frame mismatch --
`T_req`/`T_rg_max` (used to build the regen torque command) are WHEEL-side torques, but the
traction command was already MOTOR-shaft-side; `physics_1` combined them without converting,
so `P_mech = T_motor_act * w_m` multiplied a wheel-side torque by the motor's (faster) shaft
speed, inflating recovered energy by roughly the gear ratio. Fixed by converting regen torque to
motor-side before combining, and back to wheel-side afterward (for the friction safety layer and
vehicle-body force, which are wheel-side). Result on the synthetic smoke cycle: SOC 0.395->0.405
(was ->0.563), E_rec 1095 Wh total (was 8500 Wh), peak instantaneous regen power ~50 kW (sane for
this motor/battery) instead of ~400+ kW (nonsense). `verify_model()` now actually runs (Normal
sim mode, forced via `sim_mode:'normal'` -- Rapid Accelerator needs a C compiler not installed on
this Mac): **V7 (determinism) PASSES. V1 (energy balance) reads 0.77%, just over the PRD's 0.5%
threshold** -- coulomb-counting (a more fundamental, assumption-free check: does
`sum(I_mean)/3600` match `-dSOC*Q_nom`?) matches to 0.01%, so this residual is plausibly 1 Hz
logging resolution rather than a remaining bug, but isn't confirmed either way. See the ponytail
comment in `verify_model.m` at the V1 check.

**Next**

- [ ] Re-check V1 on a REAL drive cycle (not the synthetic smoke-test one, which has unusually
      aggressive braking) once one's available, to see if the 0.77% residual holds or shrinks.
- [ ] Install a C compiler (Xcode Command Line Tools) so Rapid Accelerator batch runs work --
      needed for real Round-0 volume; Normal mode works today but is much slower.
- [ ] Re-source jc08 and midc drive-cycle data from an actually-correct source (see
      cycles/README.md for what was wrong with what was downloaded).
- [ ] V2-V6 (still TODO, each for its own reason -- see comments in `verify_model.m`).
- [ ] B3's Simulink-runnable mechanism (currently only the standalone `policy_block.m` supports
      it; the compiled model's `policy_1hz` errors on `policy_id==3`).

**Blockers:** none currently -- the model is in a state where real data collection is plausible
once real drive-cycle data exists, though V1's 0.77% residual is worth a second look first.

## 2026-09-29: world model + DreamEnv + Dyna-DQN (W1, day 1, session 3)

**Done**

- `models/ensemble.py`: `GaussianMLP` (3x200 SiLU, PETS-style soft-bounded logvar), `Ensemble`
  (bootstrap-per-member `fit`, `predict`, `sample_step`, `disagreement`), `build_wm_transitions`
  (raw 13-in/7-out pairs from episode logs), `evaluate_gates` (one-step R2, 20-step open-loop
  SOC/T_b MAE, 2-sigma calibration coverage) -- all of PRD 10.
- `envs/dream_env.py`: `DreamEnv(gymnasium.Env)`, PRD 10.4 -- pre-braking-biased starts, exogenous
  replay from a real episode, random-member sampling, reward via `reward.py`, truncation on
  ensemble disagreement or horizon. `disagreement_median` (the kappa cutoff's reference scale) is
  a constructor arg the caller must calibrate from real validation data before Round 1+; it
  defaults to a no-op value, flagged in the docstring.
- `agents/dyna_dqn.py`: `ReplayBuffer` (FIFO, numpy-backed), `DynaDQN` (Double DQN update, masked
  eps-greedy `act`, `refresh_model_buffer` from DreamEnv, `train_round` implementing Algorithm 1,
  `check_divergence` probe -- CQL is a flag the human flips on and logs, not an auto-switch).
- Tests (all passing, all synthetic-data, no MATLAB needed): `test_ensemble.py`,
  `test_dream_env.py` (gymnasium `check_env`, action-mask correctness, a loose logged-action-replay
  sanity check), `test_dyna_dqn.py`. Full suite: **25 passed, 2 skipped** (the 2 skips are
  MATLAB-side parity tests, unrelated). This is the SAME synthetic-fixture pattern as the earlier
  dataset/normalize work -- `tests/conftest.py: fake_round0`.
- Also confirmed MATLAB core now runs from the terminal (`matlab -batch` works), but **Simulink
  itself is still not installed** (`new_system` undefined) -- install is in progress on the user's
  end; the last session's `simulink/*.m` files remain untested against real Simulink.

**Next**

- [ ] Once Simulink is confirmed working: `make_motor_map` -> `build_model` -> smoke-test episode
      -> `verify_model`, per `simulink/README_simulink.md`.
- [ ] `scripts/train_wm.py` / `scripts/train_agent.py` (currently stubs) to actually wire
      `load_round` -> `evaluate_gates` -> `DynaDQN.train_round` into the 3-round schedule (PRD
      11.2), once real Simulink data exists -- premature before there's real data to point it at.
- [ ] `export/export_weights.py` (still a stub) needed before `tests/test_qnet_parity.py` can run.
- [ ] Calibrate `DreamEnv`'s `disagreement_median` from real validation-episode ensemble std
      (currently a caller-supplied no-op default, see `dream_env.py` docstring).

**Blockers:** same as last session -- no working Simulink yet, no real drive-cycle data yet.

## 2026-09-29: dataset pipeline (Python) + Simulink model authored (W1, day 1, session 2)

**Done**

- Python (tested, all pass): `normalize.py` (fit/save/load norm_stats, `make_state`) and
  `dataset.build_transitions`/`split_by_episode`/`nested_budgets` implemented against a new
  synthetic-episode pytest fixture (`tests/conftest.py: fake_round0`, no MATLAB needed) --
  `tests/test_dataset_transitions.py`, 15 passed / 3 skipped overall.
- MATLAB (owner R1), all **written but UNTESTED** -- no working MATLAB in the authoring
  environment (checked: the installed `MATLAB_R2026b.app` has no `matlab` binary or toolbox
  payload yet). See `simulink/README_simulink.md` for the exact first-run order and what to report
  back if a step errors:
  - `make_motor_map.m`, `read_yaml_flat.m` (a small hand-rolled YAML reader for
    `config/scenarios.yaml` -- MATLAB ships no YAML support), `scenario_sampler.m`.
  - `policy_block.m` completed: B2, B3 (myopic one-step optimiser), behaviour policies 10-13, and
    eps-random for policy 20 during refresh rounds.
  - `build_model.m`: constructs `ev_regen.slx` programmatically (plain core Simulink, no
    Powertrain Blockset -- **licence not confirmed**, so this follows the PRD's own R1 fallback).
    Two MATLAB Function blocks hold nearly all the physics (eq. 1-8) so it's reviewable code, not
    a web of primitive blocks.
  - `run_episode.m`, `run_batch.m`: drive the model, aggregate the 10 ms log to 1 Hz in
    post-processing, write Parquet + JSON sidecar.
  - `verify_model.m`: V1 (energy balance) and V7 (determinism) automated; V2-V6 are documented
    TODOs (V2 needs a small model addition, V5/V6 need real drive-cycle data).
  - `make_synthetic_cycle.m`: a made-up (not real) speed trace for smoke-testing the whole chain
    before real drive-cycle data exists.
- **Real gap found and flagged, not hidden:** this project isn't using the Powertrain Blockset
  Drive Cycle Data add-on, so **none** of WLTP Class 3/UDDS/HWFET/NEDC/JC08/US06/MIDC/ghat_descent
  speed-time data is available anywhere in the repo or toolchain. `cycles/README.md` now says so
  explicitly and lists exactly what R1 needs to source, in the `t_s`/`v_ms` `.mat` format
  `run_episode.m` expects.

**Next (unblocks in this order)**

- [ ] Get a working MATLAB session going, then work through `simulink/README_simulink.md`'s
      numbered first-run steps and report the first error from each.
- [ ] Confirm (or rule out) Powertrain Blockset licensing for real, so we know if `build_model.m`'s
      plain-Simulink approach is the permanent path or just how we started.
- [ ] Source the real drive-cycle `.mat` files (cycles/README.md) -- currently the only thing
      standing between a working model and actual Round-0 data collection.
- [ ] R3: `models/ensemble.py` and `DreamEnv` against the synthetic fixture in `tests/conftest.py`
      (same pattern as this session's dataset/normalize work).
- [ ] Team: resolve the open questions in CLAUDE.md, plus the new ones this session surfaced --
      scenario_sampler.m's grade-profile shape choices (sinusoid wavelength, descent approach
      length) aren't specified by the PRD, flagged inline with a ponytail comment.

**Blockers:** no working MATLAB confirmed yet in this environment; no real drive-cycle data yet
(both listed above, not silently worked around).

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
