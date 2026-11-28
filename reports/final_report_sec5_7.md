<!-- Drafted by [minhaj-agent] on branch minhaj/report.
     Sections 5, 6, and 7 of reports/final_report.md.
     Every number below is read strictly from reports/tables/*.csv and config/*.json|yaml.
     No hand-invented figures. Pending cells await e2-runs-saad (b20/b40 k=5). -->

## 5. Experimental Results (E1–E4)

All evaluation metrics are computed strictly from deterministic MATLAB/Simulink R2026b (`ode3`, 10 ms step, 1 Hz policy hold, Rapid Accelerator) logs using `python/regen/eval/metrics.py` and `scripts/make_figures.py` — never from world-model rollouts (PRD §14.1). Variance reflects training seeds `{0, 1, 2}` only.

### 5.1 Policy Freeze on the Development Set (Pre-Test Selection)

Per PRD §9.4 and sprint decision **D-8** (`docs/PRD_CHANGELOG.md`), the final agent was selected strictly on 20 held-out development scenarios (seeds `5001–5020`, drawn from the training cycle distribution) **prior** to evaluating any learned policy on the test set `T1–T5`. All runs use CQL (`α = 1.0` on `D_real` only, C1/D-1), advantage learning (`α = 0.9`, C4/D-1), and Round-0 frozen normalisation statistics (`norm_stats.json`).

| Policy (Budget = 120 Round-0 eps) | Seed 0 | Seed 1 | Seed 2 | Mean ± std (Dev 5001–5020) | Source |
|---|---:|---:|---:|---:|---|
| B1 max-regen | — | — | — | 89.3 | `reports/tables/dev_summary.md` |
| B3 myopic one-step | — | — | — | 88.8 | `reports/tables/dev_summary.md` |
| **`DQN k=0 + AL` (100k real updates) — FROZEN** | 84.97 | 88.10 | 83.85 | **85.64 ± 2.20** | `reports/tables/e2_metrics.csv` |
| `Dyna k=5 eq + AL` (16.7k real + 83.3k imag = 100k total) | 85.82 | 85.24 | 84.19 | **85.08 ± 0.83** | `reports/tables/e2_metrics.csv` |
| `Dyna k=5 + AL` (PRD: 100k real + 500k imag = 600k total) | 80.13 | 81.89 | 83.78 | **81.93 ± 1.82** | `reports/tables/e2_metrics.csv` |
| B2 rule-based (production-style, ±0.2/s) | — | — | — | 67.4 | `reports/tables/dev_summary.md` |
| B0 friction-only | — | — | — | −3.46 | `reports/tables/dev_summary.md` |

Under the pre-committed dev-only freeze rule (highest 3-seed mean dev return), **`DQN k=0 + AL` (`runs/r0_k0_cql_al0.9_s{0,1,2}`)** was locked and tagged as `m3-policy-frozen` (`abeffdd`) with median seed 0 as the single headline checkpoint (`qnet_weights.mat` SHA-256 `4dd41833...`). Equalising total gradient updates (`Dyna k=5 eq + AL`, 100k total updates) lifts `k=5` by +3.15 dev points over the 600k-update PRD schedule (`81.93 → 85.08`) and reduces seed spread by 2.6× (`±0.83` vs `±2.20`), confirming that the earlier 3.7-point planning deficit was primarily a 6× over-training confound rather than harmful imagined rollouts (see also the 600k real-update diagnostic for `k=0 + AL` at 82.9 in `docs/STATUS.md`).

### 5.2 E1 — Main Comparison on Held-Out Test Set (`T1–T5`)

After tagging `m3-policy-frozen`, one pass was executed on the five held-out test scenarios (`T1–T5`, `reports/tables/test_metrics.csv`, `reports/tables/test_summary.md`, `reports/figures/test_bars.png`):
- **T1 (`US06`, rolling, 30 °C, SOC₀ = 0.60):** aggressive braking reaching peak `c_chg = 1.47 C`.
- **T2 (`MIDC`, flat, 38 °C, SOC₀ = 0.70):** hot Indian urban/extra-urban driving (AIS-137 `4 × ECE-15 + EUDC-90`; D-7).
- **T3 (`ghat_descent`, −7% avg over 12 km, 30 °C, SOC₀ = 0.85):** sustained downhill braking (889 braking s, ~3.0 kWh recovered) driving SOC past the `0.90` `f_SOC` derating knee (`0.850 → 0.905`).
- **T4 (`US06`, mixed, 44 °C, SOC₀ = 0.50):** hot aggressive cycle pushing `T_b` past the `45 °C` over-temperature penalty (`44.0 → 45.67 °C`).
- **T5 (`MIDC`, rolling, 8 °C, SOC₀ = 0.50):** cold battery where the stress multiplier `g(T_b)` is elevated (`g(8 °C) = 2.13`).

#### Aggregate metrics across `T1–T5` (mean ± std across scenarios & 3 training seeds; `reports/tables/test_metrics.csv`)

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

**Key E1 observations:**
1. **Substantial gain over production-style rule-based blending (B2):** The frozen `DQN k=0 + AL` agent outperforms B2 by **+14.25 return points (+18.1%)** on unseen test scenarios (`92.86` vs `78.61`), recovering **+16.0 pp** more braking energy (`76.8%` vs `60.8%`) with **20× smoother** control (`mean |Δu| = 0.0029` vs `0.0593`).
2. **No agent beats B1/B3 under the locked physics and reward:** On this 40 kWh pack, `C_th = 45 kJ/K` limits thermal excursion during a single 10–23 min drive (`ΔT_b < 1.7 °C` on T4; `ΔT_b < 1.0 °C` on T3), so B3 myopic closely tracks B1 (`98.06` vs `98.26`), leaving almost no long-horizon thermal advantage for RL to exploit over greedy one-step optimisation (Risk R5 realised).
3. **Post-hoc observation on planning under equal gradient budget:** Although the frozen dev-selected policy (`DQN k=0 + AL`) stands without re-selection, the equal-budget planning arm (`Dyna k=5 eq + AL`) generalised more consistently to `T1–T5` (`94.98 ± 1.17` vs `92.86 ± 4.16`, 3.5× lower seed spread, matching B1/B3 on T3 at `295.63` vs `295.84` and beating the 600k-update PRD `k=5` arm by `+10.78` points).

### 5.3 E2 — Sample Efficiency Curve (`{20, 40, 80, 120}` Episodes, `k ∈ {0, 5}`)

Trained on nested, policy-stratified Round-0 subsets (`dataset.nested_budgets`, `seed = 0`, frozen Round-0 `norm_stats.json`, CQL + AL `0.9`), evaluated on both dev (`reports/tables/e2_metrics.csv`) and held-out `T1–T5` (`reports/tables/e2_test_metrics.csv`). Effective planning ratio `k_eff` reflects the locked PRD §10.3 quality gates (auto-disabling planning to `k_eff = 0` whenever any gate fails).

| Budget | Config (`k`, eq) | `k_eff` (s0/s1/s2) | Dev Return (mean ± std) | Test `T1–T5` Return (mean ± std) | Source |
|---:|---|---:|---:|---:|---|
| 20 | `k=0` | 0 / 0 / 0 | 52.93 ± 3.18 | 78.32 ± 0.40 | `e2_metrics.csv`, `e2_test_metrics.csv` |
| 20 | `k=5` (PRD) | 5 / 5 / 5 | `[PENDING: e2-runs-saad]` | `[PENDING: e2-runs-saad]` | `e2_metrics.csv`, `e2_test_metrics.csv` |
| 40 | `k=0` | 0 / 0 / 0 | 63.06 ± 4.69 | 84.91 ± 3.79 | `e2_metrics.csv`, `e2_test_metrics.csv` |
| 40 | `k=5` (PRD) | **0 / 0 / 0** *(gate fail)* | `[PENDING: e2-runs-saad]` | `[PENDING: e2-runs-saad]` | `e2_metrics.csv`, `e2_test_metrics.csv` |
| 80 | `k=0` | 0 / 0 / 0 | 81.38 ± 1.72 | 92.89 ± 2.20 | `e2_metrics.csv`, `e2_test_metrics.csv` |
| 80 | `k=5` (PRD) | **0** / 5 / 5 | 81.17 ± 1.22 | 88.53 ± 6.66 | `e2_metrics.csv`, `e2_test_metrics.csv` |
| 120 | `k=0` *(frozen)* | 0 / 0 / 0 | 85.64 ± 2.20 | 92.86 ± 4.16 | `e2_metrics.csv`, `e2_test_metrics.csv` |
| 120 | `k=5` (PRD, 600k) | 5 / 5 / 5 | 81.93 ± 1.82 | 84.20 ± 9.69 | `e2_metrics.csv`, `e2_test_metrics.csv` |
| 120 | `k=5` (equal-budget, 100k) | 5 / 5 / 5 | 85.08 ± 0.83 | 94.98 ± 1.17 | `e2_metrics.csv`, `e2_test_metrics.csv` |

Model-free `DQN k=0 + AL` scales monotonically from 20 → 80 episodes on both dev (`52.93 → 63.06 → 81.38 → 85.64`) and test (`78.32 → 84.91 → 92.89 → 92.86`), saturating near 80 episodes on `T1–T5`. Crucially, **world-model gate reliability** becomes the dominant bottleneck in the low-data regime where H1 most needs planning: at 40 episodes, all three seeds fail the one-step `R² ≥ 0.95` gate (`k_eff = 0`), reducing `k=5` to `k=0` by mechanism; at 80 episodes, seed 0 fails `r2_Erec = 0.9437` (`k_eff = 0`, reproducing `b80_k0_s0` bit-for-bit at `82.29` dev / `94.20` test).

### 5.4 E3 — World-Model Quality, Compounding Error, and Calibration

Evaluated on episode-level 10% validation splits (`reports/tables/e3_wm_gates.csv`, `reports/tables/e3_compounding_error.csv`, `reports/figures/e3_wm_quality.png`):

- **Full Round-0 (120 eps, 12 val eps, 3 seeds):** All 3 seeds pass all six PRD §10.3 gates (`r2_dSOC = 0.9943–0.9999`, `r2_dTb = 0.9803–0.9989`, `r2_Erec = 0.9684–0.9991`; 20-step `soc_mae = 5.4×10⁻⁵–7.2×10⁻⁵` vs `< 5×10⁻³` gate; 20-step `tb_mae = 0.0009–0.0024 K` vs `< 0.5 K` gate; 2σ coverage `93.8%–96.9%` within `[90%, 98%]`).
- **Compounding error (`h = 1..30` s, true `t₀ + h` state, 3 Round-0 seeds):** Open-loop error grows smoothly and remains more than **two orders of magnitude below** the 20-step gates even at `h = 30 s`:
  - `h = 1 s`: SOC MAE `0.000000`, `T_b` MAE `0.00004 K`
  - `h = 10 s`: SOC MAE `0.000004`, `T_b` MAE `0.00039 K`
  - `h = 20 s`: SOC MAE `0.000008`, `T_b` MAE `0.00092 K`
  - `h = 30 s`: SOC MAE `0.000014`, `T_b` MAE `0.00150 K`
- **Post-hoc width calibration transparency (D-3):** Because Simulink physics is deterministic, raw Gaussian NLL variance heads over-estimated predictive spread (~2–4× too wide, giving 99.7% raw 2σ coverage above the 98% ceiling even after lowering `min_logvar_init` from −10 to −20). Applying train-split moment-matching (`fit_sigma_scale`, scaling factors `0.11–0.60` across outputs) brings overall 2σ validation coverage to `93.8%–96.9%`, while per-output validation z-score standard deviations remain slightly non-unit (`dSOC`: `0.38–0.78`, `dT_b`: `0.74–1.42`, `E_rec`: `0.78–1.46`; `e3_wm_gates.csv`).
- **Budget sensitivity:** At 20 episodes, 10% validation yields only 2 validation episodes, making the 3/3 gate pass noisy (`R² > 0.984`); at 40 episodes (4 val eps), harder thermal/braking episodes enter validation and `0/3` seeds clear `R² ≥ 0.95` (`r2_Erec = 0.874–0.952`, `r2_dTb = 0.912–0.970`).

### 5.5 E4 — Behaviour Analysis on `T3` (Ghat Descent) and `T4` (Hot US06)

Full-episode telemetry plots (`reports/figures/test_timeseries_T3.png`, `reports/figures/test_timeseries_T4.png`, animated in `reports/demo_T3.mp4` and interactive deck data `presentation/final/test_replay.js`):

- **T3 (12 km −7% ghat descent, 30 °C, SOC₀ = 0.85):** Across the 12 hairpins, the battery climbs from `SOC = 0.850` to `0.905`, crossing the `0.90` `f_SOC` derating knee around `t ≈ 1100 s`. Frozen `DQN k=0 + AL` seed 0 tracks B1/B3 closely (`295.80` vs `295.84`, `3020.5 Wh`, `mean u = 0.992`), dipping briefly to `u = 0.6` only at three stop-and-go hairpins. The 12.6-point mean gap on T3 (`283.20` vs `295.84`) arises from seed-to-seed conservatism (`seed 1 = 264.55`, `2705 Wh`, `mean u = 0.905`; `seed 2 = 289.25`, `2944 Wh`). By contrast, all three seeds of `Dyna k=5 eq + AL` hold `295.23–295.84` on T3 (`mean 295.63`).
- **T4 (US06 mixed, 44 °C, SOC₀ = 0.50):** High-current US06 braking pushes `T_b` past the `45 °C` penalty threshold at `t ≈ 340 s`, reaching `45.67 °C`. Frozen `DQN k=0 + AL` tracks B3 within `1.27` points (`90.22` vs `91.49`, beating B2 `62.67` by `+27.55` points); seed 0's slight shortfall (`88.93`) stems from a single conservative `u = 0` drop around `t ≈ 555 s`, while seed 2 slightly exceeds B3 (`91.50` vs `91.49`).

---

## 6. Hypothesis Verdicts (H1–H4)

Evaluated strictly against the locked PRD §4.3 thresholds; every measured miss is reported as a miss.

| ID | PRD Criterion | Measured Result | Verdict | Root Cause / Interpretation |
|---|---|---|---|---|
| **H1** | `k=5` gives ≥ 10% higher **test** return than `k=0` at 20 and 40 real episodes | At 40 eps: **0/3 seeds passed WM gates (`k_eff = 0`) → 0% gain by mechanism**; at 20 eps: `[PENDING: e2-runs-saad]`; at 120 eps: PRD `k=5` `84.20` vs `k=0` `92.86` (−9.3%), equal-budget `k=5` `94.98` (+2.3%, 3.5× lower seed std) | **MISS** *(at 40 eps by gate mechanism; 20 eps pending final drop)* | Two distinct mechanisms: (1) PRD §10.3 R² gates shut off planning at 40 eps (`k_eff = 0`), and (2) PRD's 600k vs 100k update schedule over-trains fixed data under CQL + AL; equalising total gradient updates recovers +10.8 test pts (`84.20 → 94.98`). |
| **H2** | Final agent ≥ B3 overall on `T1–T5` and strictly better on `T3` & `T4` | Frozen `DQN k=0 + AL`: overall `92.86` vs B3 `98.06` (−5.3%); T3 `283.20` vs `295.84`; T4 `90.22` vs `91.49` | **MISS** | Risk R5: with `C_th = 45 kJ/K` over single 10–23 min drives, `T_b` rises < 1.7 °C so myopic B3 is nearly identical to B1 (`98.06` vs `98.26`), leaving minimal look-ahead margin. Agent still beats production-style B2 (`78.61`) by +18.1%. |
| **H3** | Compared with B1, degradation `D` ≥ 15% lower with `η_rec` drop ≤ 5 pp | Frozen `DQN k=0 + AL`: `D` −1.6% (`11.56` vs `11.75`), `η_rec` −6.8 pp (`76.8%` vs `83.6%`) | **MISS** | Most `D` comes from traction discharge + unavoidable braking current; under the locked reward weights, reducing `D` by 15% requires sacrificing far more energy than the locked stress term rewards (even friction-only B0 only reduces `D` by 36.8% while losing 100% of regen). |
| **H4** | Torque deficit `δ > 5%` in `< 0.5%` of braking steps, and worst-case `max δ < 15%` | Frozen `DQN k=0 + AL`: `δ > 5%` = **5.69%** (fail); `max δ` = **12.73% < 15%** (pass) | **MEASURED MISS** (D-4; worst-case sub-clause PASS) | Physical actuator floor: the 0.15 s first-order hydraulic friction lag causes transient onset shortfall under *every* controller (friction-only B0 hits 10.60%, B1 6.14%, B3 6.46%). The frozen agent achieves the **lowest** `δ > 5%` rate of any tested controller. |

---

## 7. Limitations

1. **Thermal capacitance & single-episode horizon (Risk R5):** With `C_th = 45 kJ/K` and `hA = 25 W/K`, battery temperature changes by `< 1.7 °C` even on hot `US06` (T4) and `< 1.0 °C` on the 12 km ghat descent (T3). Multi-cycle or fast-charge-preheated scenarios would create a stronger sequential thermal trade-off where look-ahead RL can strictly separate from myopic B3.
2. **World-model gate reliability at low episode counts:** At 20–40 episodes, an episode-level 10% validation split contains only 2–4 episodes, causing high-variance R² estimates that either noisily pass (20 eps) or disable planning entirely (40 eps, `0/3` seeds).
3. **Post-hoc variance calibration (D-3):** Deterministic Simulink transitions violate the homoscedastic/aleatoric noise assumptions of Gaussian NLL ensembles; raw predictive sigmas are 2–4× too wide, requiring train-split `fit_sigma_scale` recalibration to enter the 90–98% 2σ band.
4. **Actuator-lag floor on H4 (D-4):** The 0.15 s hydraulic friction lag produces >5% onset deficits on 5.7–10.6% of braking seconds regardless of regen policy, making the PRD's 0.5% threshold physically unreachable without predictive friction pre-fill.
5. **Drive-cycle coverage (D-5, D-7):** `JC08` was dropped from training (four training cycles used: WLTP Class 3, UDDS, HWFET, NEDC), and AIS-137 `MIDC` shares its 0–780 s ECE-15 urban prefix with training `NEDC` (T1, T3, and T4 remain strictly unseen speed traces).
6. **Offline-only Round 0 & unrun Round 2 (D-6):** Because Round-1 refresh pre-AL did not improve dev return and time was bounded, the final frozen policy uses Round-0 data only; online refresh rounds with advantage learning and equal-budget planning remain future work.
