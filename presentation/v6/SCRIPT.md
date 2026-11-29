# RegenDyna · ME3106 Final Presentation Script (v6 — Plain-English Storytelling Swiss Edition)

- **Deck:** `/home/herd/work/research/RegenDyna/presentation/v6/index.html`
- **Design System:** `many-ppt-skills` → `guizang-ppt-skill` **Style B: Swiss International Style** (`data-theme="ikb"`, International Klein Blue `#002FA7`, warm gallery paper `#fafaf8`, deep carbon ink `#0a0a0a`, single accent color, spacious `.swiss-slide-body` layout with zero heading/box collisions).
- **Language & Tone:** Zero CS/ML jargon. Written so any mechanical engineering professor or general audience understands the story immediately, and any team member can explain every slide naturally.
- **Target Duration:** 13.3 minutes speaking + ~1.7 minutes buffer = **15.0 minutes** (plus Q&A).
- **Interactive Controls Built Into the Deck:**
  - `←` / `→` or `Space`: Previous / Next slide
  - `P`: Open **Presenter Console** (dual-screen sync, live timer, pacing gauge, plain-English speaker notes, annotation pen)
  - `ESC`: Open **22-Slide Grid Overview**
  - `B`: Toggle **Static / Low-Power Mode**

---

## Speaker Roster & Slide Allocation

| Speaker | Roll No. | Slides | Duration | Story Arc |
|---|---|---|---:|---|
| **1. Anjney Lawaniya** | `2402CS11` | Slides 01–04 | ~2.4 min | Cover, One Brake Pedal / Two Ways to Stop, Why a 12 km Mountain Ghat Needs Look-Ahead, What 26 Past Papers Missed |
| **2. Sanskar Agrawal** | `2401CS11` | Slides 05–07 | ~1.8 min | How Simulink & Python Work Together, Why the Battery Bottlenecks the Motor Above 36 km/h, The 80-Minute Heat Trap |
| **3. Mohd Minhaj Uddin** | `2401CS39` | Slides 08–10 | ~1.8 min | The 1-Second Score & Sweet-Spot Charging Amps (86 A / 120 A / 88 A), Simulating Only the Battery, 6 Practical Fixes |
| **4. Manda Saad** | `2401AI28` | Slides 11–13 | ~2.0 min | Solving the 600,000-Step Over-Cramming Mystery, Final Exam Leaderboard (+18% to +21% over Industry Rule), Road-by-Road Breakdown |
| **5. Krish Kumar** | `2401CS83` | Slides 14–17 | ~2.4 min | How Many Drives We Need (80 Drives + 40-Drive Safety Catch), Virtual Battery Accuracy (0.002 °C error), Why 89.4% of Wear Is Driving Forward, Ghat & Hot Highway Traces |
| **6. Ravi Kumar** | `2401AI51` | Slides 18–22 | ~2.9 min | Why the 0.02 s Electric Motor Stops Faster Than 0.15 s Brake Pads, Honest Report Card on 4 Predictions, Closing Research Gaps, Reproducibility & Takeaways |

---

## Slide-by-Slide Plain-English Script & Visual Cues

### Slide 01 · Cover (`SWISS-COVER-ASCII` · 0.6 min) — *Anjney Lawaniya*
- **Cue:** Smile, make eye contact, and confirm the screen is synced.
- **Talk:**
  - Good morning professor and panel. We are Anjney, Sanskar, Minhaj, Saad, Krish, and Ravi presenting **RegenDyna** for ME3106 Automotive Technology.
  - In one sentence: when an electric car brakes, we want to capture as much free electricity as possible back into the battery without overheating or aging the battery cells.
  - We built a full electric car model in MATLAB Simulink and trained a smart 1-second braking controller that we tested on five tough, unseen road exams.

### Slide 02 · One Brake Pedal, Two Ways to Stop the Car (`S03` · 0.6 min) — *Anjney Lawaniya*
- **Cue:** Point to Option A (Electric Motor) vs Option B (Friction Pads) on the right half.
- **Talk:**
  - When you press the brake pedal in an electric car, the car has two ways to slow down: the electric motor acting as a generator, or the traditional hydraulic friction pads.
  - Once every second, our controller chooses what percentage of braking goes to the electric motor — from 0% to 100% in 10% steps.
  - Crucially, a hard-wired safety layer makes the friction pads cover the exact remainder. That means the car slows down identically under every controller — safety is never compromised.

### Slide 03 · Why Simple Rules Fail: A 12 km Mountain Ghat (`S06` · 0.6 min) — *Anjney Lawaniya*
- **Cue:** Highlight the tall blue `3,660 Wh` tower on the right.
- **Talk:**
  - In city traffic, a single stop from 50 to 0 km/h releases only 62 watt-hours over 6 seconds — barely changing battery charge or temperature.
  - Now compare that to Scenario T3: driving down a 12 kilometer mountain ghat at a $-7\%$ slope for 14 minutes. That single descent releases **3,660 watt-hours** — equal to **59 city stops back-to-back**!
  - If you start at 85% battery charge and brake greedily, you hit the 90% charge safety wall 12 minutes down the hill. Our controller plans 100 seconds ahead so it never gets caught off guard.

### Slide 04 · What Past Research Missed (26 Papers Reviewed) (`S12` · 0.6 min) — *Anjney Lawaniya*
- **Cue:** Point to the "Watches Temp?" and "New Test Roads?" columns in the table.
- **Talk:**
  - We reviewed 26 published studies across fixed rule charts, trial-and-error AI controllers, and laboratory battery aging papers.
  - Surprisingly, out of 13 published braking controllers, **not a single one** feeds battery temperature into the controller, and **zero** test on a long mountain downhill.
  - Even worse, past AI papers train and test on the exact same city loop for thousands of drives. RegenDyna watches battery temperature every second, learns in 80 to 120 drives, and tests on 5 unseen road exams.

---

### Slide 05 · How Our System Works: Simulink Drives, Python Learns (`S11` · 0.6 min) — *Sanskar Agrawal*
- **Cue:** Trace the 5 steps from left to right along the horizontal line.
- **Talk:**
  - Our system has two clean halves that talk only through saved files. First, every vehicle and battery number lives in one shared config folder.
  - Second, MATLAB Simulink runs the physical car model at 0.01-second precision and records 120 drives. Third, Python scores every second of braking and trains the controller.
  - Finally, we export the trained controller back into Simulink as a simple 4-line math block and verify that MATLAB and Python match to **0.0 Newton-meters** across 10,000 test points.

### Slide 06 · Above 36 km/h, the Battery Bottlenecks the Motor (`S08` · 0.6 min) — *Sanskar Agrawal*
- **Cue:** Point to the blue `36.2 km/h` crossover row in the right-hand table.
- **Talk:**
  - A common misconception is that electric braking is limited by the size of the motor. Look at the table on the right.
  - Below **36.2 km/h**, the motor's 2,182 N·m torque limit is the bottleneck. But above **36.2 km/h**, the battery's **169.5 Amp** maximum charging current becomes the true bottleneck!
  - At 50 km/h on a ghat descent, the battery can only accept **1,580 N·m** of electric braking — and even less if the battery is above 90% full or outside 15 to 45 °C.

### Slide 07 · Why Battery Heat Stays Trapped: 80-Minute Cooling Time (`S05` · 0.6 min) — *Sanskar Agrawal*
- **Cue:** Point to the middle blue block (`80 Minutes to Cool Naturally`).
- **Talk:**
  - Inside our 40.1 kWh battery pack, three physical effects matter. First, internal resistance creates heat whenever current flows — and in 8 °C winter weather, that resistance jumps **2.15 times higher**.
  - Second, because the battery pack is heavy and air cooling is slow, its natural cooling time constant is **80 minutes**. Any heat created during a 15-minute drive stays trapped inside the pack.
  - Third, to judge battery health fairly, we track cell wear using a separate laboratory aging formula that we never show to the controller during training.

---

### Slide 08 · The 1-Second Score & Automatic Safe Charging Speed (`S18` · 0.6 min) — *Mohd Minhaj Uddin*
- **Cue:** Point to the three large numbers at the bottom: `86 Amps`, `120 Amps`, `88 Amps`.
- **Talk:**
  - Every second during braking, we give the controller points for watt-hours of electricity saved, and subtract penalties if charging current exceeds 56 Amps, if temperature exceeds 45 °C, or if braking is jerky.
  - Because our current penalty gets stricter in cold and hot weather, simple calculus gives us the exact sweet-spot charging current at any temperature.
  - At room temperature (25–35 °C), the sweet spot is **120 Amps**. On a cold 8 °C morning it automatically tightens to **86 Amps** to prevent lithium plating, and on a 45 °C summer day it tightens to **88 Amps**.

### Slide 09 · The Clever Shortcut: Only Simulate the Battery (`S14` · 0.6 min) — *Mohd Minhaj Uddin*
- **Cue:** Point to the 3 steps on the left and the loop on the right.
- **Talk:**
  - Running full Simulink car simulations takes time. So how can our controller practice extra "what-if" braking strategies quickly?
  - Remember Slide 2: because friction pads always cover the remaining force, our controller **never changes the car's speed or road slope**! So we don't need to simulate the road or aerodynamics at all.
  - We replay real road speed directly from disk and train a panel of 5 small virtual battery models to predict only how battery charge and temperature react over 20-second rehearsals.

### Slide 10 · Six Practical Fixes That Made the Controller Reliable (`S04` · 0.6 min) — *Mohd Minhaj Uddin*
- **Cue:** Point to Fix 05 (the blue accent card: `71.5 to 85.64`).
- **Talk:**
  - Like any real engineering project, our first prototype failed — scoring $-60.5$. We systematically isolated and fixed six root causes.
  - We added a 50 N·m floor so light coasting didn't cause divide-by-zero spikes, added a conservative safety penalty so the controller wouldn't be wildly over-optimistic, and fixed our ideal reference calculator.
  - Most importantly, in Fix 5, we amplified the score gap between neighbouring braking choices (like 70% vs 80%), which jumped our validation score from **71.5 to 85.64**.

---

### Slide 11 · Solving the Mystery: Why 600,000 Steps Was Over-Cramming (`S13` · 0.7 min) — *Manda Saad*
- **Cue:** Contrast `82.90` (600k over-cramming) with `85.08` / `94.98` (100k fair budget).
- **Talk:**
  - At mid-semester, we hit a puzzle: our controller with $5\times$ virtual practice scored slightly lower (81.93) than training on real drives alone (85.64). Why?
  - Because for every 1 of 100,000 real steps, it ran 5 extra virtual steps — taking **600,000 total practice steps**! To test if 600,000 steps was simply over-cramming on the same 120 drives, we ran real drives alone for 600,000 steps: its score dropped from **85.64 to 82.90** on its own!
  - When we gave both methods a fair 100,000-step budget (16.7k real + 83.3k virtual), virtual practice rebounded to **85.08** with $2.6\times$ better consistency — and achieved the **#1 highest score of 94.98** on the final road exams.

### Slide 12 · Final Exam Leaderboard Across 5 Unseen Roads (`S07` · 0.7 min) — *Manda Saad*
- **Cue:** Point to the two blue bars (`94.98` and `92.86`) and the 4 KPI summary numbers at the bottom.
- **Talk:**
  - Here is the final leaderboard averaged across our 5 locked, unseen road exams T1 through T5.
  - The standard industry ramp rule (B2) scores **78.61** and recovers 60.8% of braking energy. Our pre-frozen Real-Drives-Only controller scores **92.86 (+18.1% higher)**, and our Fair-Budget Virtual Practice controller scores **94.98 (+20.8% higher, 79.1% energy recovered)**.
  - Even better, our controller switches **20 times more smoothly** than the industry rule (`0.0029` vs `0.0593`) and has the lowest braking lag of any controller at **5.69%**.

### Slide 13 · Road-by-Road Exam Breakdown (T1 to T5) (`S15` · 0.6 min) — *Manda Saad*
- **Cue:** Highlight the two blue rows (`T2 Indian City` and `T3 Mountain Ghat`).
- **Talk:**
  - Looking road by road: on **T2** (Indian city traffic at 38 °C), both of our controllers score **26.21 ± 0.00** — an exact tie with the ideal calculator B3 across all three runs.
  - On **T3** (the 12 km mountain ghat starting at 85% charge), our virtual-practice controller scores **295.63 ± 0.25**, matching the ideal calculator (295.84) and saving **3,163 watt-hours** — 414 watt-hours more than the industry rule.
  - On **T4** (44 °C summer highway), our controller beats the industry rule by **+27.6 points**, and on **T5** (8 °C winter city) virtual practice gains +4 points while protecting the cold battery.

---

### Slide 14 · How Many Real Drives Do We Need? (20 to 120 Drives) (`S02` · 0.6 min) — *Krish Kumar*
- **Cue:** Point to the `40 DRIVES (84.95 SAFE)` node and the `80 DRIVES (92.89)` node.
- **Talk:**
  - To see how much data is really needed, we trained 27 separate controllers using 20, 40, 80, and 120 drives.
  - Look at the second node (**40 drives**): with only 4 validation drives, the virtual simulator's energy accuracy dipped to 94.6% — just below our 95% safety requirement. Our automatic safety switch immediately turned off virtual practice on all 3 runs, protecting the controller from bad advice!
  - By **80 drives**, all safety checks pass and performance already reaches **92.89** — ten times fewer drives than past papers require.

### Slide 15 · Virtual Battery Accuracy: 70× to 217× Better Than Required (`S21` · 0.6 min) — *Krish Kumar*
- **Cue:** Point to the two blue rows (`70× MORE ACCURATE` and `217× MORE ACCURATE`) and `0.002 °C` at the bottom.
- **Talk:**
  - When we predict 20 seconds into the future without touching Simulink, our requirement was to stay within 0.5% battery charge and 0.5 °C temperature.
  - Because we replay real road speed and only predict the battery, our actual 20-second charge drift is **0.005% to 0.007%** — **70 times better** than required!
  - And our 20-second temperature drift is just **0.0014 to 0.0023 °C** — **217 times better** than required.

### Slide 16 · Why 89.4% of Battery Wear Comes From Driving Forward (`S17` · 0.6 min) — *Krish Kumar*
- **Cue:** Point to the wear comparison table on the right (`183.8` at 0% regen vs `205.6` at 100% regen).
- **Talk:**
  - When we measured total battery wear $D$ across the test drives, we found a fascinating physical fact: even with electric braking completely turned off (`B0` = 0% regen), the battery still suffers **183.8 units of wear**.
  - Turning on 100% electric braking (`B1`) only raises wear to **205.6**. That means **89.4% of battery wear comes from normal forward acceleration**, leaving only a 10.6% window controlled by braking.
  - Within that braking-only window, our controller cuts braking wear by **7.9%** while keeping energy recovery within **4.58%** of the theoretical maximum.

### Slide 17 · Inside Two Real Drives: T3 Mountain Ghat & T4 Hot Summer (`S22` · 0.6 min) — *Krish Kumar*
- **Cue:** Point to the left plot (720 s knee) and right plot (45 °C crossing).
- **Talk:**
  - These plots come straight from our Simulink car logs. On the **12 km Mountain Ghat** (left), watch what happens when battery charge crosses 90% at 720 seconds: the industry rule saws up and down continuously, whereas our controller holds a smooth, steady line.
  - On the **44 °C Hot Summer Highway** (right), battery temperature crosses 45 °C to 45.67 °C; our controller smoothly trims charging current and recovers **252 watt-hours more** than the industry rule.

---

### Slide 18 · Why Electric Braking Actually Stops the Car Faster (`S09` · 0.6 min) — *Ravi Kumar*
- **Cue:** Contrast `0.02 seconds` (electric motor) with `0.15 seconds` (hydraulic brake pads).
- **Talk:**
  - Here is a result that surprised us at first: why does using 100% mechanical brake pads (B0) have the worst braking lag (**10.60%** of braking steps), while our electric controller has the best (**5.69%**)?
  - Because hydraulic brake fluid takes **0.15 seconds** to build full clamping pressure, whereas the electric motor responds in just **0.02 seconds** — **7.5 times faster**!
  - During the first 1 second of a sudden brake press, a hydraulic caliper averages a 15% torque shortfall, whereas the electric motor has only a 2% shortfall. Using electric braking actually makes the car respond faster.

### Slide 19 · Honest Report Card on Our 4 Starting Predictions (`S19` · 0.6 min) — *Ravi Kumar*
- **Cue:** Scan across the 4 cards from left to right.
- **Talk:**
  - In good engineering, we never move the goalposts after running the exam. Here is how our 4 starting predictions turned out.
  - On **Prediction 1**, we uncovered the 600k over-cramming trap and showed that a fair 100k budget gives virtual practice our #1 exam score (**94.98**). On **Prediction 2**, we beat the industry rule by **+18% to +21%** and tied the ideal 1-sec calculator on City and Ghat.
  - On **Prediction 3**, we met the $\le 5\%$ energy drop goal (**4.58%**) and proved that 89.4% of wear comes from forward driving. On **Prediction 4**, our fast electric motor achieved the lowest braking lag of all controllers (**5.69%**).

### Slide 20 · Closing the Gaps in Published Research (`S16` · 0.6 min) — *Ravi Kumar*
- **Cue:** Point to the bottom-right blue card (`Verified Inside Simulink at 0.01 s`).
- **Talk:**
  - Compared against the 13 published braking controllers we reviewed, RegenDyna closes six major gaps.
  - It watches battery and air temperature every second, protects both cold 8 °C and hot 44 °C cells, plans 100 seconds ahead on 12 km mountain descents, and learns in 80 to 120 drives instead of thousands.
  - Most importantly, it is tested on 5 locked, unseen road exams inside a 0.01-second Simulink car model.

### Slide 21 · Everything Verified & 100% Reproducible (`S20` · 0.5 min) — *Ravi Kumar*
- **Cue:** Point briefly to the four big ledger numbers on the left (`0.0 N·m`, `185`, `48+`, `100%`).
- **Talk:**
  - Every number in this presentation is 100% reproducible.
  - MATLAB and Python match to **0.0 Newton-meters** across 10,000 points (36 of 36 automated tests passing). All **185 Simulink drive logs** and **48+ trained models** across 3 random seeds are archived.
  - And every single table and figure is generated directly from Simulink logs by one script with zero hand-edited numbers.

### Slide 22 · Three Things to Remember & Q&A (`SWISS-CLOSING-ASCII` · 0.6 min) — *Ravi Kumar*
- **Cue:** Pause, smile, and invite questions from the professor and panel.
- **Talk:**
  - We leave you with three simple takeaways:
  - **First:** Our smart controller beats the industry braking rule by **+18% to +21%** on unseen roads while braking **20 times more smoothly**.
  - **Second:** Simulating only the battery while replaying real road speed tracks Simulink within **0.007% charge** and **0.002 °C** over 20 seconds.
  - **Third:** Giving virtual practice a fair 100,000-step budget cuts variation $2.6\times$ and achieves our **#1 exam score of 94.98**. Thank you — we would love to take your questions!
