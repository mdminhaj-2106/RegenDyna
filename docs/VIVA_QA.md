# RegenDyna: viva Q&A sheet

Short answers with numbers. Every number cites its source: a config file, `reports/tables/*.csv`
(from `make_figures.py`) or `docs/STATUS.md`. "Dev" = scenarios 5001–5020. "Test" = held-out T1–T5,
run once after the policy was frozen (tag `m3-policy-frozen`). Agent results are means over training
seeds 0, 1, 2. We never quote a best seed.

**The four-line summary**
1. Every braking second, the agent picks the motor's share u ∈ {0, 0.1, …, 1}. Friction covers the
   rest, so the car's motion is identical under every policy.
2. On held-out tests it recovers energy far better than the production-style rule (92.9 vs 78.6),
   but it does **not** beat always-max-regen (98.3) or the one-step optimiser B3 (98.1). H2 missed.
3. Imagined practice (Dyna, k = 5) looked harmful (81.9 vs 85.6 on dev) until we equalised the update
   count: then it matched k = 0 on dev (85.1) and generalised slightly better on test (95.0 vs 92.9).
4. In the low-data regime, where H1 needs planning, the world model often fails its quality gates,
   so the PRD switches planning off. That, not imagination quality, is the bottleneck.

---

## A. Problem and motivation

**Q1. What exactly does your controller decide?**
The regen share u, once per second while braking (T_req > 50 N·m). 11 levels, 0 to 1 in steps of 0.1.
The motor gets min(u·T_req, T_rg,max) and friction gets the *measured* remainder (PRD D4, D6).

**Q2. Why can't the policy make the car brake less?**
Friction is computed from measured regen, not requested regen, so total braking = T_req for every
u. Speed traces are identical across controllers, which also makes the comparison fair. The only
exception is the brief deficit from the 0.15 s friction lag (Q31).

**Q3. How much energy is at stake?**
A 12 km descent at −7 %: m·g·Δh = 1600 × 9.81 × 840 = 13.2 MJ = 3.66 kWh, about 9 % of the 40 kWh
pack. One stop from 60 km/h: ½mv² = 62 Wh. So one ghat ≈ 59 city stops. On T3 B1 recovers about
3.0 kWh (eval logs, reported in issue #1).

**Q4. Why is this a sequential problem and not a per-second optimisation?**
Regen now heats the pack (τ = C_th/hA = 120 000/25 = 4800 s = 80 min) and fills it (f_SOC closes
above 90 %). Both lower the regen limit later. A one-second optimiser (B3) can't see that chain.

**Q5. What gap in the literature did you target?**
We scored 13 controller papers on K1–K7. None met K1 (battery temperature as input), K3 (look-ahead),
K4 (data cost reported) or K6 (unseen tests). Classical rules all have K5 (braking guaranteed), and
learning papers mostly lose it. Say "none in our review of 26", not "none in the world".

**Q6. Closest prior work?**
C1 (SAC with an ageing penalty): yes on K2 and K7, partial on K3. It has no battery-temperature
input, doesn't report data cost and doesn't test on unseen cycles. It also has no guaranteed-braking
layer.

## B. Physics and simulator

**Q7. Write the regen limit.**
T_rg,max = f_v(v) · min(T_max(ω_m)·G·η_d, V_nom·I_chg,max/(ω_w·η_rg)), I_chg,max = 1.5 C·f_SOC·f_T,
T_max(ω) = min(250, 110 000/ω). G = 9, η_d = 0.97, η_rg = 0.85, r = 0.31 m, 1 C = 113 A
(config/limits.json, vehicle.json).

**Q8. Which limit binds in normal driving?**
At 25 °C and SOC 0.5, the battery-current limit binds above about 36 km/h. At 50 km/h it's ≈ 1 580 N·m
≈ 0.32 g, enough for most city braking. Below 5 km/h there's no regen, with a ramp to full at 15 km/h.

**Q9. Why derate for cold and hot?**
Cold charging plates lithium on the anode (f_T = 0 below 0 °C, full from 15 °C). Heat accelerates
side reactions (full to 40 °C, 0 at 50 °C). Full: f_SOC = 1 up to 90 %, 0 at 98 %. Tesla's manual
(D1) documents the same behaviour.

**Q10. Describe the battery model.**
Our own four equations (D2): V = OCV(SOC) − I·R0(T) − V1; dV1/dt = I/C1 − V1/(R1C1);
dSOC/dt = −I/(3600·Q); C_th·dT_b/dt = I²R0 − hA(T_b − T_amb). 96s, 113 Ah, 355 V, R0 = 0.08 Ω at
25 °C (×2 at 0 °C, ×0.85 at 45 °C), R1 = 0.03 Ω, C1 = 700 F (τ = 21 s), C_th = 120 kJ/K, hA = 25 W/K.

**Q11. Why not a Simscape battery block?**
Transparency and verifiability. Four equations can be checked by hand and in the viva. V1 and T_b are
logged, so the world model's battery state z = (SOC, T_b, V1) is fully observed.

**Q12. How did you verify the simulator?**
V7 determinism passes. Limit map parity MATLAB ↔ Python ≤ 1e-9 on a 10k grid. Q-net parity
Simulink ↔ PyTorch ≤ 1e-5 on 1000 states. Coulomb counting matches to 0.01 %. **Open:** V1 energy
balance reads 0.77 % against 0.5 %. We suspect 1 Hz logging resolution, but it isn't confirmed, so
it's reported as a miss.

**Q13. Why batch files instead of a live MATLAB↔Python bridge?**
Reproducibility (every episode archived with its git hash), no MATLAB Engine/ONNX/Coder dependency,
and data can be re-scored in Python without re-simulating (D1, D5).

## C. Learning formulation

**Q14. What's in the state?**
11 features: speed, T_req/5000, braking flag, grade, grade ahead, SOC, T_b, T_amb, regen headroom
clip(T_rg,max/max(T_req, 50), 0, 2), previous u (0 if not braking), previous mean current/(1.5·113).
z-stats are fit on the Round-0 train split only and frozen.

**Q15. Write the reward.**
r = 0.1·E_rec[Wh] − 1.0·g(T_b)·max(0, c̄ − 0.5)² − 0.05·|u_t − u_{t−1}|·1[brk_{t−1}]
− 0.05·max(0, T_b − 45)² − 2.0·δ̄², with g(T) = 1 + max(0, (25−T)/15) + max(0, (T−35)/10).

**Q16. What does the reward imply for the best one-step charge rate?**
c* ≈ 1.06 C at 25 °C and ≈ 0.78 C at 45 °C (checked by `tests/test_reward.py`). So a hot pack
should be charged more gently.

**Q17. Why no SOC term?**
Energy recovered already rewards charge. An SOC bonus would double-count it and encourage hoarding.

**Q18. Why discrete actions and DQN, not SAC/TD3?**
11 levels are fine enough for a brake split. Discrete actions make masking exact and the deployed
policy a simple argmax. A continuous actor is future work (R8, scope).

**Q19. What is masking and why in the Bellman target?**
Not braking ⇒ only u = 0 is legal. The target uses the max over *legal* next actions. Otherwise
values bootstrap from actions that can never be taken (D6).

**Q20. Why bootstrap through the last step?**
Episodes end on a time limit, not a terminal state. Treating the cut as terminal would bias values
near the end.

**Q21. Why γ = 0.99?**
Effective horizon ≈ 1/(1−γ) = 100 s: long enough to see a descent or heat build-up coming, at 1 Hz.

## D. World model and Dyna

**Q22. What does the world model predict?**
p(Δz, y | z, x, u): Δ of (SOC, T_b, V1) plus E_rec, Ī, c̄, δ̄. 13 inputs → 7 Gaussian outputs.
5 members, 3×200 SiLU, NLL + 0.01 log-variance bound loss, bootstrap resamples, retrained from
scratch each round (D9).

**Q23. Why "factored"?**
Speed, T_req, grade and T_amb are replayed from real logs. The network never imagines the road or the
driver, only the battery's smooth, low-dimensional response.

**Q24. What are the gates?**
One-step R² ≥ 0.95 for ΔSOC, ΔT_b, E_rec; 20-step SOC MAE < 0.005; 20-step T_b MAE < 0.5 K; 2σ
coverage 90–98 %. Any failure ⇒ k forced to 0. The frozen model: R² 0.9999 / 0.9989 / 0.9991, SOC
MAE 5.4e-5, T_b MAE 0.0009 K, coverage 96.9 % (runs/r0_k0_cql_al0.9_s0/run.json).

**Q25. Is the world model calibrated?**
Not natively. Raw σ came out 2–4× too wide. We fit a per-output σ scale on the *training* split
(`fit_sigma_scale`) so the validation gates stay honest. Coverage then lands in 90–98 %, but the
per-output z-spread is 0.6–0.9, not 1. We call it a post-hoc recalibration.

**Q26. How do rollouts work?**
512 rollouts every 1000 updates, H = 20 s, 80 % starting in the 5 s before a braking onset, a random
member per step, ε = 0.1, truncated when disagreement exceeds 2× the validation median. Imagined data
goes into a separate 400k FIFO, never mixed with real data.

## E. What broke

**Q27. Why did you add CQL?**
Plain Double DQN on offline data diverged: mean max-Q reached 1 194 against a true scale of about 7.
Actions rare in the logs get over-estimated and the max picks them (the deadly triad). CQL α = 1 is
the PRD's documented fallback (C1), applied to real-data updates only.

**Q28. Why not CQL on imagined updates too?**
We tried it: each seed locked onto one arbitrary u (returns 77.6 / 34.5 / 14.1).

**Q29. What is advantage learning and why did you need it?**
In braking states the Q-values of different u differed by ≈ 0.1 on a value of ≈ 26, below fitting
noise, so the arg-max was noise. AL (α = 0.9) subtracts α·(max Q − Q(s,a)) in the target and widens
the gap. Dev return rose from 71.5 to 85.6 (C4).

**Q30. What was wrong with B3 at first?**
It always picked u = 1, so it was B1 in disguise. Fixed its search and made its deficit prediction 0,
matching the agent's objective (C3).

**Q31. Why does the deficit exist at all if friction fills the remainder?**
The motor responds in 20 ms and the hydraulics in 150 ms. At onsets and when the regen limit drops,
friction lags, so total < T_req briefly. Friction-only braking (B0) is over 5 % deficit on 13.4 % of
braking steps on dev and 10.6 % on test.

## F. Results

**Q32. Dev leaderboard?** (reports/tables/dev_summary.md)
B1 89.3, B3 88.8, agent (k=0 + AL) 85.6, Dyna k=5 81.9, B2 67.4, B0 −3.5.

**Q33. Test leaderboard?** (reports/tables/test_summary.md)
B1 98.3, B3 98.1, Dyna k=5 equal-budget 95.0, **agent 92.9**, Dyna k=5 PRD 84.2, B2 78.6, B0 −1.8.
Agent per seed: 96.7 / 88.4 / 93.4.

**Q34. H2: did look-ahead beat the one-step optimiser?**
**No.** Overall 92.9 vs 98.1. T3 283.2 vs 295.8 and T4 90.2 vs 91.5, both below B3. Missed.

**Q35. H3: less battery wear for little energy?**
**No.** Degradation proxy D is 1.6 % lower than B1 (need ≥ 15 %), and η_rec drops 6.8 pp (76.8 % vs
83.6 %; need ≤ 5 pp). Missed. Two reasons. (1) The proxy D (eval/metrics.py) integrates |I|·Arrhenius
weight over the *whole* drive, traction included. Traction current is identical under every policy and
dominates D, so D barely moves with the braking split (B0 friction-only: 7.4; B1: 11.7). (2) The
stress penalty rarely binds below ~1 C, so the agent has little reason to trade energy for wear.

**Q36. H4: braking always delivered?**
Deficit > 5 % on 5.7 % of braking steps (need < 0.5 %): **missed**. Worst case 12.7 % < 15 %:
passes. The agent's 5.7 % is the lowest of every controller (B1 6.1 %, B3 6.5 %, B0 10.6 %). The
friction lag sets a floor that no split policy can remove.

**Q37. H1: did imagined practice help at 20 and 40 real episodes?**
No. Missed. On the test set (T1–T5, mean of 3 seeds, `e2_test_metrics.csv`):
- **20 episodes:** planning ran (all gates passed, k_eff = 5) and *hurt*: 71.3 ± 2.8 vs 78.3 ± 0.4
  for k = 0, i.e. −9.0 %. On dev it was a wash (53.5 ± 12.8 vs 52.9 ± 3.2; sample std over 3 seeds), with a huge seed spread
  (39.7 to 65.1).
- **40 episodes:** all three k = 5 seeds failed the E_rec R² gate, so planning was switched off. The
  result equals k = 0 (84.95 vs 84.91, +0.05 %). That is the gate working as designed, not evidence
  either way.

Why it hurt at 20: the gates are checked on only 2 validation episodes, so passing them says little.
A model fitted to 18 episodes is confidently wrong in states the data barely covers, and 5 imagined
updates per real one let those errors dominate. The protocol was also confounded by update count
(Q38). The honest summary: with this little data the model looks good on paper and still misleads
the agent. Reliable gates, not imagination itself, are the bottleneck.

**Q38. So does Dyna help or not?**
Under the PRD protocol (100k real + 500k imagined updates) it hurt: 81.9 vs 85.6 on dev. But k = 0
with 600k *real* updates also fell, to 82.9. So ~2.7 of the 3.7-point gap is just more gradient
steps (over-training on fixed data with CQL + AL). With an equal total budget (16.7k real + 83.3k
imagined), k = 5 scored 85.1 on dev (k = 0: 85.6) and **95.0 on test** (k = 0: 92.9), with tighter
seeds (± 1.2 vs ± 4.2). This is a post-hoc observation: the frozen choice was made on dev first.

**Q39. Why didn't you switch to the equal-budget model after seeing test?**
That would be selecting on the test set. The freeze rule (highest mean dev return over 3 seeds) was
agreed and tagged (`m3-policy-frozen`) before any agent ran on T1–T5.

**Q40. How much data does the agent need?** (reports/tables/e2_metrics.csv, k = 0)
Dev: 20 eps 52.9 → 40 eps 63.1 → 80 eps 81.4 → 120 eps 85.6. Test: 78.3 → 84.9 → 92.9 → 92.9.
Gains flatten past 80 episodes.

**Q41. Where does the agent lose energy?**
It backs off when there's no reason to. On dev scenario 5010 (pack at 17 °C) it holds u = 0.7, where
f_T = 1 and c̄ < 0.5 C, so the stress cost is zero. It loses about a third of the event's energy
(B1 98 Wh vs agent 65 Wh). Likely cause: it learned "cool pack → g(T) > 1" and over-generalised, made
worse by CQL's preference for actions seen in the data. Mean u while braking on test is 0.90 vs 0.97
for B3.

**Q42. Why is always-max-regen so hard to beat?**
In most of our conditions the regen window is open and the charge rate stays under ~1 C, so u = 1 is
near-optimal per second *and* over time. Look-ahead only pays when a limit is about to bind. T3
(full pack, SOC 0.85 → 0.905) and T4 (hot, 44 → 45.7 °C) were designed for that, and B3 ties B1 on
both, which shows the margin there is small too.

**Q43. Is the result negative, then?**
Partly. The method is complete and reproducible, meets K1–K6 by construction, and beats the
production-style rule by +14.3 points on test (+18 %). The look-ahead advantage we hypothesised did
not appear under these conditions, and we report that as measured.

## G. Process and reproducibility

**Q44. How do you know numbers aren't hand-edited?**
Tables come only from `make_figures.py`. The deck reads them via `presentation/final/build_final.py`,
and the H1–H4 badges are computed from the CSVs with the PRD thresholds.

**Q45. How is a run reproducible?**
Each `run.json` records the git commit, config SHA-256s, seeds and the episode-ID manifest. Each
eval dir has `eval.json` with the weights' SHA-256. Releases carry SHA256SUMS. Milestone tags:
`sprint-baseline-2026-11-28`, `m1-cycles`, `m3-policy-frozen`, `v1.0-final`.

**Q46. Train/val split?**
By episode, never by row (PRD 9.4). Dev scenarios are unseen episodes from the training distribution.
Test cycles are different drive cycles and conditions.

**Q47. Is any test cycle seen in training?**
T1, T3, T4 use cycles not in training. MIDC (T2, T5) shares its ECE-15 urban phase with training
NEDC, so those test unseen thermal/SOC/grade conditions on a partly seen speed trace (changelog D-7).

**Q48. What spec changes did you make?**
C1 CQL, C2 braking-only deficit, C3 B3 deficit model, C4 advantage learning; C5 rejected; D-1…D-8
sprint decisions (H1 both protocols, calibration disclosure, H4 reporting, cycles, scope, MIDC
overlap, freeze rule). All in `docs/PRD_CHANGELOG.md`.

**Q49. What was cut (PRD §16 minimum tier)?**
Round 2 (no post-freeze refresh rounds) and the k = 1 arm. E2 kept budgets {20, 40, 80, 120}.

## H. Limits and next steps

**Q50. Biggest limitations?**
Simulation only, one vehicle. Degradation is a proxy. V1 energy residual 0.77 %. Post-hoc σ
calibration. Five test cases, one episode each.

**Q51. What would you do next?**
Fix the cool-pack timidity (coverage-aware CQL weight, more exploration at low C-rate). Make the
gates reliable at low data (more validation episodes, calibrated variance). Route preview from maps
as the grade-ahead input. An electrochemical ageing model. A continuous-action actor.

**Q52. Could this run on a real ECU?**
The MLP is 11·256 + 256·256 + 256·11 ≈ 71k multiply-adds per decision at 1 Hz: trivial for any
automotive MCU. The safety layer is non-learned, which is what certification would require.
