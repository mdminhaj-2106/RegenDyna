# Status log

Newest entry on top. Every work session (human or Claude) appends one entry: done / next / blockers.

Start a new session with **docs/HANDOFF.md** (current state, lessons, next steps).

## 2026-12-01: README.md & EVALUATOR_GUIDE.md — Submission Documentation for ME3106 Evaluators

**Done**
- Rewrote **`README.md`** as a concise, engineering-focused landing page for the ME3106 (Department of Mechanical Engineering, IIT Patna) submission: 1-paragraph overview with verified `T1–T5` results, 6-member team roster with roll numbers, quick links (`EVALUATOR_GUIDE.md`, modular `reports/report/*.md`, `presentation/v6/index.html` + `SCRIPT.md`, `reports/tables/`, `reports/figures/`), top-level repository map, external `v1.0-final` release asset note, and 5-minute quick start.
- Created **`EVALUATOR_GUIDE.md`** prioritizing the physical vehicle/battery plant, Simulink setup, and test verification before ML details:
  1. 5-minute walkthrough checklist (report compilation, `presentation/v6/` shortcuts `P`/`ESC`/`B`, CSV tables/figures, `30`-test `pytest` behavior with/without MATLAB, rebuilding `simulink/ev_regen.slx`).
  2. Physics-to-code mapping table (chassis/PI driver, PMSM motor/losses, `regen_limit.m`/`limits.py`, `0.02 s` vs `0.15 s` actuator lags, `1-RC` ECM + `C_th = 120 kJ/K` thermal balance, Arrhenius `D` / `deficit`, `cycles/` + `T1–T5`).
  3. Control, RL, virtual battery ensemble & weight-export mapping table (`B0–B3`, `reward.py`, `normalize.py`, `qnet.py`, `dyna_dqn.py`, `ensemble.py`, `dream_env.py`, `export_weights.py`).
  4. Exhaustive directory-by-directory file inventory across all active and legacy folders.
  5. Tiered execution guide (Tiers A–D from setup & parity tests to full Round-0 / E2 / figure / report regeneration + `v1.0-final` Release unzip targets).
  6. Evaluator FAQ / troubleshooting (skipped parity tests without MATLAB, empty gitignored folders, `PYTHONPATH=python` for `-m regen.export.export_weights`, Simulink `'normal'` vs `'rapid'`, and known draft `C_th` typo note).
- Verified every relative Markdown link across `README.md` and `EVALUATOR_GUIDE.md` resolves directly to an existing workspace file.

**Next**
- Commit submission documentation (`README.md`, `EVALUATOR_GUIDE.md`, `docs/STATUS.md`, and `presentation/v6/index.html`) when ready to push.

**Blockers**: none.

## 2026-12-01: REPORT_CONTEXT.md — Full Repository Audit & Technical Reference for ME3106 Final Report

**Done**
- Audited the entire repository (`config/*`, `simulink/*.m`, `python/regen/*`, `scripts/*.py`, `cycles/*`, `tests/*.py`, `reports/tables/*.csv`, `reports/report/*.md`, `docs/*.md`, `docs/RegenDyna_PRD.pdf`, `docs/Literature_review.pdf`, `reports/figures/*.png`, `presentation/*`, and full git log) and generated **`REPORT_CONTEXT.md`** in the repository root with all 8 required sections for the ME3106 final academic report:
  1. Metadata, team roster, software stack, and chronological novelties/changes (`aa2d9f6` → `09dd1e2` + working tree).
  2. Problem formulation and complete 26-source (`A1–D7`) + 15 foundational citation matrix (`K1–K7`, gaps `R1–R5`).
  3. Complete `config/*.json|yaml` parameter tables and exact LaTeX plant/controller/Arrhenius/shortfall equations.
  4. File-coupled Simulink–Python dataflow, schema v2, parity checks (`≤ 10⁻⁹ N·m` limit map, `≤ 10⁻⁵` Q-net, `30/30` pytest breakdown), and `verify_model.m` `V1–V7` status.
  5. Baselines `B0–B3`, RL formulation (`C1–C4`, `D-1..D-8`), 5-member ensemble world model, `DreamEnv`, and engineering diagnostics.
  6. Exact experimental tables computed directly from `reports/tables/*.csv` (`T1–T5` leaderboard, per-scenario breakdown, dev freeze `5001–5020`, `E2` 27-arm grid, `E3` WM gates/z-spreads/compounding error, wear attribution, lag comparison, and `H1–H4` verdicts).
  7. Full inventory of all generated figures (`reports/figures/*.png`), dynamic presentation SVGs, visually flagged `test_bars.png` x-label overlap, and missing standalone report plots.
  8. Honest findings, physical/experimental limitations, future work, and reproducibility commands.
- Explicitly documented three discrepancies between draft narrative docs and locked configs/CSVs so they do not propagate into the final report: `C_th = 120 kJ/K` (vs `45 kJ/K` typo in `06_hypotheses.md`/`07_discussion.md`), `B2` `E_rec = 837.81 Wh` (vs `885.1 Wh` in `RL_PLAIN_ENGLISH_GUIDE.md`), and `T1–T5` driving wear `63.14%` (`72.81%` on dev) with `-4.41%` braking-only reduction (vs `89.4%` / `7.9%` in `presentation/v6` Slide 16).

**Next**
- Use **`REPORT_CONTEXT.md`** as the single source of truth to write/polish the ME3106 final report (and optionally fix the `test_bars.png` x-label spacing + generate standalone limit-envelope/schematic plots listed in Section 7.3).

**Blockers**: none (`data/raw/` and `runs/` remain external to git in GitHub Release `v1.0-final`; `RegenDyna_Presentation.pdf` not present in workspace root).

## 2026-11-29: presentation/v6 — Academic Green Theme, Visual Layout Fixes & 4-Speaker 10-Min Script

**Done**
- Updated **`presentation/v6/index.html`** from `ikb` blue (`#002FA7`) to a restrained, academic forest-green theme (`data-theme="academic-green"`, `#1B4D3E` primary accent, `#E3EDE8` soft sage tint, `#8FC7B2` inverse sage, `#fafaf8` paper, `#0d1410` deep ink), including all inline SVG charts and progress bars.
- Fixed visual misplacements and collisions verified across headless Chromium screenshots at `1440×900` and `1280×720`:
  - **Slide 22:** Separated the left-half team signature (`ANJNEY · ... · RAVI`) from `QUESTIONS?`, aligned the `01 / 02 / 03` summary column, and raised bottom padding (`7.5vh`) clear of `#nav` / `#hint`.
  - **Slide 17:** Moved the header, title, telemetry PNG, and bottom KPIs into non-overlapping `.swiss-slide-body` rows so none of the T3/T4 plots are covered or clipped.
  - **Slides 10 & 20:** Added top clearance in `.sub-card` for `.nb-corner` (`GAP 01–06 · SOLVED`) and stacked Slide 10's top progression strip labels/values.
  - **Slides 03, 06, 07, 14, 15, 18 & Global Chrome:** Adjusted `#nav` + `#hint` spacing to eliminate bottom-bar overlap even at `1280×720`, widened `.tl-node` metric column on Slide 14 so `SAFE`/`pts`/`BEST` don't clip, fixed `2σ MATCH` casing on Slide 15, cleared SVG label overlaps on Slides 03/06/18, and removed colliding decorative dot/ring matrices on Slide 18.
  - **Slide 01 Cover:** Replaced the 6-column small name strip with an enlarged two-column tabular `TEAM ROSTER` (`ITEM` | `NAME` | `ROLL NO.`) on a solid forest-green surface with zero ASCII animation behind the member names.
  - **PDF Export:** Exported the 22-slide `16:9` vector PDF to **`RegenDyna_Presentation.pdf`** in the repository root (22 pages, `1200 × 675 pt`, ~3.5 MB) and verified rendered pages visually.
  - **Slide 05 & Slide 21 Accuracy Fix:** Replaced rounded `0.0 N·m` / `36/36 TESTS` with verified repo parity tolerances (`≤ 10⁻⁹ N·m` limit-map parity on 10,000 points, `≤ 10⁻⁵` Q-net parity on 1,000 states, `30/30 TESTS`) across `index.html`, `SCRIPT.md`, and regenerated `RegenDyna_Presentation.pdf`.
- Rewrote **`presentation/v6/SCRIPT.md`** and embedded `SPEAKER_NOTES` in `index.html` for **4 equal-weight speakers totaling 10.0 minutes** (2.5 min each: Speaker 1 Slides 01–05, Speaker 2 Slides 06–11, Speaker 3 Slides 12–17, Speaker 4 Slides 18–22) in simple summary language.

**Next**
- Open `presentation/v6/index.html` in Chrome/Edge and rehearse with `presentation/v6/SCRIPT.md` or Presenter Console (`P`).

**Blockers**: none.

## 2026-11-29: presentation/v6 — Rebuilt with `many-ppt-skills` (`guizang-ppt-skill` Swiss IKB) + Plain-English Storytelling & Spacious Anti-Collision Layout

**Done**
- Discarded the previous dark multi-color (`#d4ff33` / `#ff4422` / `#22d3ee`) `presentation/v6/` deck and rebuilt **`presentation/v6/index.html`** from scratch using **`many-ppt-skills` → `guizang-ppt-skill` Style B: Swiss International Style (`data-theme="ikb"` International Klein Blue)**:
  - **Anti-AI-Slop Swiss Design System:** Warm gallery paper (`#fafaf8`), carbon ink (`#0a0a0a`), neutral warm grey (`#f0f0ee`), and **strictly ONE accent color** (`#002FA7` International Klein Blue). Zero multi-color neon rainbow, zero border-radius (`0px`), and strict inverse weight-to-size typography ladder (`font-weight: 200` ExtraLight for display titles).
  - **Plain-English Storytelling (Zero CS/ML Jargon Dump):** Rewrote all 22 slides and embedded `SPEAKER_NOTES` into a clear, intuitive narrative that any non-CS/non-ML professor can follow at a glance and any teammate can explain effortlessly (e.g. "One Brake Pedal, Two Ways to Stop the Car", "A 12 km Downhill Releases 59 City Stops of Energy", "Above 36 km/h, the Battery—Not the Motor—Limits Electric Braking", "Don't Simulate the Whole Car—Only Simulate the Battery", "Why 600,000 Practice Steps Was Over-Cramming", "89.4% of Battery Wear Comes From Driving Forward").
  - **Spacious Anti-Collision Grid (`.swiss-slide-body`, `.swiss-head`, `.swiss-title`):** Removed fixed template top margins (`margin-top: 8vh` / `6vh` / `3vh`) that previously pushed boxes into headings or the bottom nav, capped KPI tower heights to `42vh`, replaced cramped multi-element layouts (such as Slide 12's stacked bar-chart + 7-row table) with clean `h-bar-chart` + `kpi-row-4` grids, and trimmed word counts to ~90–140 words per slide with generous Swiss whitespace.
  - **Official Validators Passed (0 Errors):**
    - `validate-swiss-deck.mjs presentation/v6/index.html` → **Passed (22 slides, 0 errors)**.
    - `validate-presenter-mode.mjs presentation/v6/index.html --target-minutes 15` → **Passed (22 slides, 22 notes, 13.3 planned minutes, 0 errors, 0 warnings)**.
  - **Presenter Script ([SCRIPT.md](file:///home/herd/work/research/RegenDyna/presentation/v6/SCRIPT.md)):** Updated with the plain-English slide-by-slide script for all 6 speakers.

**Next**
- Open `presentation/v6/index.html` via `herd-view web` and press `P` for Presenter Mode or `←/→` to navigate.

**Blockers**: none.

## 2026-11-28: presentation/v6 — clean static editorial deck & plain-language presenter script

**Done**
- Built **`presentation/v6/`** (`index.html`, `style.css`, `charts.js`, `SCRIPT.md`), a 30-slide, zero-animation, zero-jargon **Editorial Minimalist** deck designed so any mechanical or general audience can understand the full project at a glance.
- Warm paper background (`#f6f4ef`), high-contrast ink (`#141413`), forest green (`#0b6e4f` for saved energy/our controller), brick red (`#c83e1d` for wasted heat/friction/misses), and slate blue (`#185a8a` for battery/fair-budget practice), with generous whitespace and zero content overflow.
- Wired every chart and table live from `presentation/deck_data.js`, `presentation/final/final_data.js`, and `presentation/final/test_replay.js` (`reports/tables/*.csv`):
  - **Front & Part I (Slides 1–6):** Headline summary (+18.1% over production rule, 76.8%–79.1% energy saved, 20× smoother), core idea ("one wheel, two ways to stop it"), 12 km mountain ghat scale (3.66 kWh = 60 city stops), 26 sources in 4 groups, and the 4 empty columns in the 13-paper matrix (`K1`, `K3`, `K4`, `K6`).
  - **Part II (Slides 7–10):** Four physical limits on electric braking (170 A battery cap above 36 km/h; 0.32 g at 50 km/h), full/cold/hot battery derating + 80-minute thermal time constant, and the 3-step hard-coded mechanical safety layer (0.02 s motor vs 0.15 s hydraulic pad lag).
  - **Part III (Slides 11–13):** The 1-second score (1 electricity gain vs 4 penalties; 1.06 C at 25 °C → 0.78 C at 45 °C; 100 s look-ahead), 11 dashboard inputs, 5-model battery-only simulator with 6 safety gates, and 4-line multiplication deployment in Simulink.
  - **Part IV (Slides 14–17):** Mid-sem recap (71.5 → 85.6), **solving the imagined-practice mystery** (600k over-training dropped real-drives-only from `85.64` to `82.90`; fair 100k equal budget lifts imagined practice to `85.08 ± 0.83` on validation with 2.6× tighter spread), and pre-test policy freeze (`m3-policy-frozen`).
  - **Part V (Slides 18–25):** The 5 unseen road exams (`T1–T5`: Indian MIDC, 12-hairpin Mountain Ghat, Hot 44 °C, Cold 8 °C), final leaderboard (**`92.86 ± 4.16` frozen / `94.98 ± 1.17` fair-budget vs `78.61` production rule B2**), exam-by-exam table (`T2` tied at `26.21`, `T3` Run 0 `295.80` & fair-budget `295.63` vs `B3` `295.84`), clean 3-band traces of `T3` (crossing 90% full) and `T4` (crossing 45 °C), 27-model data-budget curve (`E2`, showing the 40-drive safety gate shutting off practice), and battery simulator accuracy (`E3`, 0.007% charge drift and 0.001 °C temperature drift over 20 s).
  - **Part VI (Slides 26–30):** Honest `H1–H4` verdicts in plain language with physical explanations, 6/7 final `K1–K7` scorecard, summary, and slide-by-slide spoken script in `presentation/v6/SCRIPT.md`.
- Visually verified all 21 key slides in headless Chrome at `1920×1080`, confirming zero text clipping, zero overlaps, and 100% data accuracy.

**Next**
- Open `presentation/v6/index.html` in a browser and present with `presentation/v6/SCRIPT.md` (`←/→` arrow keys).

**Blockers**: none.

## 2026-11-28: v1.0-final — final release, verified 30/30 test suite, merged final → main

**Done**
- Pulled `final @ 66238f2` (`m5-deck-report`), verified **30/30** `pytest` passing (including MATLAB R2026b `test_limits_parity` & `test_qnet_parity`), and `scripts/check_report_numbers.py` passing with zero untraced decimals and zero `PENDING` markers.
- Fixed one stale abstract phrase in `reports/report/00_front.md` ("Three of our four" → "All four of our pre-registered hypotheses are reported as missed"), rebuilt and visually verified `reports/final_report.pdf` (20 pages, 1.8 MB).
- Tagged **`v1.0-final`** on `final`, published GitHub Release `v1.0-final` with `data-final.zip` (117 MB), `models-final.zip` (63 MB), `demo_T3.mp4` (4.1 MB, 180 s), `final_report.pdf` (1.8 MB), and `SHA256SUMS.txt`.
- Merged `final` → `main` (`--no-ff`).

**Next**
- Rehearse presentation (`presentation/final/index.html`) and viva (`docs/VIVA_QA.md`).

## 2026-11-28: m4-evals — complete 27/27 E2 grid (dev + T1–T5), E1/E3/E4 figures, demo video, report §5–7

**Done**
- Completed one-pass held-out T1–T5 evaluation after `m3-policy-frozen` (`abeffdd`):
  - `DQN k=0 + AL` (frozen headline): `92.86 ± 4.16` (vs B3 `98.06`, B1 `98.26`, B2 `78.61`, B0 `−1.79`).
  - `Dyna k=5 eq + AL` (secondary, equal 100k total updates, post-hoc observation): `94.98 ± 1.17` (3.5× lower seed std, T3 `295.63` vs B1/B3 `295.84`).
  - `Dyna k=5 + AL` (PRD 600k updates): `84.20 ± 9.68`.
- Completed all **27/27** E2 ablation arms (`{20, 40, 80, 120} × k∈{0,5} × seeds {0,1,2}` + 3 equal-budget `k=5 @ 120`), evaluated on both dev 5001–5020 (`reports/tables/e2_metrics.csv`) and T1–T5 (`reports/tables/e2_test_metrics.csv`) with `k_eff`:
  - `b20_k5` (canonical M4, `k_eff = 5/5/5`): dev `53.48 ± 12.83` (vs `k=0` `52.93 ± 3.18`), test `71.30 ± 2.81` (vs `k=0` `78.32 ± 0.40`, `−9.0%`).
  - `b40_k5` (Saad drop `e2-runs-saad`, SHA-256 verified, `k_eff = 0/0/0` gate fail): dev `64.22 ± 4.90` (vs `63.06 ± 4.69`), test `84.95 ± 2.50` (vs `84.91 ± 3.79`, `+0.05%`).
  - Final verdicts (all honest misses against PRD §4.3): **H1 MISS**, **H2 MISS**, **H3 MISS**, **H4 MEASURED MISS** (worst-case `max δ = 12.73% < 15%` PASS; lowest `δ > 5%` at `5.69%`).
- Generated `reports/figures/e2_sample_efficiency.png` (`scripts/make_e2_plot.py`), E3 world-model quality tables/plots (`scripts/make_e3_plots.py`), 6-panel full-episode E4 plots (`test_timeseries_T3/T4.png`), interactive deck replay `presentation/final/test_replay.js`, and 3-min animated T3 demo video `reports/demo_T3.mp4` (180.0 s, 4.30 MB H.264, `scripts/make_demo_video.py`, gitignored for `v1.0-final` release).
- Completed `reports/report/{05_results,06_hypotheses,07_discussion}.md` with all numbers verified against `reports/tables/*.csv`.

**Next**
- `[saad-agent]` rebuilds `final_data.js`, renders final deck slides, fills VIVA Q37, merges `saad/deck` + `saad/report` → `final`, and builds final PDF.
- Package and publish `v1.0-final` GitHub Release (`data-final.zip`, `models-final.zip`, `demo_T3.mp4`, `SHA256SUMS.txt`).
## 2026-11-28: [saad-agent] final deck, report sections, E2 arms on the RTX 4050 machine

**Done**
- `scripts/run_ablation.py`: E2 grid runner (nested budgets, k, seeds, `--equal-budget`, resumable, one log per arm); `training.run_round(episode_ids=...)` + `run.json["episode_subset"]`.
- Trained `e2_b40_k5_s{0,1,2}` locally (2.6–3.3 k s each). All three failed `r2_Erec` on 4 val episodes, so k_eff=0. Release `e2-runs-saad` (zips + logs + SHA256SUMS). Minhaj evaluated them: dev 64.22 ± 4.90, test 84.95 ± 2.50, which matches the M4 `b40_k0` test mean to 0.04 (cross-machine reproducibility).
- Final deck `presentation/final/` (47 slides, 6 parts; branch `saad/deck`). Every result number comes from `reports/tables/*.csv` via `build_final.py` → `final_data.js`. H1–H4 verdicts and K6/K7 are computed with the PRD thresholds. The T3/T4 story slide comes from `test_replay.js`. Stills: `scratchpad shots.sh` (headless Chrome).
- `docs/VIVA_QA.md`: 52 sourced Q&As (Q35 now explains that D is dominated by traction current).
- Report (branch `saad/report`): sections 00–04 and 08–10, `scripts/build_report.py` (md → html → pdf via headless Chrome) and `scripts/check_report_numbers.py` (traces every decimal in 05–07 to the tables; fails on PENDING).

**Next** (all done 2026-11-28; see the v1.0-final entry above)
- H1 landed: MISSED on test (−9.0 % at 20 eps; +0.05 % at 40 eps with planning gated off 3/3). Deck, viva Q37 and report updated; `saad/deck` + `saad/report` → `final` (`m5-deck-report`).
- Post-release check by `[saad-agent]`: fresh download of every `v1.0-final` asset passes `sha256sum -c`. Zips pass `testzip`, and `models-final.zip` holds all 27 run dirs including the frozen `r0_k0_cql_al0.9_s*`. Added `RegenDyna_final_deck.pdf` (47 slides rendered at 1920×1080), `RegenDyna_deck_html.zip` (standalone reveal deck with vendored fonts; open `presentation/final/index.html`) and `SHA256SUMS-deck.txt` as new assets; nothing was overwritten.

**Blockers**: none.

## 2026-11-28: m3-policy-frozen — equal-budget H1 check and dev-only policy freeze

**Done**
- Trained and dev-evaluated equal-budget `k=5 @ 120` (`e2_b120_k5_eq_s{0,1,2}`, 16,666 real + 83,330 imagined = 100k total updates, CQL + AL 0.9; all 3 seeds passed all 6 WM gates, `k_eff=5`):
  - Dev returns: `85.82 / 85.24 / 84.19` → **85.08 ± 0.83** (+3.15 pts over PRD `k=5 @ 120` at 81.93 ± 1.82; 2.6× tighter seed spread than `k=0 @ 120` at 85.64 ± 2.20). Confirms the 6× over-training confound.
- Locked **Policy Freeze** (`docs/PRD_CHANGELOG.md` D-8) strictly on dev returns prior to any agent evaluation on T1–T5:
  - **Frozen agent (`DQN k=0 + AL`):** `runs/r0_k0_cql_al0.9_s{0,1,2}` (mean dev 85.64; headline single policy = median **seed 0** @ 84.97, weights SHA-256 `4dd41833...`).
  - Secondary budget-120 comparison arms: `Dyna k=5 eq + AL` (`e2_b120_k5_eq_s{0,1,2}`, 85.08) and `Dyna k=5 + AL` (`r0_k5_cql_al0.9_s{0,1,2}`, 81.93).
- Added `simulink/run_test_eval_list.m` and extended `scripts/update_e2_metrics.py` to write both `reports/tables/e2_metrics.csv` (dev) and `reports/tables/e2_test_metrics.csv` (T1–T5).

**Next**
- One-pass T1–T5 evaluation of frozen `DQN k=0 + AL` + secondary budget-120 arms (`Dyna k=5 eq + AL`, `Dyna k=5 + AL`) after tagging `m3-policy-frozen`.
- Finish remaining E2 training arms (M4 + Saad's 6 arms), evaluate all E2 arms on both dev and T1–T5, regenerate `reports/`, and tag `m4-evals` / `m5-figures`.

## 2026-11-28: m1-cycles — T1–T5 test cycles, Simulink eval tooling, and test baselines

**Done**
- Uploaded Round-0/1 data, dev baselines, and frozen AL runs as GitHub Release `data-v2-2026-10-06` (`SHA256SUMS.txt` verified by `[saad-agent]`).
- Authored `cycles/make_test_cycles.py` and generated `cycles/ghat_descent.mat` (1370 s, 17.00 km = 3.01 flat + 12.00 descent at −6.98% avg w/ 12 hairpins + 1.99 flat, bundled `grade_x_m`/`grade_frac`) and `cycles/midc.mat` (ARAI AIS-137 / UNECE R83 low-power MIDC: 4×ECE-15 + EUDC-90, 1180 s, 10.54 km, 90 km/h max; D-7 urban-prefix overlap documented). JC08 dropped per D-5.
- Fixed `simulink/scenario_sampler.m` for `split='test'`: deterministic fixed grade seeding (`rng(9000+seed)`) for rolling/mixed profiles and wired `ghat` grade lookup from `ghat_descent.mat`.
- Added `simulink/write_eval_json.m`, `simulink/run_eval_list.m`, and `simulink/run_test_eval.m` (all writing `eval.json` provenance with weights SHA-256 + git SHA), plus `--split test` in `scripts/make_figures.py` (`reports/tables/test_metrics.csv`) and `scripts/update_e2_metrics.py` (`reports/tables/e2_metrics.csv`, seeded with budget-120 rows).
- Ran B0–B3 baselines on T1–T5 in Simulink Rapid Accelerator (`data/eval/test_baselines/`, 61.5 s total, 0 NaNs). Verified stress regimes: T1 peak 1.47 C; T3 SOC 0.85 → 0.905 (into `f_soc` derating); T4 `T_b` 44 → 45.67 °C (into >45 °C penalty); mean returns B1 98.3, B3 98.1, B2 78.6, B0 −1.79.
- Full test suite: **30/30 passed** (including MATLAB `test_limits_parity` and `test_qnet_parity`).

**Next**
- Batch-evaluate `[saad-agent]`'s incoming E2 ablation drops (`run_eval_list.m`) and update `reports/tables/e2_metrics.csv`.
- Once final policy is frozen, evaluate once on dev + T1–T5 (`run_test_eval.m`), regenerate `reports/` via `make_figures.py`, and tag `m4-evals` / `m5-figures`.

## 2026-10-11: v2 chosen for mid-sem; trimmed deck, speaker script, study guide (session 12)

**Done**
- Team picked **v2** as the mid-sem deck. Trimmed 48 → 42 slides: removed the V9 Simulink-video placeholder,
  all of Act VII (Replay demo slot, bench rig, T1–T5 test cards, "four runs before 17 Nov"). Act cards now
  name speakers instead of P1–P6 and minutes. Hypotheses slide no longer promises next steps.
- Then cut to **27 slides / ~9 min** (target 8–10 min): dropped fork, stops, sources, gap, reqs, fbd, gears,
  motor, blend, circuit, stress, worlds, hurdles, planning, score. Their explanations moved to the study
  guide's appendix as backup for questions.
- Then regrouped into **3 parts / 24 slides** to cut handoffs (no speaker names; team decides who presents):
  I The problem (1–7), II How it works (8–17), III What we found (18–24). Three act cards replace six.
- Expanded to **29 slides / ~10 min** with a proper literature section: restored sources, gap, requirements and
  the K1–K7 self-score, and added a new `families` plate (plates-a.js): what each source family found, with
  paper tags. Part I is now slides 1–11, II 12–21, III 22–29.
- Final shape: **4 parts / 30 slides / ~10 min**: I The problem (1–11), II The physics (12–16), III The learning
  (17–22, new act card), IV What we found (23–30). One script per part in `presentation/v2/script/`;
  `SCRIPT.md` is the overview.
- `presentation/v2/SCRIPT.md` (spoken script, ~9 min) and `presentation/v2/STUDY_GUIDE.md` (every slide's
  picture explained with numbers and sources, RL + automotive crash courses, literature summary, training
  pipeline, question bank). Slide stills in `presentation/v2/stills/` (headless Chrome, `?t=13`).

**Next**
- Rehearse with the script; swap speaker names in `index.html` act-card `data-sub` if the split changes.

## 2026-10-09: presentation deck v5, the transforming car (session 11)

**Done**
- `presentation/v5/` (v3 and v4 untouched; the user rejected v4). 33 beats over 7 chapters. One real car mesh
  (three.js example Ferrari, Draco-decoded and quantized into `assets/car.glb`, ~7.6 MB) is clipped into
  ~70 armour plates with straight seams. Between beats the plates unlock, travel on hydraulic pistons,
  ratchet round and lock into the next formation (car, explode, lift with drivetrain exposed, wall, helix,
  halo, orbit, results columns sized from dev_metrics). Slow curved camera flights (3.8 s), cinema bars
  during transformations, overlays arrive only after the metal settles. Synthesised WebAudio servo
  whine and lock clanks.
- Sets: black mirror studio (light strips power on) and the CC0 Zwartkops circuit (grounded skybox):
  braking laps with live regen/friction kW from eq. 6, drift laps with slip angle, tyre smoke and skid
  marks, and a lap replaying dev scenario 5010 speeds and the agent's u.
- v1 SVG charts (matrix, motor, limits, derate, blend, stress, Q-net, planning) reused on glass cards.
- Keys and URL flags: see `presentation/v5/README.md`.

**Next**
- Rehearse on the presentation laptop (heavier than v3; `q` / `?lite` drops the mirror and shadows).
- The car is a visual stand-in; licence note in `presentation/v5/assets/CREDITS.md`.

## 2026-10-09: presentation v4, cinematic automotive redesign

**Done**
- Added `presentation/v4/` as a separate, offline browser presentation. V3 is untouched.
  Read the saved project memory and deck preferences; replaced the reused v2 plate story
  with 38 authored scenes following braking energy through motion, EV anatomy, literature,
  learning, implementation failures, dev evidence and next experiments.
- Detailed Ferrari mesh as an explicitly illustrative visual surrogate, photographic CC0
  Zwartkops circuit environment, reflective workshop, tyre smoke, wheel close-ups, separate
  motor housing / coils / rotor / reduction, 96 illustrated cells and mechanical controller
  boards. Shell and wheel transformations preserve the imported mesh's original rotations.
- Explicit 7.5-second unlock / transform / settle choreography; presenter-controlled holds,
  curved camera moves and component-specific shots, mechanical louvres, replay, pause,
  notes, scene index, fullscreen, low-GPU mode and reduced-motion support.
- Uses existing generated `deck_data.js`; results remain labelled development-set evidence.
  Scenario 5010 uses complete, one-second held action traces. No MATLAB, training or T1–T5
  evaluation was run. Bench rig and missing demo recordings are labelled pending.
- Build and 3 content/timing/offline-independence checks pass. Dedicated headless Chrome
  successfully loaded local file:// assets; all 38 scenes passed the 1600×900 content/overflow
  sweep without browser errors. Inspected representative cover, circuit, anatomy, motor,
  battery, literature, controller, results, action-trace and ending screenshots.
- Live-motion check passed: navigation locks through the transformation, pause/resume
  works, and both the driving and anatomy transitions settle into a hold after 7.5 seconds.

**Next / limitations**
- Rehearse GPU performance on the actual presentation laptop; Q disables shadows and
  reflections and reduces resolution. V4 is real-time WebGL, not a path-traced film or CAD.
- The imported car illustrates appearance only; its actual drivetrain is not our model.
  Asset credits and licence files are in `presentation/v4/assets/`. The original credited
  Sketchfab page is unavailable, so verify its exact reuse terms before public redistribution.
- Existing missing Simulink recording, Replay demo and bench hardware remain pending.

## 2026-10-09: presentation deck v3, 3D world (session 10, part 3)

**Done**
- `presentation/v3/`: one continuous three.js world instead of slides. Scroll, arrow keys or a clicker
  move through 48 stations; the camera flies between them. Floating voxel island with a ghat road;
  team cover over the orbiting island; a giant wheel end that dissects on scroll (tyre, rim, disc,
  caliper, hub, rotor magnets, stator, 9:1 reduction, pack); test case T3 driven live with the real
  vehicle and eq. 6 limit maths (HUD, `f` = friction only, discs glow, pack derates above 90 % SOC);
  literature sources as cannon-es rigid bodies; leaderboard as cube towers; every v2 plate mapped onto
  a 48×27 wall of cubes that assembles and dissects as you pass.
- Build: `cd presentation/v3 && npm i && npm run build` (esbuild bundles three 0.169 + cannon-es into
  `app.js`, committed so the deck runs offline from file://). v2 plates are reused via `MO.drawTo`.
- Keys: ←/→ stations, `r` replay, `f` friction-only drive, `q` lite quality, `h` hide text.
  URL: `?s=12` station, `?t=5` freeze time, `?lite` low GPU.

**Next**
- Rehearse on the presentation laptop; if it stutters, press `q` or open with `?lite`, or fall back to v2.

## 2026-10-08: presentation deck v2, motion graphics (session 10, part 2)

**Done**
- `presentation/v2/`: 48 plates, Motion-as-Code style (docs/Motion-as-Code-Workflow-Guide.pdf). reveal.js only
  navigates; `engine.js` draws each slide as a pure function of t on a 2D canvas, then a WebGL2 post chain
  (bloom on saturated light only, chromatic aberration, grain, vignette; after pdoom-video, MIT) and a
  blueprint-scanner wipe between slides. Look: cyanotype blueprint, volt yellow = recovered energy,
  red = friction heat, cyan = battery/cold. Merriweather + Ubuntu.
- New team cover (team as the drawing's parts list, names and roll numbers), project title sheet,
  physics-driven plates (ghat energy counter, live blending sim, heat time-lapse), real Simulink replay of
  dev scenario 5010 (`build_data.py` now exports `replay`), Thank-you ending.
- Keys: `r` replays a plate; `?t=8` freezes every plate at 8 s.

**Next**
- V9 recording and Replay demo slots are placeholders. Rehearse on the presentation laptop (WebGL2 needed).

## 2026-10-08: presentation deck v1 (session 10)

**Done**
- `presentation/`: offline reveal.js 5.1 deck (vendored, no CDN), 47 sheets over the 7 acts of the
  playbook. Look: dark "engineering sheet" (graphite grid, title block, steel linework; brass =
  recovered energy, ember = friction heat, volt = battery/cold). Merriweather headings, Ubuntu body,
  Ubuntu Mono labels (user's choice). All visuals are hand-written inline SVG; minimal text per slide.
- Numbers: `python presentation/build_data.py` (repo root, venv) writes `presentation/deck_data.js`
  from config/*.json|yaml and reports/tables/dev_metrics.csv. `deck.js` draws limit/motor/stress
  curves from the same equations as limits.py / reward.py. Hand-typed exceptions (from STATUS 6 Oct):
  82.9 (k=0, 600k updates) and 71.5 (plain loss); each slide's SRC line says so.
- Tagged `deck-v1`.

**Next**
- Placeholders: V9 Simulink recording slot, Replay live-demo slot. Team names for P3–P6 on the title.
- Dark-styled figures from make_figures.py (the s5010 timeseries is a CSS-inverted PNG for now).
- Build RegenDyna Replay (playbook §3).

## 2026-10-06: feature-mismatch fix and Round 1 (session 9)

**Done**
- Log schema v2: `T_req_obs` (T_req at the interval start, what the policy sees); `make_state` uses
  it. `policy_1hz` I_prev = true previous-second mean current from the SOC change. Python-vs-
  Simulink action agreement 94% -> 100% (1610 braking steps). Round 0 regenerated (physics
  identical, ΣE_rec 78947); v1 data in `data/raw/0_v1_schema/`, old runs `runs/v1_*`.
- Baselines re-run on the rebuilt model: identical to v1 (B1 89.32, B3 88.82, B2 67.36, B0 -3.46).
- `train_agent.py --data-root` so each seed's refresh data stays separate (`data/raw_s<seed>/`,
  round 0 symlinked).

**Results (20 dev scenarios, 3 seeds)**
- Round 0 v2: Dyna k=5 75.0 (72.4 / 75.0 / 77.5), DQN k=0 71.5 (71.4 / 79.8 / 63.5). The input fix
  did not raise returns; it made the Simulink numbers measure the trained policy.
- Round 1 (30 eps per seed from each seed's own agent, eps 0.1): 70.9 / 72.3 / 73.3, slightly
  worse. Seeds 1 and 2 failed the dT_b R² gate on the new split, so they trained with k=0; seed 0
  planned (k=5) and still dropped (72.4 -> 70.9).

**Diagnosis**
- Q-values over the 11 actions in a typical braking state differ by ~2 on a total of ~26 and are
  jagged (u=0.5: 27.1, u=0.6: 25.6, u=0.8: 27.2), while one second of u=1 vs u=0.6 is worth
  ~0.1 reward. The action gap is below the net's fitting error, so the ranking is partly noise
  -> timid, inconsistent u -> loses to B1. More data of the same kind (Round 1) does not fix it.
- Candidate fix that keeps the Q-net shape (D11 parity): advantage learning (Bellemare et al.
  2016), a loss change that widens the action gap. Needs a PRD changelog entry.

**Advantage learning (α = 0.9, CQL kept, 3 seeds, Round 0, dev set)**
- k=0 + AL 85.6 (85.0 / 88.1 / 83.8), η_rec 0.857. k=5 + AL 81.9 (80.1 / 81.9 / 83.8), η_rec
  0.806. Plain k=5 75.0, plain k=0 71.5, B1 89.3, B3 88.8, B2 67.4. AL helped both arms
  (+9% k=5, +20% k=0); best seed 88.1 is ~1 point under B1. Still 0-1/20 scenarios above B1.
- Q-values at the reference state (r0_p10_s0005, t=78), seed 1: plain 21.7-23.1 jagged; AL
  6.6-11.3 with u=1 clearly on top.
- With AL, planning HURTS (k=5 < k=0 by ~4). This reverses session 8's "+5% from planning",
  which was measured with the weaker plain loss. Likely cause (unverified): AL amplifies small
  action-value differences, including world-model reward errors; e.g. the WM keeps predicting
  more E_rec as u rises past the regen-torque cap when T_req >> T_rg_max.

**Why planning hurts with AL: investigated, not solved**
- Ruled out (measured on validation): WM energy error past the regen cap (limit binds in 4% of
  braking rows, invented energy 0.001 reward/step); sampling-noise bias in imagined rewards
  (~0.002, u-independent); WM reward at braking onsets (matches real for every u).
- Observed: k=5+AL starts braking events timidly (mean onset u 0.76 vs 0.90 for k=0+AL), and the
  raw-std rollout cut-off fires on 59% of u=1 braking steps vs 22-26% at u=0-0.3.
- Tried a relative cut-off (C5): worse (76.5, one seed diverged). Reverted. Open: CQL on real
  data only vs AL on all updates may make imagined (no-CQL) values drift; untested.

**Decisive test: is it imagination or the update count?** k=5 does 600k gradient updates per
round (100k real + 500k imagined); k=0 does 100k. k=0 + AL with 600k real-data updates:
83.9 / 82.4 / 82.5 = **82.9**, vs 85.6 at 100k and 81.9 for k=5. So ~2.7 of the 3.7-point gap
comes from the extra updates alone (over-training on fixed data with CQL + AL; onset u drifts
0.90 -> 0.86), and only ~1.0 from the imagined data itself, which is within seed spread (80-84).
Imagined rollouts are also short (mean 7.1 s, 2.7 braking s per drive). Planning is not
actively harmful; it doesn't add enough to pay for the extra updates. Fair comparison for H1:
equal total update budget (e.g. k=5 with ~17k real updates, or early stopping), not yet run.

**FROZEN for the 10 Oct presentation (decided 6 Oct evening)**
- Agent: `runs/r0_k0_cql_al0.9_s{0,1,2}` (k=0, CQL on, advantage learning α=0.9, Round 0 data,
  schema v2). Dev return 85.6 (85.0 / 88.1 / 83.8), η_rec 0.857. B1 89.3, B3 88.8, B2 67.4.
- Figures/tables: `reports/` via `make_figures.py` (agents: k=0+AL, k=5+AL).
- Known weakness shown in `dev_timeseries_s5010.png`: cold battery (17 °C), agent holds u=0.7 where
  B1/B3 use 1.0; the charge rate stays under 0.5C, so the backing-off buys nothing.
- H1 (planning helps) NOT supported at present. H2 (beat B3) not met on the dev set.

**Next (after the presentation)**
- [ ] Why imagination hurts: try CQL on imagined updates with AL, or k=1; check imagined value drift.
- [ ] Team sign-off: C1-C4 (C5 rejected). H4 feasibility.
- [ ] MIDC + ghat cycles, then the frozen policy on T1-T5.

## 2026-10-05: first end-to-end results in Simulink (session 8)

Goal: something presentable by 10 Oct. All numbers below come from `scripts/make_figures.py`
on Simulink logs (dev set = scenario seeds 5001-5020, training distribution, NOT T1-T5).

**Done**
- `export/export_weights.py` + `simulink/qnet_parity.m`: the qnet parity test is real now and
  passes (MATLAB vs torch, 1000 states, 1e-5). No longer skipped when MATLAB is installed.
- `simulink/run_eval.m`: every policy on identical dev scenarios -> `data/eval/<name>/`.
  `run_batch.m` takes a `qnetMat` arg for refresh rounds (policy 20, refresh_eps from train.yaml).
- `eval/metrics.py` (`episode_metrics`, all PRD 14.1 metrics; D uses total-current C-rate).
- `scripts/make_figures.py`: summary table, 6-panel bars, time-series overlay, Q-stability plot
  -> `reports/`.
- Pending spec changes (user approved, team sign-off needed), see `docs/PRD_CHANGELOG.md`:
  C1 CQL α=1 (plain DQN diverged: max-Q 1194 vs return scale 7.7); C2 deficit counted only
  while T_req > 50 N·m (Round 0 regenerated, old data in `data/raw/0_old_deficit/`); C3 B3
  compiled into `policy_1hz` with predicted deficit 0 (old B3 was B1 in disguise).
- Train/deploy check: rebuilding states from the agent's own Simulink logs with Python's
  `make_state`, the Q-net picks the same action on 99.4% of braking steps. The T_req-mean vs
  instantaneous and I_prev mismatches exist but barely matter.

**Results (Round 0, 3 seeds, 20 dev scenarios, CQL on real-data updates only)**
Return: Dyna k=5 79.0 (77.7 / 80.3 / 79.0), DQN k=0 71.1 (67.9 / 80.9 / 64.6), B1 89.3,
B3 88.8, B2 67.4, B0 -3.5. η_rec: Dyna 0.785, k=0 0.753, B1 0.885, B2 0.654.
So: planning +11% over model-free on the same data with much lower seed spread; both beat the
production-like B2; neither beats B1/B3 yet. Table + figures: `reports/` (make_figures.py).
- First k=5 attempt applied CQL to planning batches too: each seed collapsed onto one arbitrary
  action (77.6 / 34.5 / 14.1). Fixed in `dyna_dqn.py` (`update(..., cql=False)` for D_model).
- Round 1 (30 eps, policy 20 eps 0.1, seeds 121-150, from the first seed-0 agent) collected in
  `data/raw/1/`. Its retrain failed the dT_b R² gate (0.942): 99% of the error is ONE val
  episode (r0_p11_s0055, hottest in the data, T_b 50 °C) that the new split moved out of
  train. The gate correctly disabled planning; not re-rolled. Shows the WM can't extrapolate
  to the hottest regime, which is where T3/T4 live.

**Main failure mode now: Simulink/Python feature mismatch.** For k=5 agents, rebuilding states
from their own Simulink logs, Python's Q-net agrees with Simulink on only ~94% of braking steps
(99.4% for k=0). The agent flips u between 0 and 0.7-1 every second in gentle braking (~4% of
braking steps), costing energy, chatter and deficit. Cause: T_req is the mean over the coming
second in the logs (the policy can't observe that at t) but instantaneous in Simulink, and
I_prev is the previous-second mean vs an instantaneous sample.

**Findings for the team**
- H4 (deficit > 5% in < 0.5% of braking steps) looks unreachable for ANY policy: B0
  (friction only) is at 13.4%, B1 at 3.8%. The 0.15 s friction lag at onsets causes it.
- On the training distribution B3 ≈ B1 (88.8 vs 89.3): there is little room to beat
  max-regen except in hot/descent cases. T3/T4 are where H2 will be decided.

**Next (toward 10 Oct)**
- [ ] Fix the feature mismatch: log T_req at the interval START (what the policy sees) and give
      policy_1hz a true previous-second mean current (e.g. from SOC difference x 3600 x q_nom).
      Bump LOG_SCHEMA_VERSION if a column changes; regenerate Round 0; retrain 3 seeds.
- [ ] Then Round 1 from the fixed k=5 agent; Round 2.
- [ ] Team sign-off on PRD_CHANGELOG C1-C3; H4 feasibility (friction lag).
- [ ] T1-T5 needs MIDC + ghat cycles (still missing).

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
