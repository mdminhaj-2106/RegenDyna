# RegenDyna — Evaluator Guide (`ME3106`, IIT Patna)

This guide is written for the ME3106 (Automotive Technology, Department of Mechanical Engineering) evaluation panel. It maps every physical subsystem, Simulink block, configuration parameter, verification check, and experimental table to its exact file in the repository, and provides copy-pasteable commands from a 5-minute inspection up to full end-to-end reproduction.

---

## 1. 5-Minute Walkthrough (No Training Required)

You can inspect the complete project deliverables and run the core verification tests without running Simulink training batches:

1. **Read the Final Report:**
   - The final report is structured modularly across [reports/report/00_front.md](reports/report/00_front.md) through [reports/report/10_references.md](reports/report/10_references.md) (especially [02_system.md](reports/report/02_system.md), [05_results.md](reports/report/05_results.md), [06_hypotheses.md](reports/report/06_hypotheses.md), and [07_discussion.md](reports/report/07_discussion.md)).
   - To compile the Markdown sections into HTML and PDF (`reports/final_report.html` and `reports/final_report.pdf`), run `python scripts/build_report.py` (requires `pip install markdown` and Chrome or Microsoft Edge; a pre-built `final_report.pdf` is also published in the `v1.0-final` GitHub Release).

2. **Open the Presentation (`presentation/v6/`):**
   - Double-click or open [presentation/v6/index.html](presentation/v6/index.html) in Chrome or Microsoft Edge (runs locally over `file://`; loads system fonts gracefully if offline).
   - Pair it with the 4-speaker, 10-minute spoken script in [presentation/v6/SCRIPT.md](presentation/v6/SCRIPT.md).
   - **Keyboard shortcuts:** `←` / `→` / `Space` / `PageDown` navigate slides · **`P`** opens Presenter Console (notes + timer) · **`ESC`** toggles the 22-slide Overview grid · **`B`** toggles Static mode (disables motion transitions).
   - *(Optional deeper technical deck: open [presentation/final/index.html](presentation/final/index.html), a 47-slide data-driven Reveal.js deck wired directly to `reports/tables/*.csv`.)*

3. **Inspect Raw Result Tables (`reports/tables/`) & Figures (`reports/figures/`):**
   - **Held-out test exam (`T1–T5`):** [reports/tables/test_summary.md](reports/tables/test_summary.md) and raw per-episode CSV [reports/tables/test_metrics.csv](reports/tables/test_metrics.csv).
   - **Pre-test development freeze (`5001–5020`):** [reports/tables/dev_summary.md](reports/tables/dev_summary.md) and [reports/tables/dev_metrics.csv](reports/tables/dev_metrics.csv).
   - **Data-budget ablation (`20, 40, 80, 120` drives, `H1`):** [reports/tables/e2_test_metrics.csv](reports/tables/e2_test_metrics.csv) (`T1–T5`) and [reports/tables/e2_metrics.csv](reports/tables/e2_metrics.csv) (dev).
   - **World-model accuracy & calibration (`E3`):** [reports/tables/e3_wm_gates.csv](reports/tables/e3_wm_gates.csv) and [reports/tables/e3_compounding_error.csv](reports/tables/e3_compounding_error.csv).
   - **Generated PNG figures:** [test_bars.png](reports/figures/test_bars.png), [dev_bars.png](reports/figures/dev_bars.png), [e2_sample_efficiency.png](reports/figures/e2_sample_efficiency.png), [e3_wm_quality.png](reports/figures/e3_wm_quality.png), [test_timeseries_T3.png](reports/figures/test_timeseries_T3.png), [test_timeseries_T4.png](reports/figures/test_timeseries_T4.png), [dev_timeseries_s5010.png](reports/figures/dev_timeseries_s5010.png), and [training_q.png](reports/figures/training_q.png).

4. **Run the Automated Verification Suite (`pytest`):**
   ```bash
   pip install -r requirements.txt
   pytest
   ```
   - There are **`30` tests across `9` files** under `tests/` (see [test_reward.py](tests/test_reward.py) and the full list in Section 4).
   - **`28` pure-Python tests** run immediately using synthetic schema-matched fixtures ([tests/conftest.py](tests/conftest.py))—checking reward math, braking limits, normalization, episode transitions, DreamEnv action masking, ensemble gates, Dyna-DQN updates, and Advantage Learning.
   - **`2` MATLAB parity tests** auto-skip when MATLAB or fixtures are absent:
     - [tests/test_limits_parity.py](tests/test_limits_parity.py) checks `10,000` grid points (`atol = 1e-9 N·m`) once `simulink/export_limits_grid.m` has written `tests/fixtures/limits_grid_matlab.csv`.
     - [tests/test_qnet_parity.py](tests/test_qnet_parity.py) launches MATLAB (`matlab` on `PATH` or `/Applications/MATLAB_R2026b.app/bin/matlab`) on `1,000` random states (`atol = 1e-5`).
   - All `30/30` tests pass when MATLAB R2026b and the fixture CSV are present.

5. **Inspect the MATLAB/Simulink Plant (`simulink/ev_regen.slx`):**
   - Compiled binary `.slx` files are gitignored; [simulink/build_model.m](simulink/build_model.m) constructs and opens `simulink/ev_regen.slx` programmatically from `config/vehicle.json`, `config/limits.json`, and `config/reward.yaml`:
     ```matlab
     cd simulink
     build_model()      % Generates simulink/ev_regen.slx and opens it in Simulink
     smoke_compile()    % Compiles diagram and checks types/sizes without a full run
     ```
   - Inside `ev_regen.slx`, almost all plant equations live as readable MATLAB code in two MATLAB Function blocks: **`physics_1`** (`10 ms`, `ode3`) and **`policy_1hz`** (`1 Hz`, ZOH). No Powertrain Blockset licence is required.

---

## 2. Where the Physics Lives (Mechanical & Battery Model Map)

All physical parameters are defined once in [config/vehicle.json](config/vehicle.json) and [config/limits.json](config/limits.json) and loaded identically by MATLAB ([simulink/init_params.m](simulink/init_params.m)) and Python ([python/regen/limits.py](python/regen/limits.py)).

| Physical Subsystem | Exact File Path | Function / Block Name | Key Equations, Parameters & Notes |
|---|---|---|---|
| **Vehicle chassis, road load & PI driver** | [config/vehicle.json](config/vehicle.json)<br>[simulink/build_model.m](simulink/build_model.m) | `physics_1` (lines `124–145`, `212–220`) + `x_int`, `v_int` | `1600 kg` curb mass + `0–300 kg` payload (`0 kg` on `T1–T5`); `Cd=0.30`, `A=2.3 m²`, `rho=1.2 kg/m³`, `Crr=0.010`, `r_w=0.31 m`, `g=9.81 m/s²`; PI speed tracker (`Kp=4000`, `Ki=400` with anti-windup clamp `±5000/Ki`); `grade_ahead` = 11-point mean over `0..500 m`; fixed-step `ode3` at `0.01 s`. |
| **PMSM motor envelope & loss map** | [config/vehicle.json](config/vehicle.json)<br>[simulink/make_motor_map.m](simulink/make_motor_map.m)<br>[simulink/build_model.m](simulink/build_model.m) | `make_motor_map()`, `physics_1` (lines `162–195`) | `peak_torque_Nm = 250 N·m`, `peak_power_W = 110 kW` (`w_base = 440 rad/s ≈ 4202 rpm`), `max_speed_rpm = 12,000`, single-speed `gear_ratio = 9.0`, `driveline_eff = 0.97`. Loss map $P_{\text{loss}} = 0.10 T^2 + 1.0 \omega_m + 1.5\times 10^{-7}\omega_m^3 + 200\text{ W}$ (`~92%` eff at max torque, `~96%` peak). |
| **Regenerative torque envelope (`T_rg_max`)** | [config/limits.json](config/limits.json)<br>[simulink/init_params.m](simulink/init_params.m)<br>[simulink/regen_limit.m](simulink/regen_limit.m)<br>[python/regen/limits.py](python/regen/limits.py) | `init_params()`, `regen_limit()`, `regen_limit_wheel_Nm()` | $T_{\text{rg,max}} = f_v(v)\min(T_{\max}(\omega_m) G \eta_d,\; V_{\text{nom}} I_{\text{chg,max}}/(\omega_w \eta_{\text{rg}}))$ with $I_{\text{chg,max}} = 1.5 \times 113 \cdot f_{\text{SOC}}(\text{SOC}) f_T(T_b) = 169.5\text{ A}$ nominal (`V_nom = 355 V`, `eta_regen_limit = 0.85`). Battery ceiling meets motor limit at **`36.2 km/h`**. Braking flag: `T_req > 50.0 N·m`. |
| **Brake blending safety layer & actuator lags** | [config/vehicle.json](config/vehicle.json)<br>[simulink/build_model.m](simulink/build_model.m) | `physics_1` (lines `161–189`) | Non-learned clamp `T_rg_cmd = min(u_held * T_req, T_rg_max)`; wheel→motor frame conversion `T_rg_cmd_m = T_rg_cmd / (G * eta_d)`; motor first-order lag **`0.02 s`**; closed-loop friction command on measured regen `T_fr_cmd = T_req - T_rg_act`; hydraulic caliper lag **`0.15 s`**. |
| **1-RC Thevenin battery ECM & lumped thermal node** | [config/vehicle.json](config/vehicle.json)<br>[simulink/build_model.m](simulink/build_model.m) | `physics_1` (lines `196–211`) + `SOC_int`, `V1_int`, `Tb_int` | `96S`, `113.0 Ah`, `355.0 V` (`40.1 kWh`), 11-pt `cell_ocv`, `R0_25C = 0.08 Ω` × 4-pt `R0_temp_factor`, `R1 = 0.03 Ω`, `C1 = 700 F` (`tau_RC = 21 s`), **`C_th = 1.2e5 J/K` (`120 kJ/K`)**, `hA = 25.0 W/K` (`tau_th = 80 min`). Sign: `I_batt > 0` discharging. *(Note: drafts `06_hypotheses.md`/`07_discussion.md` contain a typo saying `45 kJ/K`; `config/vehicle.json` and `build_model.m` use `120 kJ/K`.)* |
| **Battery aging proxy (`D`) & braking shortfall (`deficit`)** | [python/regen/eval/metrics.py](python/regen/eval/metrics.py)<br>[simulink/run_episode.m](simulink/run_episode.m) | `degradation_proxy()`, `episode_metrics()`, `local_aggregate_1hz()` | Arrhenius throughput $D$ uses `R = 8.314`, `E_a = 31700`, `370.3*|c|` relative to `298.15 K` across `|I_mean|`. Braking shortfall `deficit_inst` is averaged at `10 ms` only when `T_req > 50 N·m` (`run_episode.m` L131–132). Energies (`E_rec, E_out, E_brake`) integrate at `10 ms` via `trapz`. |
| **Drive cycles & unseen test scenarios (`T1–T5`)** | [config/scenarios.yaml](config/scenarios.yaml)<br>[simulink/scenario_sampler.m](simulink/scenario_sampler.m)<br>[cycles/make_test_cycles.py](cycles/make_test_cycles.py)<br>[cycles/convert_raw_cycles.py](cycles/convert_raw_cycles.py)<br>[simulink/convert_cycle_csvs.m](simulink/convert_cycle_csvs.m) | `scenario_sampler(seed, split)`, `build_ghat_descent()`, `build_midc()` | Train cycles: `WLTP_Class3`, `UDDS`, `HWFET`, `NEDC` (`JC08` dropped per `D-5`). Held-out test exam `T1–T5`: `T1` (`US06` rolling, `30 °C`, `SOC 0.60`), `T2` (`MIDC` flat, `38 °C`, `SOC 0.70`), `T3` (`ghat_descent`, 12 km `-7%`, `30 °C`, `SOC 0.85`), `T4` (`US06` mixed, `44 °C`, `SOC 0.50`), `T5` (`MIDC` rolling, `8 °C`, `SOC 0.50`). |

---

## 3. Where the Control, RL & Virtual Battery Live

| Component | Exact File Path | Key Symbol / Function | Engineering Summary |
|---|---|---|---|
| **Single-source configs** | [config/reward.yaml](config/reward.yaml)<br>[config/train.yaml](config/train.yaml)<br>[config/scenarios.yaml](config/scenarios.yaml) | Config JSON/YAML keys | Reward weights, RL/ensemble architecture & gates, train/test sampling distributions (`schema_version: 1` for JSONs). |
| **Baselines (`B0–B3`) & policy switching in Simulink** | [simulink/policy_block.m](simulink/policy_block.m)<br>[simulink/build_model.m](simulink/build_model.m) | `policy_block()`, `policy_1hz` (lines `229–324`) | `policy_id`: `0` (`B0` friction), `1` (`B1` max-regen), `2` (`B2` SOC/T rule, `±0.2/s` rate limit), `3` (`B3` 11-action static `(OCV, R0)` one-step optimizer, `deficit = 0`), `10–13` (Round-0 exploration policies), `20` (learned Q-net). Kept in sync across `policy_block.m` and inlined `policy_1hz`. |
| **5-term reward (`D5`, `D7`)** | [python/regen/reward.py](python/regen/reward.py)<br>[config/reward.yaml](config/reward.yaml) | `compute_reward()`, `reward_from_log()`, `stress_multiplier()` | `0.1*E_rec − 1.0*g(T_b)*max(0, c_bar − 0.5)^2 − 0.05*|Δu|*1[brk_{t-1}] − 0.05*max(0, T_b − 45)^2 − 2.0*delta_bar^2`, computed solely in Python from Simulink logs. |
| **11-feature state & schema v2 loader** | [python/regen/normalize.py](python/regen/normalize.py)<br>[python/regen/dataset.py](python/regen/dataset.py) | `STATE_FEATURES`, `Z_SCORED`, `make_state()`, `load_episode()`, `build_transitions()` | 11 features (5 z-scored on Round-0 train split: `v, grade, grade_ahead, T_b, T_amb`); enforces `LOG_SCHEMA_VERSION = 2` (includes `T_req_obs` and 23 Parquet columns + 8 sidecar keys) and bootstraps episode time limits (`D6`). |
| **Q-network & Deep Dyna-Q agent** | [python/regen/models/qnet.py](python/regen/models/qnet.py)<br>[python/regen/agents/dyna_dqn.py](python/regen/agents/dyna_dqn.py)<br>[python/regen/training.py](python/regen/training.py) | `QNet`, `braking_mask()`, `masked_q()`, `DynaDQN`, `ReplayBuffer`, `run_round()` | `11–256–256–11` ReLU MLP (`γ = 0.99`, `Adam 3e-4`, `batch 256`, Huber `δ = 1`, grad clip `10`, soft `τ = 0.005`), masked Double DQN targets + CQL (`α = 1.0` on `D_real` only, `C1`) + Advantage Learning (`α = 0.9`, `C4`), plus 2,000-state divergence probe. |
| **Virtual battery ensemble & DreamEnv (`D9`)** | [python/regen/models/ensemble.py](python/regen/models/ensemble.py)<br>[python/regen/envs/dream_env.py](python/regen/envs/dream_env.py)<br>[python/regen/training.py](python/regen/training.py) | `Ensemble`, `GaussianMLP`, `evaluate_gates()`, `fit_sigma_scale()`, `DreamEnv` | 5 bootstrap `13 → 200×3 SiLU → (7 mean, 7 logvar)` models predicting `(dSOC, dT_b, dV1, E_rec, I_mean, c_chg, deficit)`; replays exogenous `(v, v_next, T_req, P_trac, grade, T_amb)`; 6 gates disable planning (`k_eff = 0`) on failure; `H = 20 s` rollouts truncate if ensemble raw std exceeds `2×` val median (`400k` FIFO `D_model`). |
| **PyTorch → MATLAB export & parity** | [python/regen/export/export_weights.py](python/regen/export/export_weights.py)<br>[simulink/export_limits_grid.m](simulink/export_limits_grid.m)<br>[simulink/qnet_parity.m](simulink/qnet_parity.m) | `export_qnet()`, `export_limits_grid()`, `qnet_parity()` | Exports `W1..W3, b1..b3, mu, sd, zmask` to `qnet_weights.mat` (no ONNX/Coder); verified via `tests/test_limits_parity.py` (`≤ 1e-9 N·m`) and `tests/test_qnet_parity.py` (`≤ 1e-5`). |

---

## 4. Exhaustive Directory & File Inventory

### Root Files
| File | Role |
|---|---|
| [README.md](README.md) | Concise project overview, team roster, quick links, and 5-minute quick start. |
| [EVALUATOR_GUIDE.md](EVALUATOR_GUIDE.md) | This evaluator manual (physics map, file inventory, and reproduction tiers). |
| [pyproject.toml](pyproject.toml) | Package metadata (`regendyna`) and `pytest` config (`testpaths = ["tests"]`, `pythonpath = ["python"]`). |
| [requirements.txt](requirements.txt) | Pinned Python dependencies (`torch`, `gymnasium`, `numpy`, `pandas`, `pyarrow`, `PyYAML`, `matplotlib`, `tensorboard`, `scipy`, `pytest`). |
| [AGENTS.md](AGENTS.md) / [CLAUDE.md](CLAUDE.md) | Locked engineering rules, spec quick reference, and workflow conventions for contributors/agents. |
| [.gitignore](.gitignore) | Excludes large/generated artifacts (`data/raw/`, `data/eval/`, `runs/`, `*.mat` except `cycles/*.mat`, `simulink/ev_regen.slx`, `*.mp4`, `tests/fixtures/*.csv`). |

### `config/` — Shared Parameter Single Source of Truth
| File | Role |
|---|---|
| [config/vehicle.json](config/vehicle.json) | Chassis, drivetrain, PMSM motor/loss coefficients, `0.02 s`/`0.15 s` lags, 1-RC ECM (`96S`, `113 Ah`, `OCV`, `R0(T)`, `R1`, `C1`), thermal (`C_th=120 kJ/K`, `hA=25 W/K`), `ode3`, `dt_sim=0.01`. |
| [config/limits.json](config/limits.json) | Charge limits (`1.5 C`, `eta_regen_limit=0.85`, `braking_threshold_Nm=50`) and piecewise tables `f_soc`, `f_temp`, `f_speed_kmh`. |
| [config/reward.yaml](config/reward.yaml) | Locked 5-term weights (`0.1, 1.0, 0.05, 0.05, 2.0`), `stress_c0=0.5`, `overtemp_limit_C=45`, `g(T_b)` breakpoints. |
| [config/train.yaml](config/train.yaml) | Double DQN hyperparameters, `100k` updates/round, `k=5`, DreamEnv `H=20`, 5×200³ SiLU ensemble settings, and 6 WM gates. |
| [config/scenarios.yaml](config/scenarios.yaml) | Training cycle/grade/init ranges, Round-0 120-episode policy mix, held-out `T1–T5` specs, E2 budgets `[20, 40, 80, 120]`, `wm_val_frac=0.10`. |

### `cycles/` — Drive Cycles & Grade Profiles
| File | Role |
|---|---|
| [cycles/README.md](cycles/README.md) | Cycle sources, lengths, top speeds, and `JC08` drop note (`D-5`). |
| [cycles/convert_raw_cycles.py](cycles/convert_raw_cycles.py) | Parses `cycles/raw_downloads/*.txt` (`UDDS`, `HWFET`, `US06`, `NEDC`, `WLTP_Class3b`) into `cycles/*.csv`. |
| [cycles/make_test_cycles.py](cycles/make_test_cycles.py) | Generates `ghat_descent.csv`, `ghat_descent_grade.csv` (`T3`), and AIS-137 `midc.csv` (`T2`, `T5`). |
| `cycles/*.csv` / `cycles/*.mat` | 1 Hz speed traces (`udds`, `hwfet`, `nedc`, `wltp_class3`, `us06`, `midc`, `ghat_descent` + `smoketest.mat`). |
| `cycles/raw_downloads/` | Raw EPA/UNECE/WLTP reference text/CSV tables and archived regulatory PDFs (`jc08_raw.pdf`, `midc_raw.pdf`). |

### `simulink/` — MATLAB/Simulink Plant, Baselines & Runners
| File | Role |
|---|---|
| [simulink/README_simulink.md](simulink/README_simulink.md) | Early Simulink bring-up guide and model architecture overview. |
| [simulink/init_params.m](simulink/init_params.m) | Loads `config/vehicle.json` & `limits.json`, scales `96S` OCV and $R_0(T)$, hashes `limits.json`. |
| [simulink/read_yaml_flat.m](simulink/read_yaml_flat.m) | Pure-MATLAB YAML parser for `scenarios.yaml` and `reward.yaml` (no toolbox needed). |
| [simulink/regen_limit.m](simulink/regen_limit.m) | Vectorized wheel torque limit $T_{\text{rg,max}}(v, \text{SOC}, T_b)$ matching `python/regen/limits.py`. |
| [simulink/make_motor_map.m](simulink/make_motor_map.m) | Verifies motor loss coefficients against `~92%`/`~96%` envelope efficiency and writes `motor_map.mat`. |
| [simulink/build_model.m](simulink/build_model.m) | Builds and saves `simulink/ev_regen.slx` (`ode3`, `0.01 s`, `physics_1`, `policy_1hz`, `log_mux`). |
| [simulink/policy_block.m](simulink/policy_block.m) | Reference policy implementation (`policy_id` `0,1,2,3,10–13,20`), mirrored inside `build_model.m`'s `policy_1hz`. |
| [simulink/scenario_sampler.m](simulink/scenario_sampler.m) | Deterministic sampler for `'train'` (dev seeds `5001:5020`, train `1:120`) and `'test'` (`1..5` → `T1..T5`). |
| [simulink/run_episode.m](simulink/run_episode.m) | Executes one `ev_regen.slx` run, aggregates `10 ms → 1 Hz` (`trapz`, means, peaks, `deficit`), writes Parquet + JSON. |
| [simulink/run_batch.m](simulink/run_batch.m) | Sequential data-collection driver writing `data/raw/<round>/`. |
| [simulink/run_eval.m](simulink/run_eval.m) / [run_eval_list.m](simulink/run_eval_list.m) | Runs dev (`5001:5020`) baselines/policies into `data/eval/dev_*` with resume checks. |
| [simulink/run_test_eval.m](simulink/run_test_eval.m) / [run_test_eval_list.m](simulink/run_test_eval_list.m) | Runs held-out `T1–T5` baselines/policies into `data/eval/test_*` (call only after policy freeze). |
| [simulink/write_eval_json.m](simulink/write_eval_json.m) | Logs `eval.json` provenance (git commit, `limits.json` hash, `qnet_weights.mat` SHA-256). |
| [simulink/verify_model.m](simulink/verify_model.m) | Automated `V1` energy balance (`~0.8%`; Coulomb `0.01%`) & `V7` determinism check (`V2–V6` documented `TODO`). |
| [simulink/export_limits_grid.m](simulink/export_limits_grid.m) / [qnet_parity.m](simulink/qnet_parity.m) | MATLAB sides of the 10k limit-map and 1k Q-net parity tests. |
| [simulink/convert_cycle_csvs.m](simulink/convert_cycle_csvs.m) / [make_synthetic_cycle.m](simulink/make_synthetic_cycle.m) | Converts `cycles/*.csv` → `.mat` and generates `cycles/smoketest.mat`. |
| [simulink/smoke_compile.m](simulink/smoke_compile.m) / [smoke_run_episode.m](simulink/smoke_run_episode.m) | Quick dev smoke checks (diagram compile and 1 synthetic episode). |

### `python/regen/` — Offline ML, Physics Limits, Reward & Evaluation
| File | Role |
|---|---|
| [python/regen/limits.py](python/regen/limits.py) | Exact Python mirror of `regen_limit.m` reading `config/limits.json` & `vehicle.json`. |
| [python/regen/reward.py](python/regen/reward.py) | Single source of reward computation (`compute_reward`, `reward_from_log`) from logged/predicted physics. |
| [python/regen/normalize.py](python/regen/normalize.py) | Builds 11-feature state (`make_state`) and fits/saves Round-0 train Z-stats (`fit_norm_stats`). |
| [python/regen/dataset.py](python/regen/dataset.py) | Schema-v2 Parquet/JSON loader, episode transition builder (`build_transitions`), episode split, `nested_budgets`. |
| [python/regen/models/qnet.py](python/regen/models/qnet.py) | `11–256–256–11` `QNet` + `braking_mask` and `masked_q`. |
| [python/regen/models/ensemble.py](python/regen/models/ensemble.py) | 5-member `GaussianMLP` world model (`13 → 200×3 SiLU → 7`), `evaluate_gates`, `disagreement`, `_openloop_20step_mae`. |
| [python/regen/envs/dream_env.py](python/regen/envs/dream_env.py) | Gymnasium `DreamEnv` (`H=20`, pre-brake start sampling, exogenous replay, raw-std uncertainty truncation). |
| [python/regen/agents/dyna_dqn.py](python/regen/agents/dyna_dqn.py) | `ReplayBuffer` + `DynaDQN` (masked Double DQN, CQL on real batches, Advantage Learning, `check_divergence`). |
| [python/regen/training.py](python/regen/training.py) | Complete `run_round()` orchestrator + train-split width recalibration (`fit_sigma_scale`) + `run.json` provenance. |
| [python/regen/eval/metrics.py](python/regen/eval/metrics.py) | Computes all PRD §14.1 metrics (`episode_metrics`, Arrhenius `degradation_proxy`). |
| [python/regen/eval/plots.py](python/regen/eval/plots.py) | PRD plotting spec docstring stub (actual plotting lives in `scripts/make_*.py`). |
| [python/regen/export/export_weights.py](python/regen/export/export_weights.py) | Exports `qnet.pt` + `norm_stats.json` → `qnet_weights.mat`. |

### `scripts/` — CLI Training, Ablation, Plotting & Report Build
| File | Role |
|---|---|
| [scripts/train_wm.py](scripts/train_wm.py) | Trains the 5-member world model only (`k=0, n_updates=0`) and prints the 6 gate statuses. |
| [scripts/train_agent.py](scripts/train_agent.py) | Runs one full Dyna/DQN round (`--rounds`, `--k`, `--seed`, `--cql`, `--al-alpha`, `--n-updates`). |
| [scripts/run_ablation.py](scripts/run_ablation.py) | Parallel runner for E2 data-budget grid (`{20,40,80,120} × {k=0,5}`) + `--equal-budget` `k=5` (`16.7k` real). |
| [scripts/make_figures.py](scripts/make_figures.py) | Generates `dev_*/test_*` summary tables, bar charts, `T3`/`T4`/`s5010` time series, and `training_q.png`. |
| [scripts/update_e2_metrics.py](scripts/update_e2_metrics.py) | Rebuilds `reports/tables/e2_metrics.csv` & `e2_test_metrics.csv` from `data/eval/*` + `runs/*/run.json`. |
| [scripts/make_e2_plot.py](scripts/make_e2_plot.py) | Generates `reports/figures/e2_sample_efficiency.png`. |
| [scripts/make_e3_plots.py](scripts/make_e3_plots.py) | Generates `reports/tables/e3_wm_gates.csv`, `e3_compounding_error.csv`, and `e3_wm_quality.png`. |
| [scripts/make_demo_video.py](scripts/make_demo_video.py) | Renders `reports/demo_T3.mp4` (`1280×720`, H.264) from Simulink `T3` eval logs (requires `ffmpeg`). |
| [scripts/check_report_numbers.py](scripts/check_report_numbers.py) | Traces every decimal in report `05_results`, `06_hypotheses`, `07_discussion` back to `reports/tables/*.csv`. |
| [scripts/build_report.py](scripts/build_report.py) | Concatenates `reports/report/[0-9][0-9]_*.md` → `final_report.md`, `.html`, and headless browser `.pdf`. |

### `tests/` — `30` Automated Verification Checks
`tests/` contains [conftest.py](tests/conftest.py) (synthetic schema fixture `fake_round0`) plus 9 test modules totaling 30 tests: [test_dataset_transitions.py](tests/test_dataset_transitions.py) (4), [test_dream_env.py](tests/test_dream_env.py) (3), [test_dyna_dqn.py](tests/test_dyna_dqn.py) (5), [test_ensemble.py](tests/test_ensemble.py) (3), [test_limits.py](tests/test_limits.py) (6), [test_limits_parity.py](tests/test_limits_parity.py) (1, MATLAB fixture), [test_qnet_parity.py](tests/test_qnet_parity.py) (1, MATLAB runtime), [test_reward.py](tests/test_reward.py) (5), and [test_training.py](tests/test_training.py) (2).

### `reports/` — Verified Results & Modular Final Report
- **Current report prose (`reports/report/`):** `00_front.md` through `10_references.md` (complete final report sections; compile with `scripts/build_report.py`).
- **Verified tables (`reports/tables/`):** `test_metrics.csv`, `test_summary.md`, `dev_metrics.csv`, `dev_summary.md`, `e2_metrics.csv`, `e2_test_metrics.csv`, `e3_wm_gates.csv`, `e3_compounding_error.csv`.
- **Current PNG figures (`reports/figures/`):** `test_bars.png`, `dev_bars.png`, `e2_sample_efficiency.png`, `e3_wm_quality.png`, `test_timeseries_T3.png`, `test_timeseries_T4.png`, `dev_timeseries_s5010.png`, `training_q.png`. *(Note: `test_bars.png` currently has overlapping x-tick labels across its 7 bars.)*

### `presentation/` — Current Deliverables vs. Legacy Prototypes
- **Final Presentation Deliverable (`presentation/v6/`):** [presentation/v6/index.html](presentation/v6/index.html) (academic-green 22-slide deck) + [presentation/v6/SCRIPT.md](presentation/v6/SCRIPT.md) (4-speaker 10-min script) + `images/17-t3-telemetry-21x9.png` + `assets/motion.min.js`. *(Note: `presentation/v6/charts.js` and `style.css` remain from the earlier static editorial v6 iteration prior to the standalone Swiss/academic-green rebuild.)*
- **Technical Data Deck (`presentation/final/`):** [presentation/final/index.html](presentation/final/index.html) (`47` data-driven Reveal.js slides), rebuilt from CSVs via [presentation/final/build_final.py](presentation/final/build_final.py) & [presentation/build_test_replay.py](presentation/build_test_replay.py).
- **Legacy / Mid-Sem Prototypes (Superseded):** Root [presentation/index.html](presentation/index.html) (`v1`, 8 Oct), `presentation/v2/` (canvas/WebGL2 + stills), `presentation/v3/` (Three.js 3D world), `presentation/v4/` (3D car film), `presentation/v5/` (armour-plate animation), and `presentation/media/` (2 dev PNG copies).

### `docs/` — Design Specs, Change Control & Logs
- **Authoritative Spec & Literature:** [docs/RegenDyna_PRD.pdf](docs/RegenDyna_PRD.pdf) (v1.0 LOCKED design spec) and [docs/Literature_review.pdf](docs/Literature_review.pdf) (`26` sources `A1–D7`, `K1–K7`, `R1–R5`).
- **Change Control & Current Log:** [docs/PRD_CHANGELOG.md](docs/PRD_CHANGELOG.md) (specs `C1–C5` and sprint decisions `D-1..D-8` with frozen weight SHA-256s) and [docs/STATUS.md](docs/STATUS.md) (chronological engineering log).
- **Q&A & Plain-English Explainers:** [docs/VIVA_QA.md](docs/VIVA_QA.md) (`52` prepared defense Q&As), [docs/RL_PLAIN_ENGLISH_GUIDE.md](docs/RL_PLAIN_ENGLISH_GUIDE.md), [docs/CLARIFICATION_NOTE.md](docs/CLARIFICATION_NOTE.md), and early snapshot [docs/HANDOFF.md](docs/HANDOFF.md). *(Plus `Motion-as-Code-Workflow-Guide.pdf` used when authoring `presentation/v2`.)*

### `data/` and `runs/` (Gitignored / External Release Assets)
In a fresh git clone, `data/raw/` contains only `.gitkeep`, while `data/eval/` and `runs/` are absent because simulation Parquet logs and `.pt`/`.mat` checkpoints are hosted in the `v1.0-final` GitHub Release.

---

## 5. Step-by-Step Execution Guide (From Verification to Full Reproduction)

### Tier A — Environment Setup
1. **Python (`>= 3.11`) from repo root:**
   ```bash
   python -m venv .venv
   # Windows PowerShell:
   .\.venv\Scripts\Activate.ps1
   # macOS / Linux:
   # source .venv/bin/activate

   pip install -r requirements.txt
   pip install -e . --no-deps   # Makes `python -m regen...` work from any directory
   ```
   *(Scripts under `scripts/` also add `python/` to `sys.path` automatically; editable install or `PYTHONPATH=python` is needed when calling `python -m regen.export.export_weights` directly from the repo root.)*
2. **MATLAB / Simulink (Required only for Tiers B-MATLAB, C, and D data generation):**
   - **MATLAB R2026b** + **Simulink** (tested on R2026b; R2023b+ compatible per `README_simulink.md`).
   - For fast `'rapid'` batch simulation, configure a supported C compiler (`mex -setup C`: Xcode/Clang on macOS, MinGW/MSVC on Windows). Otherwise pass `opts.sim_mode = 'normal'` in `run_episode`.

### Tier B — Verification & Parity Checks
1. **Run Python unit tests:**
   ```bash
   pytest -v
   ```
2. **Run MATLAB physics & parity checks (from MATLAB Command Window or `matlab -batch`):**
   ```matlab
   cd simulink
   make_motor_map()       % Sanity-checks PMSM efficiency (~92% @ peak torque, ~96% peak)
   export_limits_grid()   % Writes tests/fixtures/limits_grid_matlab.csv (10,000 points)
   build_model()          % Programmatically creates simulink/ev_regen.slx
   smoke_compile()        % Compiles ev_regen.slx without running a drive
   verify_model()         % Runs V1 energy balance & V7 bit-exact determinism (needs smoketest.mat)
   ```
3. **Run full `30/30` Python + MATLAB parity suite:**
   ```bash
   pytest -v tests/test_limits_parity.py tests/test_qnet_parity.py
   pytest -v
   ```

### Tier C — Running a Single Simulink Episode or Evaluating `T1–T5`
1. **Quick 1-episode Simulink smoke test (uses synthetic cycle):**
   ```matlab
   cd simulink
   make_synthetic_cycle()   % Creates cycles/smoketest.mat if needed
   smoke_run_episode()      % Runs policy_id=1, writes data/raw/smoketest/smoke1.parquet
   ```
2. **Evaluate all 4 baselines (`B0–B3`) on held-out `T1–T5`:**
   ```matlab
   addpath('simulink');
   run_test_eval('', 'test_baselines');   % Writes data/eval/test_baselines/test_p{0,1,2,3}_T{1..5}.parquet
   ```
3. **Evaluate an exported frozen agent (`qnet_weights.mat`) on dev or `T1–T5`:**
   ```matlab
   addpath('simulink');
   % Single dev evaluation (seeds 5001:5020):
   run_eval('runs/r0_k0_cql_al0.9_s0/qnet_weights.mat', 'dev_r0_k0_cql_al0.9_s0', 5001:5020, 20);
   % Single held-out T1-T5 evaluation (only after dev freeze):
   run_test_eval('runs/r0_k0_cql_al0.9_s0/qnet_weights.mat', 'test_r0_k0_cql_al0.9_s0', 1:5, 20);
   % Or batch-evaluate every run matching a glob:
   run_test_eval_list('runs/e2_*');
   ```

### Tier D — Full End-to-End Reproduction
1. **Generate Round-0 training dataset (`120` episodes in MATLAB):**
   ```matlab
   addpath('simulink');
   build_model();
   run_batch(0, 120, struct('p10', 40, 'p11', 30, 'p12', 20, 'p13', 30), 1);
   ```
2. **Train the 3 headline `DQN k=0 + AL` seeds and 3 PRD `Dyna k=5 + AL` seeds (Python):**
   ```bash
   for s in 0 1 2; do
     python scripts/train_agent.py --rounds 0 --k 0 --cql --al-alpha 0.9 --seed $s
     python scripts/train_agent.py --rounds 0 --k 5 --cql --al-alpha 0.9 --seed $s
     python -m regen.export.export_weights runs/r0_k0_cql_al0.9_s${s}
     python -m regen.export.export_weights runs/r0_k5_cql_al0.9_s${s}
   done
   ```
   *(In Windows PowerShell, run sequentially or replace the bash `for` loop with `0,1,2 | ForEach-Object { ... }` and set `$env:PYTHONPATH="python"` if not installed via `pip install -e .`.)*
3. **Run the E2 data-budget grid (`20, 40, 80, 120`) + equal-budget `k=5` arm and export weights:**
   ```bash
   python scripts/run_ablation.py --norm-stats runs/r0_k0_cql_al0.9_s0/norm_stats.json \
       --budgets 20 40 80 120 --ks 0 5 --seeds 0 1 2 --equal-budget
   ```
   Then export `qnet_weights.mat` for each `runs/e2_*` directory via `python -m regen.export.export_weights runs/<arm>`.
4. **Evaluate baselines + agents in MATLAB & regenerate all tables, plots, video, and report:**
   ```matlab
   addpath('simulink');
   run_eval('', 'dev_baselines');
   run_test_eval('', 'test_baselines');
   run_eval_list('runs/r0_*');    run_eval_list('runs/e2_*');
   run_test_eval_list('runs/r0_*'); run_test_eval_list('runs/e2_*');
   ```
   ```bash
   python scripts/make_figures.py --split dev \
       --agent "DQN k=0 + AL=data/eval/dev_r0_k0_cql_al0.9_s0,data/eval/dev_r0_k0_cql_al0.9_s1,data/eval/dev_r0_k0_cql_al0.9_s2" \
       --agent "Dyna k=5 + AL=data/eval/dev_r0_k5_cql_al0.9_s0,data/eval/dev_r0_k5_cql_al0.9_s1,data/eval/dev_r0_k5_cql_al0.9_s2" \
       --runs runs/olddata_r0_k0_s0 runs/r0_k5_cql_s0 runs/r0_k5_cql_al0.9_s0 runs/r0_k0_cql_al0.9_s0
   python scripts/make_figures.py --split test \
       --agent "DQN k=0 + AL=data/eval/test_r0_k0_cql_al0.9_s0,data/eval/test_r0_k0_cql_al0.9_s1,data/eval/test_r0_k0_cql_al0.9_s2" \
       --agent "Dyna k=5 eq + AL=data/eval/test_e2_b120_k5_eq_s0,data/eval/test_e2_b120_k5_eq_s1,data/eval/test_e2_b120_k5_eq_s2" \
       --agent "Dyna k=5 + AL=data/eval/test_r0_k5_cql_al0.9_s0,data/eval/test_r0_k5_cql_al0.9_s1,data/eval/test_r0_k5_cql_al0.9_s2"
   python scripts/update_e2_metrics.py
   python scripts/make_e2_plot.py
   python scripts/make_e3_plots.py
   python scripts/make_demo_video.py --out reports/demo_T3.mp4
   python scripts/check_report_numbers.py
   python scripts/build_report.py
   ```

### External Assets Note (GitHub Release `v1.0-final`)
Large binary artifacts are intentionally excluded by `.gitignore` and published on the **`v1.0-final` GitHub Release** (checksummed in `SHA256SUMS.txt`):
- **`data-final.zip`** → unzip at repository root to populate `data/raw/` (Round 0 + Round 1 Parquet episodes) and `data/eval/` (dev & `T1–T5` evaluation logs).
- **`models-final.zip`** → unzip at repository root to populate `runs/` (trained ensembles, PyTorch `qnet.pt`, frozen `norm_stats.json`, `qnet_weights.mat`, `run.json`).
- **`demo_T3.mp4`** → place under `reports/demo_T3.mp4` (`180 s` synchronized T3 playback).
- **`final_report.pdf`** → pre-compiled PDF of `reports/report/00_front.md`..`10_references.md`.

---

## 6. Common Questions & Troubleshooting for Evaluators

1. **Why do 2 tests skip when I run `pytest`?**
   `test_limits_parity.py` skips unless `tests/fixtures/limits_grid_matlab.csv` has been generated by running `export_limits_grid()` in MATLAB, and `test_qnet_parity.py` skips unless the `matlab` executable is on `PATH` (or at `/Applications/MATLAB_R2026b.app/bin/matlab`). The remaining `28` tests verify the full Python pipeline without needing MATLAB.
2. **Why are `data/raw/`, `data/eval/`, `runs/`, and `simulink/ev_regen.slx` missing after cloning?**
   All four are gitignored to keep the repository lightweight. Rebuild `ev_regen.slx` in 1 second with `build_model()` inside MATLAB, or extract `data-final.zip` / `models-final.zip` from the `v1.0-final` GitHub Release into the repo root if you want to re-run `make_figures.py` / `make_e3_plots.py` without re-simulating.
3. **`ModuleNotFoundError: No module named 'regen'` when calling `python -m regen.export.export_weights`:**
   `pyproject.toml` adds `python/` only for `pytest`. Install the local package in editable mode (`pip install -e . --no-deps`) or set `PYTHONPATH=python` (`$env:PYTHONPATH="python"` in Windows PowerShell).
4. **Simulink batch or episode run fails to compile in Rapid Accelerator mode:**
   Rapid Accelerator requires a configured C compiler (`mex -setup C`). If you only want to inspect or run a single drive quickly without setting up a compiler, pass `struct('sim_mode', 'normal')` to `run_episode(...)` (matching `smoke_run_episode.m` and `verify_model.m`).
5. **Minor known documentation discrepancies caught during final audit:**
   - Two draft sections ([06_hypotheses.md](reports/report/06_hypotheses.md#L8), [07_discussion.md](reports/report/07_discussion.md#L7)) mention `C_th = 45 kJ/K`, whereas the actual locked simulation parameter in [config/vehicle.json](config/vehicle.json#L33), [build_model.m](simulink/build_model.m#L47), and [02_system.md](reports/report/02_system.md#L53) is **`120 kJ/K`** (`1.2e5 J/K`).
   - All exact numbers are traceable directly to the CSV tables in `reports/tables/` (start with [test_summary.md](reports/tables/test_summary.md), [test_metrics.csv](reports/tables/test_metrics.csv), [e2_test_metrics.csv](reports/tables/e2_test_metrics.csv), and [e3_wm_gates.csv](reports/tables/e3_wm_gates.csv)).
