# RegenDyna · 10-Minute Presentation Script (4 Speakers)

- **Deck:** `presentation/v6/index.html` (`academic-green` theme — deep forest green `#1B4D3E`, warm gallery paper `#fafaf8`, deep ink `#0d1410`)
- **Format:** **4 speakers · 22 slides · 10.0 minutes total** (**2.5 minutes per speaker**)
- **Style:** Short, conversational summaries in plain English. Let the slides show the full numbers and tables—just state the main takeaway and move smoothly to the next slide.
- **Controls:** `←` / `→` or `Space` to advance · `P` for Presenter Console (synced notes + timer) · `ESC` for 22-slide grid · `B` for static mode

---

## Speaker Partition & Time Balance (10.0 Minutes Total)

| Speaker | Slides Held | Slide Count | Time | Role in the Story |
|---|---|---:|---:|---|
| **Ravi** | **Slides 01 – 05** | 5 slides | **2.5 min** | **Problem & Setup:** Cover, Brake Blending, Ghat Challenge, Literature Gap, System Workflow |
| **Sanskar** | **Slides 06 – 11** | 6 slides | **2.5 min** | **Physics & Training:** Battery Bottleneck, Heat Trap, 1-Sec Score, Virtual Battery, 6 Fixes, 600k Discovery |
| **Krish** | **Slides 12 – 17** | 6 slides | **2.5 min** | **Results & Evidence:** Final Exam Leaderboard, Road Breakdown, Drive Budget, Simulator Accuracy, Battery Wear, Real Traces |
| **Saad** | **Slides 18 – 22** | 5 slides | **2.5 min** | **Safety & Wrap-Up:** Fast Motor Response, Honest Report Card, Research Gaps Closed, Reproducibility, Takeaways & Q&A |


---

## Speaker 1 · Slides 01 – 05 (2.5 min)
**Theme:** *Why electric braking is tricky and how we built our system.*

### Slide 01 · Cover (`0.4 min`)
- **Focus:** Project goal in one sentence.
- **Say:**
  "Good morning professor and panel. We are presenting **RegenDyna** for ME3106. When an electric car brakes, our goal is simple: capture as much free electricity back into the battery as possible, without overheating or wearing out the cells. We built a full car model in Simulink and tested a smart 1-second controller on five unseen roads."

### Slide 02 · One Brake Pedal, Two Ways to Stop (`0.5 min`)
- **Focus:** Motor vs friction pads, and why safety never changes.
- **Say:**
  "Every time the driver presses the brake pedal, the car slows down using two things: the electric motor acting as a generator, and the traditional friction pads. Once per second, our controller chooses the electric share from 0% to 100%. Friction pads always cover whatever is left, so the car stops identically under every controller—safety never changes."

### Slide 03 · Why Simple Rules Fail: 12 km Mountain Ghat (`0.5 min`)
- **Focus:** Contrast one city stop with a long downhill.
- **Say:**
  "In normal city traffic, one stop barely changes battery charge. But on a 12 km mountain ghat downhill, continuous braking releases as much energy as 59 city stops back-to-back. If a simple rule charges greedily from the start, the battery hits its 90% safety wall partway down. Our controller looks ahead so it never gets caught off guard."

### Slide 04 · What Past Research Missed (`0.5 min`)
- **Focus:** Temperature blind spot and same-road testing.
- **Say:**
  "We reviewed 26 past papers. Out of 13 published braking controllers, not a single one checks battery temperature, and none test on unseen roads—past AI papers repeat the same city loop for thousands of drives. RegenDyna watches battery temperature every second, learns in around 100 drives, and is tested on 5 unseen road exams."

### Slide 05 · How Simulink & Python Work Together (`0.6 min`)
- **Focus:** Two clean halves + handoff to Speaker 2.
- **Say:**
  "Here is how our workflow runs. Both sides share one config folder. MATLAB Simulink drives the physical car at 0.01-second precision and logs 120 drives. Python learns the braking strategy offline from those logs, and exports a simple 4-line math block back into Simulink that matches Python within 10⁻⁹ N·m. Next, Speaker 2 will explain the physical limits inside the battery."

---

## Speaker 2 · Slides 06 – 11 (2.5 min)
**Theme:** *Battery limits, smart scoring, virtual practice, and our biggest discovery.*

### Slide 06 · Above 36 km/h, the Battery Bottlenecks the Motor (`0.4 min`)
- **Focus:** Point to the 36.2 km/h crossover.
- **Say:**
  "Most people assume the motor limits electric braking. That is only true below 36 km/h. Above 36 km/h, the battery's maximum charging current becomes the bottleneck—and it shrinks even more when the battery is nearly full, too cold, or too hot."

### Slide 07 · Why Battery Heat Stays Trapped (`0.4 min`)
- **Focus:** 80-minute cooling time & cold resistance.
- **Say:**
  "Inside the battery pack, two things trap us. First, in 8 °C cold weather, internal resistance more than doubles, creating extra heat. Second, the heavy pack takes 80 minutes to cool down naturally—so any heat built up during a 15-minute drive stays trapped inside."

### Slide 08 · The 1-Second Score & Safe Charging Speed (`0.4 min`)
- **Focus:** Show how temperature shifts the sweet spot (86 A / 120 A / 88 A).
- **Say:**
  "Every second, we reward electricity saved and penalize high current, overheating, jerky switching, and braking lag. Because the current penalty tightens in extreme weather, the math automatically shifts the safe sweet spot—from 120 Amps in mild weather down to about 86–88 Amps in cold or hot weather."

### Slide 09 · Only Simulate the Battery (`0.4 min`)
- **Focus:** Replaying the road instead of re-simulating the car.
- **Say:**
  "Full Simulink runs are slow, so how do we practice extra braking scenarios fast? Remember, friction pads cover the rest, so our controller never changes car speed or road slope. We replay real road speed from disk and use 5 small virtual battery models to rehearse 20-second splits in seconds."

### Slide 10 · Six Practical Fixes (`0.4 min`)
- **Focus:** From broken prototype (-60.5) to reliable (+85.64).
- **Say:**
  "Our first prototype failed badly because of numerical spikes and over-optimistic estimates. Through six systematic fixes—such as adding a 50 N·m coasting guard, conservative penalties, and widening the gap between nearby braking choices—our validation score jumped to +85.64."

### Slide 11 · Solving the 600,000-Step Over-Cramming Mystery (`0.5 min`)
- **Focus:** Over-cramming vs fair 100k budget + handoff to Speaker 3.
- **Say:**
  "At mid-semester, we noticed virtual practice scored slightly lower than real drives alone. We found out why: running 5 extra virtual steps per real step meant 600,000 total steps—it was simply over-cramming on 120 drives. When we gave both a fair 100,000-step budget, virtual practice rebounded with much tighter consistency and won the final exam at 94.98. Speaker 3 will now share those exam results."

---

## Speaker 3 · Slides 12 – 17 (2.5 min)
**Theme:** *How our controller performed on the unseen final road exams.*

### Slide 12 · Final Exam Leaderboard (T1–T5) (`0.5 min`)
- **Focus:** +18% to +21% over industry rule & 20× smoother.
- **Say:**
  "Averaged across all 5 unseen road exams, our controllers beat the standard industry rule by +18% to +21%, recovering up to 79.1% of braking energy. Even better, our controller switches 20 times more smoothly and delivers the lowest braking lag of any method."

### Slide 13 · Road-by-Road Exam Breakdown (`0.4 min`)
- **Focus:** Highlight City (T2), Ghat (T3), and Hot Summer (T4).
- **Say:**
  "Checking each road individually: we beat the industry rule on all five exams. We tie the ideal 1-second calculator on Indian city traffic and the 12 km mountain ghat—saving 414 watt-hours more than the industry rule downhill—and gain nearly +28 points on the hot 44 °C summer highway."

### Slide 14 · How Many Drives Do We Need? (`0.4 min`)
- **Focus:** 80 drives plateau & 40-drive safety catch.
- **Say:**
  "To find out how much data is enough, we trained controllers with 20, 40, 80, and 120 drives. At 40 drives, our automatic safety check caught that the virtual simulator wasn't accurate enough yet and turned it off automatically. By 80 drives, all checks pass and performance already reaches near-peak."

### Slide 15 · Virtual Battery Accuracy (`0.4 min`)
- **Focus:** 70× to 217× better than required over 20 seconds.
- **Say:**
  "Once those checks pass, our virtual battery is remarkably accurate. Over 20 seconds without touching Simulink, charge drift stays under 0.007% and temperature drift stays around 0.002 °C—70 to 217 times tighter than our target."

### Slide 16 · Battery Wear Reality Check (`0.4 min`)
- **Focus:** 89.4% of wear comes from driving forward.
- **Say:**
  "Looking at battery aging revealed a clear physical fact: even with zero electric braking, forward driving and acceleration already cause 89.4% of total wear. Inside the remaining 10.6% braking window, our controller cuts braking wear by 7.9% while keeping almost all the recoverable energy."

### Slide 17 · Inside Two Real Drives (T3 & T4) (`0.4 min`)
- **Focus:** Visual contrast on the Simulink plots + handoff to Speaker 4.
- **Say:**
  "These Simulink traces show why it works. On the mountain ghat on the left, when charge crosses 90%, the industry rule saws up and down while our controller stays steady. On the hot highway on the right, it smoothly trims current past 45 °C. Speaker 4 will now wrap up with our safety finding and conclusions."

---

## Speaker 4 · Slides 18 – 22 (2.5 min)
**Theme:** *Actuator response insight, honest evaluation, and final takeaways.*

### Slide 18 · Why Electric Braking Stops Faster (`0.5 min`)
- **Focus:** 0.02 s motor vs 0.15 s hydraulic pads.
- **Say:**
  "Here is a surprising safety result: using 100% mechanical brake pads actually gives the worst braking lag. Hydraulic fluid takes 0.15 seconds to build clamping pressure, while the electric motor reacts in 0.02 seconds—7.5 times faster. Using electric braking makes the car respond faster at brake onset."

### Slide 19 · Honest Report Card on 4 Predictions (`0.5 min`)
- **Focus:** Transparent engineering evaluation.
- **Say:**
  "We judged our work against four starting predictions without moving the goalposts. Studying the exact numbers uncovered the 600k over-cramming effect, showed we beat the industry rule across every road, proved forward driving dominates wear, and confirmed the fast motor cuts braking lag."

### Slide 20 · Closing the Gaps in Published Research (`0.5 min`)
- **Focus:** Six concrete research contributions.
- **Say:**
  "Compared to the 13 past braking controllers we reviewed, RegenDyna closes six clear gaps: it monitors battery temperature every second, protects cold and hot cells, plans ahead on long downhills, trains in around 100 drives, passes unseen road exams, and runs cleanly inside Simulink."

### Slide 21 · Everything Verified & Reproducible (`0.5 min`)
- **Focus:** Parity tests, logs, and automated figures.
- **Say:**
  "Every result here is reproducible. MATLAB and Python match within 10⁻⁹ N·m across 10,000 limit-map points (and 10⁻⁵ on Q-net states) with all 30 automated tests passing. All 185 Simulink logs, 48+ trained models across three seeds, and every figure and table are generated directly from code."

### Slide 22 · Three Things to Remember & Q&A (`0.5 min`)
- **Focus:** Crisp close & invite questions.
- **Say:**
  "To leave you with three takeaways: first, RegenDyna beats the industry rule by +18% to +21% on unseen roads with 20× smoother braking. Second, simulating only the battery tracks Simulink within 0.002 °C over 20 seconds. Third, a fair practice budget unlocks our top exam score of 94.98. Thank you—we are happy to take your questions."
