# RegenDyna: team study guide (deck v2, mid-sem)

Everything on the 30 slides (plus backup material cut from the deck), explained: every picture, line, colour and number, where it comes from, and what the panel might ask.
**Everyone reads §1–3.** Then read your part's slides in §4 carefully, and skim the rest so you can cover for a teammate.
The spoken words are in `SCRIPT.md` and the four files in `script/`; this file explains what sits behind them.

| Part | Slides | Read closely |
|---|---|---|
| I · The problem | 1–11 | §4.1 and §5 (literature, read it fully); appendix: heat or charge, city stops |
| II · The physics | 12–16 | §4.2; appendix: forces, gears, motor curve, blending, battery circuit, stress penalty |
| III · The learning | 17–22 | §4.3, §2 (RL crash course); appendix: two worlds |
| IV · What we found | 23–30 | §4.4, §6 (training); appendix: six failures, planning test |

---

## §1 · Crash course: the car side (for us CS people)

**Regenerative braking.** An electric motor run backwards is a generator. When the car slows, the wheels turn the motor, the motor makes current, and the current charges the battery. The motor's resistance to being turned is what brakes the car. **Friction braking** is the ordinary disc brake: pads (in the caliper) squeeze a disc, and the car's kinetic energy turns into heat in the disc, which is lost.

**Why not always regen?** Because the motor and battery can't absorb unlimited braking:
- The motor has a maximum torque (and a maximum power at high speed).
- The battery can only accept so much charging current. That current is lower when the battery is nearly full, too cold or too hot.
- At very low speed the motor produces almost no voltage, so regen fades out and friction finishes the stop.
- Hard charging (high current) heats the battery and ages it.

So real cars **blend**: the motor takes what it can, and the friction brake supplies the rest.

**Units you'll hear**

| Term | Meaning | Our numbers |
|---|---|---|
| Torque, N·m | Turning force. Braking torque at the wheel slows the car. | Motor max 250 N·m; at the wheel ≈ 2180 N·m |
| Wheel-side | All our torques are measured at the wheel, after the gearbox. | — |
| Gear ratio G | Motor turns per wheel turn. Multiplies torque, divides speed. | 9 |
| Wh, kWh | Energy. 1 kWh = 1000 Wh = 3.6 MJ. | Pack 40.1 kWh |
| SOC | State of charge: 0 = empty, 1 = full. | Regen cut from 0.90, zero at 0.98 |
| Ah | Battery capacity in amp-hours. | 113 Ah |
| C-rate | Current divided by capacity. 1 C = 113 A = full charge in 1 h. | Max regen current 1.5 C = 170 A |
| T_b | Battery temperature (°C). | Full current 15–40 °C |
| T_req | The driver's requested braking torque at the wheel. | Braking means T_req > 50 N·m |
| u | Our decision: the share of T_req asked from the motor. | 0, 0.1, …, 1.0 |
| Deficit | Braking requested but not delivered (friction lag). | Penalised in the reward |

**Simulink.** MATLAB's block-diagram simulator. Our model `ev_regen.slx` simulates the car, motor, brakes and battery every 10 ms (solver ode3) and logs one row per second.

---

## §2 · Crash course: the RL side (for everyone)

**The loop.** Every second the **agent** sees the **state** s (11 numbers), picks an **action** a (one of 11 values of u), and gets a **reward** r (a number: energy gained minus penalties). Then the world moves to the next state s′.

**Return.** The total reward over the drive. With a **discount** γ = 0.99, a reward k seconds away counts γᵏ times as much. γ = 0.99 means the agent effectively looks about 1/(1−γ) = **100 seconds** ahead. That's how it can "see" that hard regen now makes the battery hot or full later.

**Q-value.** Q(s, a) = the return the agent expects if it takes action a now and acts well afterwards. If you know Q, the best action is simply the one with the largest Q. Our **Q-network** is a neural network that outputs all 11 Q-values at once.

**How Q is learned (the Bellman target).** For one logged lesson (s, a, r, s′):
target = r + γ · max over a′ of Q(s′, a′). Nudge Q(s, a) toward the target. Repeat on millions of samples.
*Worked example from our real data* (drive r0_p10_s0005, second 78): action u = 0.7, reward 0.183, the network's best score in the next state was 26.32. Target = 0.183 + 0.99 × 26.32 = **26.24**. The network had said 26.71, so its weights move slightly down toward 26.24.

**Variants we use**
- **DQN** (Deep Q-Network): Q-learning with a neural network, a buffer of stored lessons, and a slowly-updated copy of the network (the *target network*) to compute stable targets.
- **Double DQN**: picks the best next action with the main network but scores it with the target network. This reduces the max-operator's habit of over-estimating.
- **Action masking**: when the car isn't braking, only u = 0 is legal, and the max in the target only looks at legal actions.
- **Offline / batch RL**: we learn from logs that were already recorded, not by trial and error inside Simulink while training. That's cheaper, but it has a known failure mode: Q-values for actions that are rare in the logs can be badly wrong and nothing corrects them (slide 24).
- **CQL** (Conservative Q-Learning): adds a loss term that pushes all Q-values down and the logged action's Q up, so rarely-tried actions can't look artificially good. Weight α = 1.
- **Advantage learning** (Bellemare et al., 2016): changes the target to r + γ·maxQ(s′) − α·(maxQ(s) − Q(s,a)), with α = 0.9. Non-best actions get pushed further down, so the gap between the best action and the others gets wider and easier to learn (slide 25).

**Model-based RL and Dyna.** A **world model** is a network that predicts what happens next. **Dyna** (Sutton, 1990) uses it to generate extra imagined experience to train on. **Deep Dyna-Q** = Dyna with a DQN agent. **k** = imagined updates per real update. k = 0 means no imagined practice; k = 5 means five imagined updates per real one.

**Ensemble.** We train five world models on different resamples of the data (bootstrap). Where they agree, trust them. Where they disagree, the prediction is uncertain, so the imagined drive stops.

**Not classification.** There are no "correct u" labels. Each output is a value estimate, not a probability. No softmax.

**Exploration.** To learn what each u does, the logs must contain varied u. Round 0 uses four behaviour policies: random u every second (40 episodes), a random constant u per braking event (30), greedy max-regen (20), and ε-greedy with ε = 0.3 (30).

---

## §3 · How to read the deck's visual language

- **Look**: cyanotype blueprint (an engineering drawing). Each slide is a "sheet". The bottom-right title block shows the act, the sheet ID (RD-13) and "SHEET 13 / 30".
- **Colours always mean the same thing**: **yellow (volt) = recovered energy / regen / our agent**; **red = friction heat, failures, gaps**; **cyan = battery, cold, current**; white/steel = structure and other controllers.
- **Hatching**: diagonal lines fill an area. Red hatching = friction. Yellow hatching = "partial". Grey hatching = "not stated".
- **`src` line** (bottom left): tells you which file every number on that slide comes from (config files, `limits.py`, `reward.py`, the dev metrics CSV, Simulink logs). If asked "where does this number come from", read the src line.
- Plots are drawn **live from the same equations as our Python code**, using `deck_data.js`, which `build_data.py` generates from `config/` and `reports/`. Nothing is hand-typed except four numbers from our status log (82.9, 71.5, 1194, 7).
- Moving dots along a path = energy or signal flowing.

---

## §4 · Slide by slide

### 4.1 · Part I: The problem (slides 1–11)

#### Slide 1 · Cover
![](stills/s01.jpg)
- **What you see:** "RegenDyna", ME3106, IIT Patna 2026, and a **PARTS LIST** table (as on a drawing's bill of materials) with the six names and roll numbers. Top right: a small pinion driving a big gear, with yellow energy dots riding the rim.
- **Meaning:** branding only. The gears hint at the 9:1 reduction (the appendix note "Gear reduction").

#### Slide 2 · Title
![](stills/s02.jpg)
- **What you see:** a motor drawn in cross-section: the outer ring of rotor slots, the toothed stator, 12 yellow dots (permanent magnets: our motor is a PMSM, a permanent-magnet synchronous motor) and a 5-bolt hub. A red **caliper** slides in and clamps the rim; red heat waves rise. A yellow flow goes from the motor into a battery that slowly fills.
- **Meaning:** one wheel, two ways to stop it. Caliper = heat (lost). Motor = charge (kept). Our controller decides the split every second.

#### Slide 3 · Part I card: "The problem"
![](stills/s03.jpg)
- Each part opens with a card: a big Roman numeral, the part's title, a one-line summary and a small moving mechanism. Here a car rolls down a hill and leaves energy dots behind. The footer of every following slide shows the part name (I · THE PROBLEM).

#### Slide 4 · Ghat descent
![](stills/s04.jpg)
- **What you see:** an S-shaped hill, 12 km long at −7 %, height drop Δh = 840 m. A car rolls down. A counter shows the energy gravity has released so far (reaches **3.66 kWh**), and a battery icon shows that as a share of the pack (**9.1 % of a 40 kWh pack**).
- **The maths:** E = m·g·Δh = 1600 × 9.81 × 840 = 13.2 MJ = 3.66 kWh. Δh = 12 000 m × 0.07 = 840 m. Pack = 355 V × 113 Ah = 40.1 kWh.
- **If asked "is all of it recoverable?":** no. Drag and rolling resistance take part of it, the motor and battery have losses, and the limits on slides 13–14 cap regen. 3.66 kWh is the upper bound the brakes and losses must absorb.

#### Slide 5 · 26 sources, four families
![](stills/s05.jpg)
- **What you see:** four stacks of sheets: **A 5 reviews, B 8 classical · MPC, C 6 learning-based (yellow: the family we build on), D 7 industry · battery**.
- Details of every source are in §5.

#### Slide 6 · What the 26 sources taught us
![](stills/s06.jpg)
- **What you see:** four columns, one per family (C in yellow, as on the previous slide). Each has three findings, tagged with the papers that support them. Subtitle: "Rules are safe but blind to the battery. Learning adapts, but is data-hungry and often drops the safety guarantee."
- **A · Reviews:** A1, A4: deep RL is data-hungry and compute-heavy. A3: safety and the sim-to-real gap are open. A2, A5: battery stress is left out of the objective. → *why we use a world model (R4) and put stress in the reward (R2).*
- **B · Classical:** B1: the industry rule (regen to the limit, friction does the rest). B2, B4: fuzzy and game-theory splits are tuned per braking event (no look-ahead). B5: MPC sees only a short horizon and needs heavy online compute. → *why we need look-ahead (R1) but keep a rule-style safety layer (R3).*
- **C · Learning:** C1 (SAC) penalises battery ageing: the closest work to ours. C2, C3 (TD3, DDPG) see only speed and SOC. None of C1–C6 has battery temperature, data cost or unseen tests. → *what we add: K1, K4, K6.*
- **D · Industry/battery:** D1 Tesla limits regen when cold or full; D2 Bosch guarantees the driver's braking; D5, D6 regen pulses heat the pack and plate lithium. → *the physics is real, so the controller must see temperature and SOC.*
- **If asked "how is your work different from C1?":** C1 has no battery-temperature input, doesn't report its data budget, and tests on the cycles it trained on. We add all three, plus a guaranteed-braking layer.

#### Slide 7 · Seven criteria
![](stills/s07.jpg)
- **What you see:** seven icons with labels.

| K | Icon | Criterion | Marked "yes" when the paper… |
|---|---|---|---|
| K1 | thermometer | battery temperature as an input | feeds battery temperature to the controller (not just a fixed cut-off) |
| K2 | battery + lightning | battery stress in the goal | penalises ageing, high C-rate or heat in what it optimises |
| K3 | curve with a flag | looks ahead, whole drive | accounts for how regen now changes later limits |
| K4 | stack of discs | data cost reported | says how many simulated steps/episodes/km training needed |
| K5 | shield | braking always delivered | a non-learned layer guarantees the requested deceleration |
| K6 | road with "?" | tested on unseen driving | evaluates on drive cycles not used in training |
| K7 | staircase | beats a one-step rival | compares against a controller with the same goal but no look-ahead |

- Only the **13 controller papers (B1–B7, C1–C6)** are scored. Reviews (A), B8 (an evaluation-method paper) and industry/battery sources (D) are "not checked".

#### Slide 8 · Comparison matrix
![](stills/s08.jpg)
- **What you see:** 13 rows × 7 columns. Solid yellow = yes, yellow hatching = partial, empty = no, grey hatching = not stated. The bottom row counts the yeses: **K1 0, K2 1, K3 0, K4 0, K5 8, K6 0, K7 2**. The four columns with zero yes (K1, K3, K4, K6) are boxed in red.
- **Reading the rows:**
  - B1–B7 (classical): all meet K5 (braking guaranteed) and nothing else. B5 (MPC) is partial on K3 because it looks a short horizon ahead.
  - C1 (SAC): the strongest learning paper. Yes on K2 (penalises ageing), partial on K3, yes on K7.
  - C2 (TD3): yes on K7 only.
  - C5: partial on K1. It uses *ambient* (weather) temperature, not battery temperature. It also has K5.
  - C3, C4, C6: nothing.
- **Insight:** the learning-based papers usually *lose* the braking guarantee (K5) that the classical ones have. Our safety layer (slide 15) keeps it.

#### Slide 9 · The gap
![](stills/s09.jpg)
- "No published controller meets **K1 K3 K4 K6**": battery temperature, look-ahead, data cost, unseen driving. "These four gaps are the problem we chose."
- **Careful wording:** "no source *in our review of 26*". Don't claim "no paper in the world".

#### Slide 10 · Gaps → requirements
![](stills/s10.jpg)
- Lines connect criteria (left) to requirements (right):

| Req | Requirement | From | Evidence sources |
|---|---|---|---|
| R1 | Use battery temperature and charge; plan for later limits | K1, K3 | B1, B2, B4, D1, D5 |
| R2 | Trade recovered energy against battery stress | K2 | A2, A5, D6 |
| R3 | Never under-deliver the requested braking | K5 | A3, B7, D2 |
| R4 | Learn from a small simulation budget | K4 | A1, A3, A4, A5, C1 |
| R5 | Prove it on unseen driving against a one-step rival | K6, K7 | A1, A2, A3, B3 |

#### Slide 11 · Problem statement
![](stills/s11.jpg)
- The sentence types itself in. Each requirement phrase is underlined and tagged R1–R4. Bottom: "R5 → the evaluation".
- **Why R5 isn't in the sentence:** it's how we *test* the controller, not what the controller *is*.

### 4.2 · Part II: The physics (slides 12–16)

#### Slide 12 · Part II card: "The physics"
![](stills/s12.jpg)
- Summary line: regen limits · safety layer · battery heat. Mechanism: a planetary gear set (ring 40 teeth, three planets of 12, sun of 16, yellow) with the ring held fixed. It's decorative; our model uses one fixed 9:1 ratio.

#### Slide 13 · Four limits, the smallest wins  ★ most important physics slide
![](stills/s13.jpg)
- **Axes:** vehicle speed (km/h) vs wheel torque (N·m), at **25 °C, SOC 50 %**.
- **Lines:**
  - **① white = motor limit** (the appendix note "Motor torque–speed envelope" in wheel units: flat 2183 N·m, then falling above ~55 km/h).
  - **② cyan = battery current limit**: the battery accepts at most **1.5 C = 170 A**. Power = V·I is fixed, and power = torque × wheel speed, so the allowed torque falls as 1/speed: T = V_nom·I_max / (ω_wheel·η_rg), with η_rg = 0.85.
  - **③ SOC, temperature** shrink ② (next slide).
  - **④ low speed**: the hatched band on the left. Regen is zero below 5 km/h and ramps to full at 15 km/h.
  - **Yellow = what you actually get** = min(①, ②) × fades. The yellow fill is the region regen can cover.
- **The equation (eq. 6 in our PRD):** T_rg_max = f_v(v) · min( T_max(ω_m)·G·η_d , V_nom·I_chg_max / (ω_w·η_rg) ), with I_chg_max = 1.5C · f_SOC · f_T.
- **Key point:** at 50 km/h the limit is **1,580 N·m ≈ 0.32 g** deceleration. Above ~36 km/h the **battery** (cyan), not the motor, is the binding limit under these conditions.
- **If asked "what's 0.32 g?":** decel = T/(r·m) = 1580/(0.31 × 1600) = 3.19 m/s² = 0.32 g. Normal city braking is around 0.1–0.3 g, so regen covers most gentle braking; harder stops need friction.

#### Slide 14 · Derating: full, cold or hot battery
![](stills/s14.jpg)
- **Left, f_SOC vs SOC:** 1 up to **90 %**, falls to **0 at 98 %** (red hatch: "full → no room"). A full battery can't take charge.
- **Right, f_T vs battery temperature:** 0 below **0 °C**, ramps to 1 at **15 °C**, flat to **40 °C**, back to 0 at **50 °C**. Cyan hatch "cold: lithium plating", red hatch "hot: ageing".
- **Physics:** charging a cold Li-ion cell makes lithium deposit as metal on the anode (plating). That's permanent capacity loss and a safety risk. High temperature speeds up side reactions (ageing). Real cars do this too: Tesla's manual (source D1) says regen is limited when the battery is cold or full.
- These factors multiply the battery current limit ② on slide 13.

#### Slide 15 · Safety layer: every policy stops the car the same way
![](stills/s15.jpg)
- **Diagram:** DRIVER (T_req) → knob **u** (animates through values) → **MOTOR** gets min(u·T_req, T_rg_max) → **CALIPER** gets T_req − measured regen. Right: a bar whose yellow (regen) and red (friction) parts change with u, but the **total = T_req** never changes.
- **Why it matters:** the learned policy can't make the car brake less. It only decides *where the energy goes*. This is our answer to K5/R3 (safety), and it means **the car's motion is identical under every policy**. That's also what makes our comparisons fair: same speed trace for every controller.
- **If asked "what if the agent asks for more regen than available?":** the motor is capped at T_rg_max, and the caliper covers the difference because it is computed from the *measured* regen, not the requested one.

#### Slide 16 · Heat balance (time-lapse)
![](stills/s16.jpg)
- **What you see:** a pack of 32 cells warming from cyan to red. Heat in: **I²·R0 ≈ 1.0 kW at 1 C** (fast flow, left). Heat out: **hA·ΔT, only 25 W/K** (slow flow, right). Pack heat capacity **C_th = 120 kJ/K**. Readout: **+8.2 °C after 18 min** of steady 1 C charging; it would settle **41 K above the air**. One second on screen = two minutes of driving.
- **Lumped thermal model:** C_th · dT_b/dt = I²R0 − hA·(T_b − T_amb). Time constant C_th/hA = 4800 s = **80 minutes**.
- **Insight:** heat goes in fast and leaves slowly. Heat from regen now is still there minutes later, which lowers f_T and raises the stress penalty. This is the physical reason for look-ahead.

### 4.3 · Part III: The learning (slides 17–22)

#### Slide 17 · Part III card: "The learning"
![](stills/s17.jpg)
- Summary line: the decision · the reward · the agent and how it practises. Mechanism: a small neural network with signals rippling through; one output glows (the chosen action). Footer of the following slides: III · THE LEARNING.

#### Slide 18 · The decision: one knob, eleven clicks
![](stills/s18.jpg)
- Dial 0.0 … 1.0. The needle clicks through 0, 0.3, 0.8, 0.5, 1.0, 0.7. Text: "u is the share of braking the motor does. Friction always does the rest. u ∈ {0, 0.1, …, 1.0} · 1 Hz while braking."
- **Why discrete:** DQN needs a finite action set, 11 levels are fine-grained enough, and masking is easy. **Why 1 Hz:** fast enough for braking events (several seconds long). The 10 ms simulation holds u constant over the second (zero-order hold).

#### Slide 19 · Reward: one gain, four costs
![](stills/s19.jpg)
- **What you see:** a balance beam. Left pan: a yellow energy ingot **+0.1 · E_rec** (per Wh recovered). Right pan: four red weights drop in: **−1.0 · stress** (charge rate above 0.5 C), **−0.05 · over-temp** (above 45 °C), **−0.05 · chatter** (jumping u), **−2.0 · deficit²** (braking shortfall, red: the heaviest).
- **Full formula:** r = 0.1·E_rec − 1.0·g(T_b)·max(0, c̄ − 0.5)² − 0.05·|u_t − u_{t−1}|·1[braking at t−1] − 0.05·max(0, T_b − 45)² − 2.0·δ̄²
- **"Computed only in reward.py, from logged physics":** Simulink only logs physics. Python scores it. So changing the reward never needs a new simulation (decision D5).
- **No SOC term:** we don't reward keeping SOC high; energy recovered already captures that.

#### Slide 20 · Why RL: today's regen sets tomorrow's limit
![](stills/s20.jpg)
- Three panels: **Regen hard now** → **Pack heats and fills** (thermometer rises, battery fills) → **Less regen later** (the limit bar shrinks).
- Subtitle: a one-second optimiser can't see this chain; the agent values ~100 s ahead (γ = 0.99).
- **This is the core argument for RL** over the one-step optimiser B3.

#### Slide 21 · Q-network
![](stills/s21.jpg)
- **11 inputs** (top to bottom): speed, brake request, braking?, grade, grade ahead, SOC, battery temp, air temp, regen available, last u, last current. **Two hidden layers of 256** (ReLU). **11 outputs** = one score per u (u = 0.0 … 1.0). The highlighted one is "pick the largest".
- Small print: "bars illustrate the shape of the output, not logged values".
- **Input details:** speed, grade, battery temperature and air temperature are z-scored using statistics from the Round 0 training split only. Brake request ÷ 5000. "Regen available" = T_rg_max / T_req, clipped to [0, 2]. Last current ÷ (1.5 × 113).
- **Training settings:** Adam, learning rate 3e-4, batch 256, Huber loss, gradient clip 10, soft target update τ = 0.005, 100k updates, seeds 0, 1, 2.

#### Slide 22 · Deep Dyna-Q: practise on imagined drives
![](stills/s22.jpg)
- **Top row:** SIMULINK (real physics, 10 ms; slow and costly) → **real logs** → **AGENT (Double DQN)**, "learn from real data".
- **Bottom:** the logs also train **5 WORLD MODELS (battery only)** → a gate labelled **accuracy gates** opens → cyan flow of **imagined 20 s drives, ×5 per real update** into the agent.
- **World model:** learns p(Δz, y | z, x, u), where z = battery state (SOC, T_b, V1), x = exogenous inputs (speed, request, grade… replayed from real logs) and u = action. It has 13 inputs and 7 outputs (ΔSOC, ΔT_b, ΔV1, E_rec, mean current, mean C-rate, deficit), each a Gaussian (mean + variance). Each model is 3 × 200 SiLU layers trained with Gaussian negative log-likelihood. All 5 are retrained from scratch every round.
- **"Battery only" is the key idea** (factored model, D9): we don't let the network imagine the road or the driver. Those come from real logs, so the model has far less to get wrong.
- **Gates (all must pass, otherwise k is forced to 0):** one-step R² ≥ 0.95 for ΔSOC, ΔT_b and E_rec; 20-step SOC error < 0.005; 20-step T_b error < 0.5 K; 2σ coverage 90–98 %.
- **Rollouts:** 512 imagined drives every 1000 updates, horizon H = 20 s, 80 % starting in the 5 s before a braking onset, a random member predicts each step, and the drive stops if the members disagree more than 2× their usual amount. Imagined data goes into a separate 400k buffer and is never mixed with real data.

### 4.4 · Part IV: What we found (slides 23–30)

#### Slide 23 · Part IV card: "What we found"
![](stills/s23.jpg)
- Summary line: what broke · results on 20 unseen dev scenarios. Mechanism: a gauge 0–100. The yellow needle settles at **85.6** (our agent's dev return); the cyan tick marks **89.3** (B1, always max regen). It previews the leaderboard.

#### Slide 24 · Q-values exploded
![](stills/s24.jpg)
- A red bar grows to **1,194** ("what the agent believed"), then a cyan **CQL** clamp crushes it to **true scale ≈ 7**.
- **Why it happens:** offline data + a max over 11 actions. Actions that are rare in the logs get random over-estimates, the max picks them, the target inherits the error, and it compounds through bootstrapping (the "deadly triad": function approximation + bootstrapping + off-policy data).
- **CQL:** loss += α·(logsumexp over a of Q(s,a) − Q(s, a_logged)), α = 1. It is the PRD's documented divergence fallback (decision D10), recorded as change C1 in `docs/PRD_CHANGELOG.md`.
- **Side effect:** caution. CQL prefers actions seen in the data. This may explain part of the timid behaviour on slide 27.

#### Slide 25 · The action gap (vernier caliper)
![](stills/s25.jpg)
- A vernier caliper measures "value of one braking second ≈ 26". A magnifier shows the **0.1** difference between choices. Bottom: **71.5 → 85.6** ("advantage learning widens the gap").
- **Meaning:** u = 1 vs u = 0.6 changes the Q-value by about 0.1, below the network's fitting error. Before the fix, Q-values in a typical braking state were jagged (u = 0.5: 27.1, u = 0.6: 25.6, u = 0.8: 27.2), so the pick was partly noise. After advantage learning (α = 0.9) they spread to 6.6–11.3 with u = 1 clearly on top.
- **71.5 → 85.6** is the mean dev return of the k = 0 agent over 3 seeds (85.0 / 88.1 / 83.8 after the fix).

#### Slide 26 · Leaderboard
![](stills/s26.jpg)
- **Mean return on 20 unseen dev scenarios; agents averaged over 3 seeds.**

| Controller | What it does | Return | η_rec (share of braking energy recovered) | Energy recovered (Wh, mean per scenario) |
|---|---|---|---|---|
| B1 always max regen | u = 1 always | **89.3** | 0.885 | 962 |
| B3 best this second | one-step optimiser of the same reward | **88.8** | 0.882 | 958 |
| **Our agent** (DQN k=0 + CQL + advantage learning) | learned | **85.6** | 0.857 | 923 |
| Agent + imagined practice (Dyna k=5) | learned + world model | **81.9** | 0.806 | 884 |
| B2 production-style rule | rule-based, rate-limited ±0.2/s | **67.4** | 0.654 | 732 |
| B0 friction only | u = 0 | **−3.5** | 0 | 0 |

- **What "return" means here:** the sum of rewards over a scenario. Most of it is 0.1 × Wh recovered, minus penalties. Example: B1 ≈ 0.1 × 962 = 96, minus ~7 in penalties ≈ 89.
- **Why B0 is negative:** no energy, but still deficit and other penalties.
- **Dev set ≠ test set:** dev scenarios (seeds 5001–5020) come from the same kind of driving as training but are episodes the agent never saw. The real exam, the held-out test cycles T1–T5, has **not** been run.
- **Honest read:** the agent beats the production-style rule by a wide margin (+27 %) and is 4 % below max regen. On training-like driving (moderate temperatures, rarely a full battery) max regen is nearly optimal, so there's little room to beat it. The look-ahead advantage should show in hot and long-descent cases (T3, T4).

#### Slide 27 · Replay: on a cold battery it backs off for nothing
![](stills/s27.jpg)
- **Real Simulink log, dev scenario 5010, battery at 16.9 °C, 180 s.** Top: speed (white) with braking request (dark bars). Middle: **regen share u**, grey = B1 (1.0), yellow = our agent (holds **0.7**). Bottom: cumulative recovered energy. Counters: **B1 98 Wh, agent 65 Wh**.
- **Diagnosis:** at 16.9 °C, f_T = 1 (full current allowed) and the charge rate never passes 0.5 C, so the stress penalty is zero. Backing off saves nothing and loses a third of the energy. Likely cause: the agent learned "cool battery → stress multiplier g is higher" (g(17 °C) ≈ 1.5) and over-generalised, plus CQL's caution. **This is the agent's main weakness, and we can point to exactly where it happens.**

#### Slide 28 · K1–K7 applied to us
![](stills/s28.jpg)

| Group | K | On screen | Stamp |
|---|---|---|---|
| Method built and documented | K1 | Battery temperature informs each decision | BUILT |
| | K2 | Reward penalises battery stress and heat | BUILT |
| | K3 | Agent scores future reward, not just this second | BUILT |
| | K4 | Training data cost is reported: 120 Round 0 drives | REPORTED |
| | K5 | Safety layer assigns remaining braking to friction | BUILT |
| Outcome checks | K6 | Evaluate on held-out drive cycles T1–T5 | PLANNED |
| | K7 | Beat the same-reward, one-step controller B3 | NOT MET YET |

Takeaway on screen: "The method is built; held-out validation and beating B3 remain open."

- K3 in Q&A: γ = 0.99 weights reward roughly 100 s ahead. "BUILT" does not claim that looking ahead has paid off yet. That claim is H2.
- K4 in Q&A: the frozen result uses the 120 Round 0 drives. The planned budget is 180 (two refresh rounds of 30), and those rounds haven't run.
- K5 in Q&A: the controller assigns the remaining request to friction, but brake lag can still cause a brief deficit. H4 measures it.

#### Slide 29 · Hypotheses: we report misses as misses
![](stills/s29.jpg)
- **H1 · Does imagined practice help? PLANNED.** Target: at 20 and 40 real drives, planning improves return by ≥ 10 %. On validation so far (120 drives) we got 85.6 with no imagined practice and 81.9 with five imagined updates per real update (k = 5). The control run had no imagination and 6× the updates, and scored 82.9, so most of the drop comes from extra updates. The equal-budget test is planned.
- **H2 · Does look-ahead beat the one-step rival? NOT MET YET.** Target: agent ≥ B3 overall, and strictly better on the hot (T4) and descent (T3) tests. On validation: agent 85.6, B3 88.8. The held-out hot-battery and long-descent cases haven't been run.
- Footer on screen: "All figures here are from 20 validation scenarios. Final T1–T5 results are planned."
- H3 (≥ 15 % less degradation than B1 with ≤ 5 pp less recovery) and H4 (deficit > 5 % in < 0.5 % of braking steps) are defined on the held-out test set.

#### Slide 30 · Thank you
![](stills/s30.jpg)
- The wheel coasts to a stop and its energy flows into the pack. "Every number in this deck is computed from our configs and logs."

---

---

## Appendix · Backup material cut from the deck (know it, don't present it)

These slides were cut to keep the talk to about 10 minutes. The panel may still ask about them; whoever presents the related part answers.

#### Heat or charge
- **What you see:** a spinning wheel. Left (red): energy flows into the caliper, which glows, labelled **Friction**. Right (yellow): energy flows into a filling battery, labelled **Regen**.

#### City stops vs hills
- **What you see:** one small yellow bar = one stop from 60 km/h = **62 Wh**. Then bars count up to **59**: one ghat descent equals 59 city stops of energy.
- **The maths:** ½mv² = ½ × 1600 × (16.67 m/s)² = 222 kJ = 61.7 Wh. 3662 / 61.7 ≈ 59.
- **Key message:** hills are where the split matters. On a long descent the battery can fill or heat up halfway down. That sets up why we need look-ahead.

#### Five forces
- **What you see:** a car on a slope drawn at the true 7 %. Arrows: **F_drag** ½ρC_dAv² = **115 N**; **F_brake** (big red arrow, "whatever stops the car"); **F_roll** C_rr·m·g = **157 N**; **m·g·sin θ** = **1096 N** (cyan, pushing downhill); weight **m·g = 15.7 kN** down. Bottom: Newton's 2nd law along the road: m·dv/dt = F_traction − F_brake − F_drag − F_roll − m·g·sin θ.
- **Values** (at 60 km/h): ρ = 1.2 kg/m³, C_d = 0.3, A = 2.3 m², C_rr = 0.01, m = 1600 kg.
- **Insight:** on the slope, gravity's pull (1096 N) is ~10× drag. That's why the descent carries so much energy.
- **If asked "what is F_traction?":** the motor's driving force. It's zero (or negative, when it regens) while braking.

#### Gear reduction
- **What you see:** a small yellow pinion (motor) drives a large gear through two 3:1 stages (the hidden gear is dashed, as on a drawing). The torque readout counts up from 250 to **2,183 N·m**.
- **The maths:** T_wheel = T_motor × G × η = 250 × 9 × 0.97 = 2182.5 N·m. At 60 km/h: wheel ω = v/r = 16.67/0.31 = **54 rad/s**; motor ω = 54 × 9 = **484 rad/s** (≈ 4620 rpm).
- **If asked "why two 3:1 stages?":** only for the drawing (3 × 3 = 9). The model uses a single ratio of 9.

#### Motor torque–speed envelope
- **What you see:** x = motor speed (rad/s, up to 1257 = 12 000 rpm), y = max torque. Flat at **250 N·m** up to **base speed 440 rad/s ≈ 55 km/h** (hatched area: TORQUE-LIMITED), then falling as 110 000/ω (POWER-LIMITED · 110 kW). A dot rides the curve.
- **Formula:** T_max(ω) = min(250, 110 000/ω). Base speed = P/T = 110 000/250 = 440 rad/s.
- **Insight:** the same curve limits regen braking. At high speed the motor can't brake hard electrically.

#### Brake blending over one event
- **What you see (7 s, played back in real time):** white line = driver request T_req (ramps up at 0.4–1 s, holds, releases at 5.6–6.2 s). **Yellow area = regen** (capped at 75 % of the request in this illustration). **Red hatched area = friction**, filling the rest. At ~3.2 s the regen limit drops to zero (as if the battery hit a limit), and friction must take over. The circled dip is the **DEFICIT**.
- **Why the dip:** the motor responds in **0.02 s** but the hydraulic friction brake has a **0.15 s** lag. For a moment, total braking < request.
- **Small print on the slide:** "illustration simulated from the config lags, not a logged episode".
- **Link to results:** the deficit is penalised as −2.0 · δ̄² (the biggest weight). Friction lag at braking onsets causes deficit even for friction-only braking (B0), so it's partly unavoidable.

#### Battery equivalent circuit (ECM)
- **Circuit:** voltage source OCV(SOC) → resistor **R0** → parallel **R1 ‖ C1** → terminals (+/−). Cyan dots = charging current.
- **Equation:** V = OCV(SOC) − I·R0(T) − V1 (current positive when discharging).
- **Values:** 96 cells in series, **355 V, 113 Ah**. OCV 3.0–4.18 V per cell. **R0 = 0.08 Ω** at 25 °C (×2 at 0 °C, ×0.85 at 45 °C). **R1 = 0.03 Ω, C1 = 700 F, τ = R1·C1 = 21 s.**
- **Meaning:** R0 = instant voltage drop and heat. The RC pair = slow polarisation (voltage that builds up over ~20 s). V1 is the RC pair's voltage, one of the 3 battery states the world model learns: z = (SOC, T_b, V1).
- **If asked "why this model?":** it's the standard, simplest model that captures voltage response, losses and the heat source. It's our own 4-equation model (PRD decision D2), not a black-box block.

#### Stress penalty
- **Axes:** charging C-rate c̄ vs penalty per second. Dashed line at **0.5 C**: free below. Three curves: **5 °C ×2.33 (cyan), 25 °C ×1 (yellow), 45 °C ×2 (red)**.
- **Formula:** stress = 1.0 · g(T_b) · max(0, c̄ − 0.5)², with g(T) = 1 + max(0, (25 − T)/15) + max(0, (T − 35)/10).
- **Key fact (tested in our code):** balancing +0.1/Wh against this cost, the one-second optimum charge rate is about **1.06 C at 25 °C** and **0.78 C at 45 °C**.

#### Two worlds that only share files
- Left box **MATLAB · Simulink**: `ev_regen.slx` (car + battery, 10 ms), `run_batch.m` (whole episodes), `policy_block.m` (hand-written MLP, 1 Hz). Right box **Python**: `dataset.py · reward.py` (re-score logs any time), `ensemble.py · dream_env.py` (world model, imagined drives), `dyna_dqn.py` (the agent). Files fly between them: **.parquet** episode logs →, ← **.mat** Q-net weights.
- **Why no live bridge:** simpler and reproducible, every episode is archived, and there's no MATLAB Engine dependency (D1). The policy runs in Simulink as plain matrix maths in a MATLAB Function block (D11).
- **Parity tests:** limits computed in MATLAB and Python agree to 1e-9 on a 10k-point grid; the Q-net forward pass agrees to 1e-5 on 1000 states.

#### Six failures, each found by measuring

| # | Failure | Symptom | Fix |
|---|---|---|---|
| 1 | Fake deficits | divide by ~0 at pedal onset (deficit as a ratio of a tiny request) | guard the ratio; count deficit only while T_req > 50 N·m |
| 2 | Q-values explode | 1,194 vs a true scale of ~7 | CQL penalty (slide 24) |
| 3 | CQL on dreams | with CQL also on imagined data, each seed locked onto one arbitrary u (returns 77.6 / 34.5 / 14.1) | CQL on real data only |
| 4 | Broken B3 | the one-step baseline always picked u = 1 (it was B1 in disguise) | fixed its search (predicted deficit 0) |
| 5 | Inputs differ | Simulink's state ≠ training state (T_req was a 1 s mean in the logs, instantaneous in Simulink); 94 % action agreement | log T_req at interval start, true previous-second current → 100 % |
| 6 | Tiny action gap | 0.1 difference on a total of ~26 | advantage learning (slide 25) |

#### Does imagined practice help? Not yet
- A number line 79–88 with three dots: **85.6** (k = 0, 100k updates, yellow), **82.9** (k = 0, 600k updates, white), **81.9** (k = 5: 100k real + 500k imagined, red). The hatched band = the spread of k = 5 seeds (80.1–83.8). Brackets: **−2.7 just from more updates**, **−1.0 from imagined data, inside seed noise**.
- **The logic:** k = 5 does 6× the gradient updates. To separate "imagination" from "more updates", we trained k = 0 with 600k updates too. It dropped to 82.9 by itself (over-training on fixed data). So most of the drop isn't caused by imagination.
- **History (in case asked):** before advantage learning, planning *helped* (k = 5: 75.0 vs k = 0: 71.5). With advantage learning both improved and the order flipped.

---

## §5 · The literature review in one page (presentation Part I reads it fully; everyone else skims)

⚠️ **Name clash:** in the literature, **B1–B8 are papers** (B1 = MathWorks rule). In our results, **B0–B3 are our baselines** (B1 = max regen). If asked "B1", check which one is meant.

**A · Reviews (not scored)**
- **A1** Prakash 2025, *AI & ML in regen braking* (Frontiers AI): six AI families; deep RL is held back by data hunger, compute and poor interpretability; calls for benchmarks. → R4, R5
- **A2** Wei et al. 2025, *System integration to intelligent control* (Energies): pulsed high-current charging drives lithium plating; no standard evaluation. → R2, R5
- **A3** Frontiers 2025, *RL in EV energy management*: open problems are sample efficiency, safety and the sim-to-real gap. → R3, R4, R5
- **A4** CJME 2024 survey, *RL for hybrid power systems*: model-free RL is data-hungry; model-based RL suffers from model error and compute. → R4 (this is why we use a *battery-only* world model)
- **A5** 2025 review, *RL-based EMS for HEVs*: battery ageing/stress is left out of objectives. → R2, R4

**B · Classical controllers (all YES on K5 only)**
- **B1** MathWorks rule: regen up to the motor limit unless SOC is full or speed is low; friction covers the rest. The industry baseline. → R1
- **B2** Fuzzy control (MDPI Vehicles 2024): smoother blending, hand-tuned, no battery temperature. → R1
- **B3** Fuzzy neural network: marginal gain; trained and tested on the same cycles. → R5
- **B4** Game theory (Li et al. 2024): Nash split, ~4 % more recovery, but solved per braking event (no look-ahead). → R1
- **B5** MPC for a hybrid bus: short preview horizon (K3 partial); needs an accurate model and heavy online compute.
- **B6** MPC for in-wheel motors (Huang & Wang 2012): yaw stability; ignores the battery.
- **B7** Safety-critical regen (Energy 2018): friction overrides regen in emergencies. → R3
- **B8** Evaluation methodology (2016): defines recovery-efficiency metrics (we use η_rec). Not scored.

**C · Learning-based**
- **C1** MPE-SAC (multi-objective SAC): penalises ageing (K2 yes), partial look-ahead, compares to a baseline (K7 yes); no temperature input, no data cost, no unseen cycles. The closest prior work to ours.
- **C2** Fuzzy-TD3 for electro-hydraulic braking: less torque ripple than PID (K7 yes); no battery health, no data cost.
- **C3** DDPG for light EVs: only speed and SOC as inputs; no safety layer.
- **C4** Fuzzy Q-learning: tabular, so it can't take more inputs.
- **C5** Weather-adaptive regen: uses *ambient* temperature (K1 partial), has a safety layer.
- **C6** Generic DRL for pure EVs: beats rules in simulation; fails all seven criteria.

**D · Industry and battery physics (not scored, used as evidence)**
- **D1** Tesla Model 3 manual: regen is limited when the battery is cold or full. → R1
- **D2** Bosch regen braking: pedal decoupling guarantees the driver's deceleration. → R3
- **D3** Bosch iBooster: brake-by-wire, near-100 % regen up to 0.3 g, software sets the blend.
- **D4** Automotive IQ: the low-speed regen-to-friction hand-off is hard; pedal feel beats small efficiency gains.
- **D5** Regen and thermal management: regen pulses heat the pack several degrees in minutes. → R1
- **D6** Dynamic loads and ageing: high-current pulses at high SOC or low temperature → lithium plating. → R2
- **D7** Dynamic cycling: brief relaxation can *reduce* degradation, so manage the profile instead of banning regen.

---

## §6 · Training pipeline end to end (presentation Parts III–IV)

1. **Scenarios.** A sampler draws a drive cycle (UDDS, HWFET, US06, NEDC, WLTP; JC08 and MIDC were missing for Round 0), a grade profile, an ambient temperature and a starting SOC.
2. **Round 0 data.** 120 Simulink episodes with the four behaviour policies (§2). Each episode → one `.parquet` (1 row per second) + `.json` metadata. Simulink runs in Normal mode, serially (one licence seat).
3. **Dataset.** `dataset.py` checks the log schema version (v2) and builds transitions (s, a, r, s′, mask) with reward from `reward.py`. Split **by episode**: 108 train / 12 validation, about 140k rows. Normalisation stats are frozen from the train split.
4. **World model** (`ensemble.py`): 5 members, ~3 minutes on CPU; gates checked; σ recalibrated (the simulator is nearly noise-free, so raw σ came out 2–4× too wide).
5. **Agent** (`dyna_dqn.py`, hand-written, about 400 lines): Double DQN + masking + CQL on real batches + advantage learning; k = 0 or 5; 100k updates; seeds 0, 1, 2. Episodes end on a time limit, so we bootstrap through the last step (no terminal state).
6. **Export** (`export_weights.py`): weights + normalisation → `qnet_weights.mat` → `policy_block.m` in Simulink.
7. **Evaluate** (`run_eval.m`): every policy on the same 20 dev scenarios → `data/eval/` → `make_figures.py` → tables and figures. Every run writes `runs/<id>/run.json` (git commit, config hashes, seeds, episode list).

**How the results evolved (dev return, 3-seed mean):**

| Date | Change | k = 0 | k = 5 |
|---|---|---|---|
| 5 Oct | first end-to-end, CQL on real data only | 71.1 | 79.0 |
| 6 Oct | fixed Simulink/Python input mismatch (schema v2) | 71.5 | 75.0 |
| 6 Oct | Round 1 refresh (+30 episodes per seed) | ~72 (no gain) | — |
| 6 Oct | **advantage learning α = 0.9 (frozen for mid-sem)** | **85.6** | 81.9 |
| 6 Oct | k = 0 with 600k updates (control experiment) | 82.9 | — |

Frozen agent: `runs/r0_k0_cql_al0.9_s{0,1,2}`.

---

## §7 · Question bank

**Motivation (Part I)**
- *Why RL and not a lookup table?* The best u depends on future heat and SOC, which depend on today's u. That's a sequential decision problem, and RL optimises the long-term sum. B3 is exactly the "no look-ahead" alternative, and it's our main rival.
- *Is 3.66 kWh realistic?* It's the potential energy m·g·Δh, the upper bound. Drag, rolling, losses and limits reduce what's recoverable.
- *Why braking and not acceleration?* Braking is where energy is either recovered or wasted. The split is a pure energy decision once safety is guaranteed.

**Literature (Part I)**
- *How did you pick the 26 sources?* Four families covering reviews, classical, learning-based and industry/physics; each controller paper scored on the same K1–K7.
- *Isn't C1 already doing what you do?* C1 penalises ageing but has no battery-temperature input, doesn't report its data budget and isn't tested on unseen cycles.
- *Why is K5 met by classical papers but not RL ones?* Classical rules usually keep a friction override; the RL papers let the network output the split directly. We keep a non-learned safety layer.

**Physics (Part II)**
- *Why does the battery limit fall with speed?* Fixed max current → fixed power P = V·I. Torque = P/ω, and ω grows with speed.
- *What's the base speed?* 440 rad/s motor = ~55 km/h vehicle. Below it torque-limited, above it power-limited.
- *Why fade regen below 15 km/h?* The back-EMF is too low to push current into the battery efficiently, and the regen-to-friction hand-off near a stop must be smooth (D4).
- *Where is eq. 6 implemented?* `python/regen/limits.py` and `simulink/regen_limit.m`, checked against each other by a parity test.

**Battery (Part II)**
- *Why is cold charging bad?* Lithium plating: lithium deposits as metal instead of entering the graphite. Permanent capacity loss, dendrite risk.
- *Where does the 41 K steady-state rise come from?* I²R0/hA = 1021.5 W / 25 W/K ≈ 41 K. In practice a pack has cooling; we use a simple lumped model.
- *What is the deficit, physically?* The friction brake's 0.15 s lag when it has to take over from regen. Some deficit happens for every policy at braking onsets.

**RL and training (Parts III–IV)**
- *State, action, reward?* 11 numbers, 11 discrete u, 5-term reward (slide 19).
- *Why DQN not SAC/PPO?* Discrete actions + offline learning from logs → DQN family. Simple, hand-written, and the Q-net is easy to port into Simulink.
- *Why a world model only for the battery?* The speed and driver inputs don't depend on u (the safety layer guarantees identical motion), so we replay them from logs. The model only learns what u actually changes.
- *Why 5 models?* Uncertainty: where they disagree, the imagined drive stops. Bootstrap resampling makes them different.
- *What is CQL, in one line?* A penalty that keeps Q-values of actions not in the data from floating above the logged ones.
- *What is advantage learning, in one line?* A target change that pushes non-best actions down, widening the gap so the ranking survives network error.
- *How many samples?* About 140k one-second transitions from 108 training episodes; 100k gradient updates × batch 256.
- *How do you know Simulink runs the same policy as Python?* Q-net parity test (1e-5 on 1000 states) and action agreement on logged states: 100 % after the schema v2 fix.
- *Is the agent overfitting?* Evaluation is on unseen dev scenarios. Over-training was seen (600k updates < 100k), so we keep 100k.

**Results (Part IV)**
- *So the agent loses to always-max-regen. What's the point?* On training-like driving, max regen is almost optimal (B3 ≈ B1 too). The advantage of looking ahead should show when heat or a full battery matter: the hot (T4) and ghat (T3) test cases. We'll report those whether they pass or fail.
- *Why is planning worse?* Mostly extra gradient updates, not imagination (the appendix note "Does imagined practice help? Not yet"). A fair equal-budget comparison hasn't been run yet.
- *What's η_rec?* Recovered energy ÷ available braking energy. B1 0.885, agent 0.857.
- *Is 65 vs 98 Wh typical?* No. That's a weak scenario we chose on purpose to show the failure mode. On average the agent recovers 923 vs 962 Wh.
- *Why 3 seeds?* RL results vary a lot between random seeds (our k = 0 agent ranged 83.8–88.1), so we report the mean.

---

## §8 · Numbers cheat sheet

| Quantity | Value |
|---|---|
| Mass, wheel radius, gear, driveline eff. | 1600 kg, 0.31 m, 9, 0.97 |
| C_d, A, C_rr, ρ | 0.3, 2.3 m², 0.01, 1.2 kg/m³ |
| Motor | PMSM, 250 N·m, 110 kW, 12 000 rpm, lag 0.02 s |
| Friction brake lag | 0.15 s |
| Pack | 96s, 355 V, 113 Ah, 40.1 kWh; 1 C = 113 A |
| ECM | R0 0.08 Ω (×2 at 0 °C), R1 0.03 Ω, C1 700 F, τ 21 s |
| Thermal | C_th 120 kJ/K, hA 25 W/K, τ_th 80 min |
| Regen current max | 1.5 C = 170 A; η_rg 0.85 |
| f_SOC / f_T / f_v | 1→0 over 90→98 %; 0 <0 °C, 1 at 15–40 °C, 0 >50 °C; 0 <5 km/h, 1 >15 km/h |
| Regen limit at 50 km/h | 1580 N·m ≈ 0.32 g |
| Ghat | 12 km, 7 %, 840 m, 3.66 kWh = 9.1 % of pack = 59 stops from 60 km/h |
| Reward weights | +0.1/Wh; stress 1.0 (free < 0.5 C); over-temp 0.05 (> 45 °C); chatter 0.05; deficit² 2.0 |
| RL | γ 0.99, 11 actions, 1 Hz, Q-net 11-256-256-11, Adam 3e-4, batch 256, τ 0.005, CQL α 1, AL α 0.9 |
| World model | 5 × (13 → 3×200 SiLU → 7 Gaussians), H 20 s, k 5, 512 rollouts / 1000 updates |
| Data | Round 0: 120 episodes (108/12); planned total 180 |
| Dev results | B1 89.3 · B3 88.8 · agent 85.6 · Dyna 81.9 · B2 67.4 · B0 −3.5 |
