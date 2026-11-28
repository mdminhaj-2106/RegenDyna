## 5. Experimental Results (E1–E4)

All evaluation metrics are computed strictly from deterministic MATLAB/Simulink R2026b (`ode3`, 10 ms simulation step, 1 Hz policy hold, Rapid Accelerator) Parquet logs via `python/regen/eval/metrics.py`, `scripts/make_figures.py`, `scripts/update_e2_metrics.py`, and `scripts/make_e3_plots.py` — never from world-model rollouts (PRD §14.1). Because Simulink is deterministic, all reported spreads represent variance across training seeds `{0, 1, 2}` (or across scenarios where noted).

### 5.1 Pre-Test Policy Freeze on the Development Set

Per PRD §9.4 and sprint decision **D-8** (`docs/PRD_CHANGELOG.md`), the final agent was selected exclusively on 20 held-out development scenarios (seeds `5001–5020`, drawn from the training cycle distribution) **before** evaluating any learned agent on the held-out test set `T1–T5`. All RL runs share CQL (`α = 1.0` on `D_real` only, C1/D-1), advantage learning (`α = 0.9`, C4/D-1), and Round-0 frozen normalisation statistics (`norm_stats.json`).

| Policy (Budget = 120 Round-0 eps) | Seed 0 | Seed 1 | Seed 2 | Mean ± std (Dev 5001–5020) | Source |
|---|---:|---:|---:|---:|---|
| B1 max-regen | — | — | — | 89.3 | `reports/tables/dev_summary.md` |
| B3 myopic one-step | — | — | — | 88.8 | `reports/tables/dev_summary.md` |
| **`DQN k=0 + AL` (100k real updates) — FROZEN** | 84.97 | 88.10 | 83.85 | **85.64 ± 2.20** | `reports/tables/e2_metrics.csv` |
| `Dyna k=5 eq + AL` (16.7k real + 83.3k imag = 100k total) | 85.82 | 85.24 | 84.19 | **85.08 ± 0.83** | `reports/tables/e2_metrics.csv` |
| `Dyna k=5 + AL` (PRD: 100k real + 500k imag = 600k total) | 80.13 | 81.89 | 83.78 | **81.93 ± 1.82** | `reports/tables/e2_metrics.csv` |
| B2 rule-based (production-style, ±0.2/s) | — | — | — | 67.4 | `reports/tables/dev_summary.md` |
| B0 friction-only | — | — | — | −3.46 | `reports/tables/dev_summary.md` |

![Development-set comparison across 20 held-out scenarios](../figures/dev_bars.png)

Under the pre-committed dev-only freeze rule (highest 3-seed mean dev return), **`DQN k=0 + AL` (`runs/r0_k0_cql_al0.9_s{0,1,2}`)** was locked and tagged **`m3-policy-frozen`** (`abeffdd`) with median seed 0 as the headline single checkpoint (`qnet_weights.mat` SHA-256 `4dd41833...`). Equalising total gradient updates (`Dyna k=5 eq + AL`, 100k total updates) lifts `k=5` by +3.15 dev points over the 600k-update PRD schedule (`81.93 → 85.08`) and narrows seed spread by 2.6× (`±0.83` vs `±2.20`), confirming the session-9 diagnostic (`k=0 + AL` trained for 600k real updates dropped from `85.6` to `82.9`).

### 5.2 E1 — Main Comparison on the Held-Out Test Set (`T1–T5`)

Immediately after tagging `m3-policy-frozen`, a single evaluation pass was run on all five fixed PRD §9.4 test scenarios (`reports/tables/test_metrics.csv`, `reports/tables/test_summary.md`):
- **T1 (`US06`, rolling, 30 °C, SOC₀ = 0.60):** aggressive high-current braking peaking at `c_chg = 1.47 C`.
- **T2 (`MIDC`, flat, 38 °C, SOC₀ = 0.70):** hot Indian urban/extra-urban driving (AIS-137 `4 × ECE-15 + EUDC-90`; D-7).
- **T3 (`ghat_descent`, −7% avg over 12 km, 30 °C, SOC₀ = 0.85):** sustained downhill braking (889 braking s, ~3.0 kWh recovered) pushing SOC past the `0.90` `f_SOC` derating knee (`0.850 → 0.905`).
- **T4 (`US06`, mixed, 44 °C, SOC₀ = 0.50):** hot aggressive drive driving `T_b` past the `45 °C` over-temperature limit (`44.0 → 45.67 °C`).
- **T5 (`MIDC`, rolling, 8 °C, SOC₀ = 0.50):** cold battery where the stress multiplier `g(T_b)` rises to `2.13`.

| Policy | Mean Return | Seed Returns (s0 / s1 / s2) | `η_rec` | Degradation `D` | Peak `c_chg` [C] | `deficit > 5%` | Max `δ` | Mean `|Δu|` |
|---|---:|---|---:|---:|---:|---:|---:|---:|
| B1 max-regen | **98.26** | — | 83.6% | 11.75 | 0.941 | 6.14% | 13.02% | 0.0000 |
| B3 myopic | **98.06** | — | 83.1% | 11.74 | 0.941 | 6.46% | 13.69% | 0.0027 |
| `Dyna k=5 eq + AL` *(secondary, post-hoc)* | **94.98** | 95.76 / 93.63 / 95.55 (±1.17) | 79.1% | 11.55 | 0.934 | 6.37% | 13.47% | 0.0151 |
| **`DQN k=0 + AL` (frozen headline)** | **92.86** | 96.69 / 88.43 / 93.45 (±4.16) | 76.8% | 11.56 | 0.934 | **5.69%** | **12.73%** | 0.0029 |
| `Dyna k=5 + AL` *(PRD 600k updates)* | **84.20** | 73.44 / 86.97 / 92.20 (±9.69) | 71.2% | 11.20 | 0.895 | 7.62% | 13.20% | 0.0325 |
| B2 rule-based | **78.61** | — | 60.8% | 10.57 | 0.852 | 7.58% | 11.80% | 0.0593 |
| B0 friction-only | **−1.79** | — | 0.0% | 7.42 | 0.000 | 10.60% | 13.90% | 0.0000 |

#### Per-scenario mean test return (`reports/tables/test_metrics.csv`)

| Scenario | `DQN k=0 + AL` (frozen) | `Dyna k=5 eq + AL` | `Dyna k=5 + AL` (PRD) | B3 myopic | B1 max-regen | B2 rule-based | B0 friction |
|---|---:|---:|---:|---:|---:|---:|---:|
| T1 (US06 rolling, 30 °C) | 43.95 | 48.29 | 47.53 | 50.31 | 50.37 | 35.58 | −2.07 |
| T2 (MIDC flat, 38 °C) | 26.21 | 26.21 | 26.21 | 26.21 | 26.21 | 16.28 | −1.19 |
| T3 (ghat −7% 12 km, 30 °C) | 283.20 | 295.63 | 255.08 | 295.84 | 295.84 | 258.85 | −1.75 |
| T4 (US06 mixed, 44 °C) | 90.22 | 81.15 | 76.85 | 91.49 | 91.49 | 62.67 | −2.77 |
| T5 (MIDC rolling, 8 °C) | 20.70 | 23.63 | 15.35 | 26.45 | 27.41 | 19.64 | −1.19 |
| **Mean (T1–T5)** | **92.86** | **94.98** | **84.20** | **98.06** | **98.26** | **78.61** | **−1.79** |

![Held-out test set T1–T5 comparison across all six evaluation metrics](../figures/test_bars.png)

Frozen `DQN k=0 + AL` beats production-style rule-based B2 by **+14.25 return points (+18.1%)**, recovers **+16.0 pp** more braking energy (`76.8%` vs `60.8%`), cuts control chatter by **20×** (`mean |Δu| = 0.0029` vs `0.0593`), and achieves the lowest `deficit > 5%` share of any tested controller (`5.69%`). Neither RL arm exceeds B1/B3 (`98.26` / `98.06`).

### 5.3 E2 — Sample Efficiency Across Data Budgets (`{20, 40, 80, 120}` Episodes)

Trained on nested, policy-stratified Round-0 subsets (`dataset.nested_budgets`, `seed = 0`) with frozen Round-0 `norm_stats.json` and evaluated on both dev (`reports/tables/e2_metrics.csv`) and held-out `T1–T5` (`reports/tables/e2_test_metrics.csv`). `k_eff` records the effective planning ratio after enforcing PRD §10.3 world-model quality gates.

| Budget | Config (`k`, eq) | `k_eff` (s0/s1/s2) | Dev Return (mean ± std) | Test `T1–T5` Return (mean ± std) | Source |
|---:|---|---:|---:|---:|---|
| 20 | `k=0` | 0 / 0 / 0 | 52.93 ± 3.18 | 78.32 ± 0.40 | `e2_metrics.csv`, `e2_test_metrics.csv` |
| 20 | `k=5` (PRD) | 5 / 5 / 5 | 53.48 ± 12.83 | 71.30 ± 2.81 | `e2_metrics.csv`, `e2_test_metrics.csv` |
| 40 | `k=0` | 0 / 0 / 0 | 63.06 ± 4.69 | 84.91 ± 3.79 | `e2_metrics.csv`, `e2_test_metrics.csv` |
| 40 | `k=5` (PRD) | **0 / 0 / 0** *(gate fail)* | 64.22 ± 4.90 | 84.95 ± 2.50 | `e2_metrics.csv`, `e2_test_metrics.csv` |
| 80 | `k=0` | 0 / 0 / 0 | 81.38 ± 1.72 | 92.89 ± 2.20 | `e2_metrics.csv`, `e2_test_metrics.csv` |
| 80 | `k=5` (PRD) | **0** / 5 / 5 | 81.17 ± 1.22 | 88.53 ± 6.66 | `e2_metrics.csv`, `e2_test_metrics.csv` |
| 120 | `k=0` *(frozen)* | 0 / 0 / 0 | 85.64 ± 2.20 | 92.86 ± 4.16 | `e2_metrics.csv`, `e2_test_metrics.csv` |
| 120 | `k=5` (PRD, 600k) | 5 / 5 / 5 | 81.93 ± 1.82 | 84.20 ± 9.68 | `e2_metrics.csv`, `e2_test_metrics.csv` |
| 120 | `k=5` (equal-budget, 100k) | 5 / 5 / 5 | 85.08 ± 0.83 | 94.98 ± 1.17 | `e2_metrics.csv`, `e2_test_metrics.csv` |

![Sample-efficiency curve across nested Round-0 budgets on held-out T1–T5 and dev](../figures/e2_sample_efficiency.png)

Model-free `DQN k=0 + AL` rises monotonically from 20 → 80 episodes on both dev (`52.93 → 63.06 → 81.38 → 85.64`) and test (`78.32 → 84.91 → 92.89 → 92.86`), saturating on `T1–T5` by 80 episodes. At 20 episodes, all three `k=5` seeds clear the noisy 2-episode validation gate (`k_eff = 5`), yet 600k updates with an under-constrained world model reduce held-out test return by `−9.0%` (`71.30` vs `78.32`) and widen dev spread (`±12.83` vs `±3.18`). At 40 episodes, all three `k=5` seeds fail the one-step `R² ≥ 0.95` gate (`k_eff = 0`), collapsing to `k=0` (`84.95 ± 2.50` vs `84.91 ± 3.79` on `T1–T5`). At 80 episodes seed 0, `b80_k5_s0` fails `r2_Erec` (`0.9437 < 0.95`), auto-disables planning (`k_eff = 0`), and reproduces `b80_k0_s0` bit-for-bit (`82.29` dev / `94.20` test).

### 5.4 E3 — World-Model Quality, Compounding Error, and Calibration

Evaluated on episode-level 10% validation splits (`reports/tables/e3_wm_gates.csv`, `reports/tables/e3_compounding_error.csv`):

![World-model compounding error, post-hoc calibration z-spreads, and gate reliability across budgets](../figures/e3_wm_quality.png)

- **Full Round-0 (120 eps, 12 val eps):** All 3 seeds pass all six PRD §10.3 gates (`r2_dSOC = 0.9943–0.9999`, `r2_dTb = 0.9803–0.9989`, `r2_Erec = 0.9684–0.9991`; 20-step `soc_mae = 5.4×10⁻⁵–7.2×10⁻⁵` vs `< 5×10⁻³`; 20-step `tb_mae = 0.0009–0.0024 K` vs `< 0.5 K`; 2σ coverage `93.8%–96.9%` within `[90%, 98%]`).
- **Compounding error (`h = 1..30` s, true `t₀ + h` state, 3 seeds):** Open-loop MAE grows smoothly yet stays more than **100× below** the 20-step gates even at `h = 30 s`: `h = 1 s` (`0.000000` SOC / `0.00004 K`), `h = 10 s` (`0.000004` / `0.00039 K`), `h = 20 s` (`0.000008` / `0.00092 K`), `h = 30 s` (`0.000014` / `0.00150 K`).
- **Post-hoc width calibration (D-3):** Deterministic Simulink transitions caused raw Gaussian NLL sigmas to run 2–4× too wide (99.7% raw 2σ coverage > 98% ceiling). Train-split moment matching (`fit_sigma_scale`, factors `0.11–0.60`) brings 2σ validation coverage into `[90%, 98%]`, while per-output validation z-score standard deviations remain slightly non-unit (`dSOC`: `0.38–0.78`, `dT_b`: `0.74–1.42`, `E_rec`: `0.78–1.46`; `e3_wm_gates.csv`).

### 5.5 E4 — Behaviour Analysis on `T3` (Ghat Descent) and `T4` (Hot US06)

Full-episode Simulink traces (`reports/figures/test_timeseries_T3.png`, `reports/figures/test_timeseries_T4.png`, animated in the 3-minute demo video `reports/demo_T3.mp4` and interactive deck data `presentation/final/test_replay.js`):

![Full-episode behaviour comparison on T3 ghat descent](../figures/test_timeseries_T3.png)

- **T3 (12 km −7% ghat descent, 30 °C, SOC₀ = 0.85):** Across 12 hairpins, battery SOC rises from `0.850` to `0.905`, crossing the `0.90` `f_SOC` derating knee near `t ≈ 1100 s`. Frozen `DQN k=0 + AL` seed 0 closely tracks B1/B3 (`295.80` vs `295.84`, `3020.5 Wh`, `mean u = 0.992`), dipping to `u = 0.6` only briefly at three stop-and-go hairpins. The 12.6-point mean gap on T3 (`283.20` vs `295.84`) comes from seed-to-seed conservatism (`seed 1 = 264.55`, `2705 Wh`, `mean u = 0.905`; `seed 2 = 289.25`, `2944 Wh`). All three seeds of `Dyna k=5 eq + AL` hold `295.23–295.84` (`mean 295.63`).

![Full-episode behaviour comparison on T4 hot US06 mixed](../figures/test_timeseries_T4.png)

- **T4 (US06 mixed, 44 °C, SOC₀ = 0.50):** High-current US06 braking drives `T_b` across the `45 °C` penalty threshold at `t ≈ 340 s`, peaking at `45.67 °C`. Frozen `DQN k=0 + AL` stays within `1.27` points of B3 (`90.22` vs `91.49`, beating B2 `62.67` by `+27.55` points); seed 0's small gap (`88.93`) stems from a single conservative drop to `u = 0` near `t ≈ 555 s`, while seed 2 reaches `91.50`.
