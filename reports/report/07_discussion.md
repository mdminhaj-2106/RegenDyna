## 7. Discussion

Although none of H1–H4 cleared its original PRD threshold in full, the controlled experiments uncover three concrete engineering findings that explain *why* — and directly inform EV brake-blending controller design and offline model-based RL.

### 7.1 Why Max-Regen (`B1`) and Myopic (`B3`) Are Hard to Beat Here

Under the locked compact-EV parameters (`40 kWh` pack, `C_th = 45 kJ/K`, `hA = 25 W/K`, `I_chg_max = 1.5 C`), a single 10–23 minute drive produces very modest bulk thermal swing: even on hot `US06` (`T4`, `44 °C` ambient) `T_b` rises by only `1.67 °C`, and on the 12 km ghat descent (`T3`) `T_b` rises by `< 1.0 °C`. Simultaneously, the hardware safety envelope `T_rg_max` (`config/limits.json`) already tapers charging current smoothly above `SOC = 0.90` and `T_b = 40 °C`. Because the locked reward places `0.1 / Wh` on recovered energy against quadratic C-rate stress only above `0.5 C`, the myopic one-step optimum `B3` chooses `u ≈ 1.0` on nearly every braking step (`mean u = 0.971` on `T1–T5`), scoring `98.06` vs `B1`'s `98.26`. This confirms PRD Risk **R5**: without multi-cycle thermal accumulation or a smaller thermal mass (e.g., fast-charge-preheated pack starting at `45–48 °C`), there is little sequential look-ahead value for RL to gain over `B3`. Against the realistic industry baseline (`B2`, rate-limited rule-based controller, `78.61`), however, the learned policy delivers **+18.1% higher return** and **+16.0 pp higher energy recovery** while reducing switching chatter by **20×**.

### 7.2 World-Model Gate Reliability in the Low-Data Regime

Experiment E2/E3 exposes an architectural tension in gated model-based RL (PRD §10.3): **Dyna planning is needed most when real episodes are scarce (`20–40` episodes), yet episode-level validation gates are least reliable there.** At 20 episodes, a 10% episode split leaves only 2 validation episodes, so passing `R² ≥ 0.95` on 3/3 seeds is noisy. At 40 episodes (4 validation episodes), tougher braking/thermal episodes enter validation and `0/3` seeds pass (`r2_Erec = 0.874–0.952`, `r2_dTb = 0.912–0.970`), triggering the safety gate (`k_eff = 0`) and collapsing `k=5` into `k=0`. Even at 80 episodes, 1/3 seeds (`s0`, `r2_Erec = 0.944`) disables planning. This demonstrates that the PRD §10.3 safety gate works exactly as intended — preventing an under-fitted model from corrupting policy updates — while pinpointing low-data world-model generalisation (not rollout horizon error, which stays `< 10⁻⁴` SOC MAE at 120 eps) as the true bottleneck for sample-efficient Dyna.

### 7.3 The Update-Count Confound and Equal-Budget Dyna (`Dyna k=5 eq + AL`)

Under the PRD schedule (`100k` real updates + `500k` imagined updates = `600k` total), `Dyna k=5 + AL` trailed `DQN k=0 + AL` (`81.93` vs `85.64` dev; `84.20` vs `92.86` test). Our session-9 diagnostic (`k=0 + AL` trained for `600k` real updates fell to `82.9` dev) and the sprint's equal-budget experiment (`Dyna k=5 eq + AL`: `16.7k` real + `83.3k` imagined = `100k` total updates) isolate the cause: **over-training on a fixed offline dataset under CQL + advantage learning, not harmful imagination.**

Holding total gradient steps fixed at `100k`:
- On **dev**, `Dyna k=5 eq + AL` recovers **+3.15 points** over PRD `k=5` (`81.93 → 85.08`) and cuts seed standard deviation by **2.6×** (`±0.83` vs `±2.20` for `k=0`), matching `k=0` within `0.56` points using **6× fewer real-data gradient updates**.
- On **held-out `T1–T5`** (reported strictly as a **post-hoc observation**, keeping the dev-frozen `DQN k=0 + AL` choice intact), `Dyna k=5 eq + AL` achieves **`94.98 ± 1.17`** — **+2.12 points higher** than `DQN k=0 + AL` (`92.86 ± 4.16`) with **3.5× tighter seed spread**, **+10.78 points** above 600k-update PRD `k=5`, and near-optimal recovery on the `T3` ghat descent (`295.63` vs `B1/B3` `295.84`) across all three seeds.

This reconciles the apparent failure of planning: Dyna rollouts improve out-of-distribution consistency and test-set generalisation once gradient budgets are matched.

### 7.4 Structural Insensitivity of the Degradation Proxy (`H3`)

The locked degradation proxy `D` (`python/regen/eval/metrics.py`, PRD §14.1) integrates `|I| · Arrhenius(T_b, |c|)` over the **entire** drive cycle, including traction discharge. Because every controller executes the identical speed trace, traction current is identical across policies and dominates `D`: on `T1–T5`, friction-only `B0` already incurs `D = 7.42` versus `B1`'s `11.75`, leaving every active regenerative controller clustered narrowly in `11.20–11.75`. Consequently, H3's threshold (`≥ 15%` reduction in total `D` with `≤ 5 pp` energy-recovery drop) is structurally difficult for *any* brake-blending policy to satisfy under the locked definition. In keeping with PRD §14.2, we keep the metric unchanged, report H3 honestly as a miss (`−1.6%` in `D`, `−6.8 pp` in `η_rec`), and flag charging-only throughput as a cleaner metric for future work.

