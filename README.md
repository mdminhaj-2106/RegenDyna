# RegenDyna

**Sample-Efficient Regenerative Brake Blending for Electric Vehicles**  
*ME3106 · Automotive Technology Mini-Project · Department of Mechanical Engineering, Indian Institute of Technology Patna (2026)*

> **For Evaluators:** Start with **[EVALUATOR_GUIDE.md](EVALUATOR_GUIDE.md)** for a 5-minute inspection checklist, exact file-to-equation mappings, verification instructions, and full reproduction commands.

---

## Overview

When an electric vehicle brakes, total wheel torque demand $T_{\text{req}}$ can be supplied by the traction motor acting as a generator (regenerative braking) or by the mechanical friction calipers. **RegenDyna** learns a **1 Hz discrete regenerative-share controller** $u_t \in \{0, 0.1, \dots, 1.0\}$ for a `1,600 kg` compact EV modelled in **MATLAB/Simulink (`10 ms`, `ode3`)** with a 110 kW PMSM, a 40.1 kWh `1-RC` Thevenin battery pack, and a lumped thermal node (`C_th = 120 kJ/K`, `hA = 25 W/K`), coupled offline via Parquet/JSON files to **Python/PyTorch** (Double DQN + CQL + Advantage Learning + a 5-member ensemble world model). A hard-coded safety layer enforces torque, power, speed, SOC, and temperature limits (`T_rg_max`) and assigns the remaining torque (`T_req - T_rg_act`) to friction brakes at `10 ms`, so longitudinal stopping kinematics are preserved under every policy.

Across the **5 unseen test drives (`T1–T5`)**—including a `12 km`, `-7%` mountain ghat descent (`T3`), hot `44 °C` aggressive US06 (`T4`), cold `8 °C` rolling MIDC (`T5`), and flat/rolling drives (`T1`, `T2`)—the dev-frozen policy (**`DQN k=0 + AL`**, trained on `120` Round-0 episodes) scores **`92.86 ± 4.16`** mean return vs. **`78.61`** for a production-style rate-limited rule (**`B2`**, **+18.1%** higher return, **+16.0 pp** energy recovery `76.83%` vs `60.83%`, **20×** lower switching chatter `0.0029` vs `0.0593`, and lowest `>5%` step-deficit share `5.69%`), while trailing unconstrained greedy regeneration **`B1`** (`98.26`) and the static myopic one-step optimizer **`B3`** (`98.06`). An equal-update-budget **Deep Dyna-Q (`k=5`, `100k` total updates)** variant reaches **`94.98 ± 1.17`** post-hoc on `T1–T5`. All four pre-registered hypotheses (`H1–H4`) missed their original PRD thresholds and are documented as measured outcomes in [reports/report/06_hypotheses.md](reports/report/06_hypotheses.md).

---

## Team Roster

| # | Name | Roll Number |
|---|---|---|
| 01 | Anjney Lawaniya | `2402CS11` |
| 02 | Sanskar Agrawal | `2401CS11` |
| 03 | Mohd Minhaj Uddin | `2401CS39` |
| 04 | Manda Saad | `2401AI28` |
| 05 | Krish Kumar | `2401CS83` |
| 06 | Ravi Kumar | `2401AI51` |

---

## Quick Links for Evaluators

- **Evaluator Guide:** [EVALUATOR_GUIDE.md](EVALUATOR_GUIDE.md) — Complete file map, physics-to-code lookup, test verification, and step-by-step execution tiers.
- **Final Report (Markdown Sources & Builder):** [reports/report/00_front.md](reports/report/00_front.md) through [reports/report/10_references.md](reports/report/10_references.md) · Build HTML/PDF via [scripts/build_report.py](scripts/build_report.py). *(Compiled `final_report.pdf` is built by `scripts/build_report.py` or downloaded from the `v1.0-final` GitHub Release.)*
- **Presentation (Final Deck + Script):** Open [presentation/v6/index.html](presentation/v6/index.html) directly in a browser (`P` Presenter Console, `ESC` 22-slide Overview, `B` Static mode) with [presentation/v6/SCRIPT.md](presentation/v6/SCRIPT.md). *(47-slide technical data deck: [presentation/final/index.html](presentation/final/index.html)).*
- **Key Result Tables (`reports/tables/`):** [test_summary.md](reports/tables/test_summary.md) · [test_metrics.csv](reports/tables/test_metrics.csv) · [dev_summary.md](reports/tables/dev_summary.md) · [e2_test_metrics.csv](reports/tables/e2_test_metrics.csv) · [e2_metrics.csv](reports/tables/e2_metrics.csv) · [e3_wm_gates.csv](reports/tables/e3_wm_gates.csv) · [e3_compounding_error.csv](reports/tables/e3_compounding_error.csv)
- **Generated Figures (`reports/figures/`):** [test_bars.png](reports/figures/test_bars.png) · [dev_bars.png](reports/figures/dev_bars.png) · [e2_sample_efficiency.png](reports/figures/e2_sample_efficiency.png) · [e3_wm_quality.png](reports/figures/e3_wm_quality.png) · [test_timeseries_T3.png](reports/figures/test_timeseries_T3.png) · [test_timeseries_T4.png](reports/figures/test_timeseries_T4.png) · [dev_timeseries_s5010.png](reports/figures/dev_timeseries_s5010.png) · [training_q.png](reports/figures/training_q.png)

---

## High-Level Repository Map

```text
RegenDyna/
├── README.md                 # Project landing page (this file)
├── EVALUATOR_GUIDE.md        # Detailed evaluation, physics map & reproduction manual
├── pyproject.toml            # Package & pytest path config (Python >= 3.11)
├── requirements.txt          # Pinned Python dependencies
├── config/                   # Single source of truth for vehicle, limits, reward, RL & scenarios
├── cycles/                   # Drive cycle CSVs/MATs (WLTP, UDDS, HWFET, NEDC, US06, MIDC, Ghat T3)
├── simulink/                 # MATLAB/Simulink R2026b builder (build_model.m), physics, baselines & eval
├── python/regen/             # Core Python modules (limits, reward, dataset, ensemble WM, DreamEnv, DynaDQN, export)
├── scripts/                  # CLI runners (train_wm, train_agent, ablation, plots, report builder)
├── tests/                    # 30 automated pytest checks (28 pure-Python + 2 MATLAB/Simulink parity)
├── reports/                  # Modular report sections (report/), verified CSV tables (tables/), PNG figures (figures/)
├── presentation/             # Slide decks (v6/ academic-green 22-slide talk, final/ 47-slide technical deck)
└── docs/                     # Locked PRD, literature review PDF, changelog, Viva Q&A & session logs
```

*Note on gitignored / externally hosted binaries:* Raw simulation episode Parquet logs (`data/raw/`, `data/eval/`), trained PyTorch/MAT checkpoints (`runs/`), compiled `simulink/ev_regen.slx`, `reports/demo_T3.mp4`, and pre-built `final_report.pdf` are not stored in git. `ev_regen.slx` is rebuilt locally via `simulink/build_model.m`, and the frozen dataset/checkpoint archives (`data-final.zip`, `models-final.zip`, `demo_T3.mp4`, `final_report.pdf`, verified by `SHA256SUMS.txt`) are hosted on the `v1.0-final` GitHub Release.

---

## Quick Start (5-Minute Check)

1. **Install Python dependencies and run the test suite (`Python >= 3.11`):**
   ```bash
   python -m venv .venv
   # Windows PowerShell: .\.venv\Scripts\Activate.ps1   |   macOS/Linux: source .venv/bin/activate
   pip install -r requirements.txt
   pytest
   ```
   *(Runs 28 unit/integration tests immediately without MATLAB; the 2 MATLAB parity tests auto-skip unless MATLAB R2026b and `tests/fixtures/limits_grid_matlab.csv` are present.)*

2. **Open the presentation and inspect verified results:**
   - Open [presentation/v6/index.html](presentation/v6/index.html) in Chrome or Edge (`P` for speaker notes, `ESC` for grid view, `B` to disable transitions).
   - Check [reports/tables/test_summary.md](reports/tables/test_summary.md) and the figures under `reports/figures/` (for example, [test_bars.png](reports/figures/test_bars.png)).

3. **Inspect or build the MATLAB/Simulink plant (`MATLAB R2026b`):**
   ```matlab
   cd simulink
   build_model()      % Generates and opens simulink/ev_regen.slx from config/*.json & config/reward.yaml
   make_motor_map()   % Checks PMSM efficiency (~92% @ max torque, ~96% peak)
   ```
