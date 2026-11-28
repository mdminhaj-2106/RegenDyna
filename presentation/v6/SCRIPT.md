# RegenDyna · Final Presentation Script (`presentation/v6` · Clean Static Edition)

**30 slides · ~10–12 minutes · Zero animations · Zero AI/CS jargon · Built for any mechanical or general audience.**

Every slide is completely static, spacious, and readable at a glance. Open `presentation/v6/index.html` and use the `←` and `→` arrow keys.

| Part | Slides | What It Covers | Time |
|---|---|---|---|
| **Front & Overview** | 1–2 | Title, headline numbers (+18.1% over production rule, 76.8%–79.1% energy saved, 20× smoother), and the core idea: one wheel, two ways to stop it. | ~1 min |
| **Part I · The Problem** | 3–6 | Why a 12 km mountain descent equals 60 city stops (3.66 kWh), what 26 research sources do today, and the 4 empty columns in the literature (K1, K3, K4, K6). | ~2 min |
| **Part II · The Car & Battery** | 7–10 | Why the battery's 170 A current cap limits electric braking above 36 km/h, why full/cold/hot batteries cut back charge, and why the mechanical safety layer guarantees identical stopping. | ~2 min |
| **Part III · How It Learns** | 11–13 | How we score every second (1 gain vs 4 penalties), how the controller looks 100 seconds ahead, and how 5 small battery models let it practise on 20-second imagined runs. | ~1.5 min |
| **Part IV · After Mid-Sem** | 14–17 | Mid-sem recap (71.5 → 85.6), **how we solved the mystery of why imagined practice seemed to hurt (600k over-training vs 100k fair budget)**, and locking our frozen controller before the final exam. | ~2 min |
| **Part V · The Final Exam (T1–T5)** | 18–25 | The 5 unseen test roads (Indian MIDC, 12-hairpin Mountain Ghat, Hot 44 °C, Cold 8 °C), final leaderboard (**92.86 frozen / 94.98 fair-budget vs 78.61 production rule**), T3 & T4 drive traces, 27-model data-budget curve, and battery simulator accuracy. | ~2.5 min |
| **Part VI · Verdicts & Takeaways** | 26–30 | Honest H1–H4 verdicts with clear physical explanations, 6/7 final K1–K7 scorecard, summary, and Q&A. | ~1.5 min |

---

## Slide-by-Slide Spoken Script

### Slide 1 · Cover
> Good morning. We are Team RegenDyna, and this is our final ME3106 presentation on smart braking for electric cars. In plain terms, our controller learns how to split every stop between saving electricity in the battery and using the mechanical brake pads. On five unseen test roads, our controller beats a standard production car rule by 18.1 percent, saves nearly 80 percent of all braking energy, and transitions 20 times more smoothly.

### Slide 2 · One wheel, two ways to stop it
> Every time an electric car slows down, its moving energy has to go somewhere. We have two choices. Option 1 is the mechanical brake pads: metal pads squeeze the spinning disc, stopping the car safely, but burning 100 percent of that energy into hot air. Option 2 is the electric motor: running the motor in reverse acts like a generator, slowing the car while pumping free electricity back into the battery. The catch is that pushing electricity into the battery too fast heats and ages the cells—and a full, cold, or hot battery refuses charge. Our project builds a smart controller that picks the ideal split every second.

---

### Slide 3 · Part I: The Problem & What Today's Cars Miss
> Let's look at why this problem matters on real roads, and what today's controllers miss.

### Slide 4 · One 12 km mountain descent = 60 city stops
> In city traffic, a single stop from 60 km/h is small—about 62 watt-hours. Coming down a 12-kilometre mountain ghat at a 7 percent slope, our 1,600-kilogram car drops 840 metres in height, and gravity hands it 3.66 kilowatt-hours of energy. That is over 9 percent of the entire battery pack—or 60 city stops in a row. Halfway down that hill, the battery can fill up or overheat and shut off electric braking. So the question is: how much should the motor take, and when?

### Slide 5 · 26 sources across 4 families
> We reviewed 26 papers and industry studies across four groups: review papers, fixed-rule controllers, learning controllers, and industry studies from Tesla and Bosch. The takeaway is simple: fixed rules are safe because brake pads always cover the rest, but they only look at one stop at a time and ignore battery heat. Learning controllers adapt, but they need lots of training drives, ignore battery temperature, and often drop the hard safety guarantee.

### Slide 6 · Four columns in the literature are empty
> When we scored all 13 published controller papers against seven practical requirements, four columns came up completely empty—zero out of 13 papers. Nobody feeds battery temperature into the controller (K1), nobody plans ahead over the whole drive (K3), nobody reports how many simulated drives training needed (K4), and nobody tests on unseen driving roads (K6). Filling those four gaps while keeping 100 percent guaranteed braking safety is our exact project goal.

---

### Slide 7 · Part II: What the Car & Battery Physically Allow
> Part Two: the virtual car and battery we built in Simulink, and the three physical rules every controller must obey.

### Slide 8 · Four limits sit in the way, and the smallest wins
> Why can't the electric motor do all the braking by itself? Because four physical limits sit in the way, and the car must obey whichever limit is smallest. The dashed grey line is the motor's own strength. The dashed blue line is the battery: it can swallow at most 170 amps of charging current without damage, so as the car drives faster, allowed braking force drops. The green area is what electric braking can actually handle—at 50 km/h, about 0.32 g, which covers gentle city stops, while harder stops need the brake pads too.

### Slide 9 · Full, cold, or hot batteries shrink that window
> That battery limit shrinks even further at the edges. On the left graph, once the battery passes 90 percent full, electric braking fades to zero by 98 percent because there is no room left. On the right graph, below 15 degrees charging damages cold cells, and above 40 degrees heat speeds up chemical ageing. And because the battery takes 80 minutes to cool down, heat you put in now stays trapped for the rest of the drive.

### Slide 10 · The hard-coded safety layer
> What happens if our AI controller makes a terrible choice? Nothing dangerous. Our controller never controls how fast the car stops. Step 1: the driver presses the pedal asking for a stopping force. Step 2: once a second, our controller turns a dial between 0 percent and 100 percent to suggest the motor's share. Step 3: a fixed mechanical safety circuit measures what the motor actually delivers and makes the brake pads supply the exact remainder. Every controller stops the car with the exact same motion. The only physical catch is that hydraulic brake pads take 0.15 seconds to build pressure while the motor reacts in 0.02 seconds—so moving the dial smoothly avoids brief lag gaps.

---

### Slide 11 · Part III: Scoring Every Second & Practising on Imagined Drives
> Part Three: how we teach the controller good habits, and how it practises offline.

### Slide 12 · One gain balanced against four penalties
> Every second, we score the controller's decision from the logged physics. It earns +0.10 points for every watt-hour of electricity saved in the battery. And it pays four penalties: charging faster than a gentle 0.5 C threshold (weighted more heavily when cold or hot), running the battery above 45 degrees, jerking the dial erratically from second to second, and any brief braking shortfall. Balancing the energy gain against the stress penalty automatically makes the ideal charging speed 1.06 C at a comfortable 25 degrees, dropping to a gentler 0.78 C when hot at 45 degrees. And the controller weighs roughly the next 100 seconds of driving so it plans ahead.

### Slide 13 · Real recorded drives + fast battery-only practice
> Full Simulink car simulations are accurate but slow. So we record 120 real drives once, and use a clever shortcut: instead of trying to predict the driver or the road, we train five small networks to predict *only* how the battery reacts—charge, temperature, voltage, and saved energy—while replaying the real road from the logs. If those five battery models pass six strict accuracy checks, the controller rehearses on fast 20-second imagined battery runs. And once trained, the controller runs inside Simulink as just four lines of simple multiplication.

---

### Slide 14 · Part IV: What We Solved After Mid-Sem
> Part Four: where we left off at mid-semester, and how we solved our biggest open question before the final exam.

### Slide 15 · Mid-sem recap: two fixes lifted our score from 71.5 to 85.6
> At mid-semester we showed two fixes that made learning from recorded logs work. First, we added a caution rule that stopped the controller from making wildly optimistic guesses (1,194 instead of 7) about dial settings it had rarely tried. Second, we widened the tiny 0.1-point score gap between neighbouring dial settings so the controller could tell good choices from mediocre ones, lifting our validation score from 71.5 to 85.6. That left one big mystery: why did adding imagined practice score 81.9 instead of beating 85.6?

### Slide 16 · Solving the mystery: it wasn't imagined practice, it was 6× over-training
> After mid-semester we ran a clean control experiment and solved that mystery completely. Look at the table. In our original recipe (#4), the controller with imagined practice did 100,000 real learning steps *plus* 500,000 imagined steps—600,000 steps in total, six times more than the 100,000 steps of the no-practice controller (#1). When we gave the real-drives-only controller the exact same 600,000 steps on real data (#3), its score dropped from 85.64 down to 82.90 on its own! Studying six times longer on a fixed set of notes with our caution rule made the controller overly timid. When we gave imagined practice a fair, equal budget of 100,000 total steps (#2), its validation score jumped right back to 85.08, cut run-to-run variation by 2.6 times, and went on to achieve the highest score on our final road exam (94.98).

### Slide 17 · Locking our controller before the final exam
> On our 20 unseen validation drives, both our Real-Drives-Only controller (85.64) and Fair-Budget Practice (85.08) beat the standard production rule B2 (67.4) by 18 points. Following strict pre-registration rules, because 85.64 was half a point higher on validation, we froze and tagged that exact controller before running a single test drive on T1 through T5.

---

### Slide 18 · Part V: The Final Exam (Five Unseen Road Tests)
> Part Five: the final exam—five unseen road and weather tests, run once.

### Slide 19 · The 5 unseen exam roads (T1–T5)
> To test our controller on roads it had never seen, we built the official Indian MIDC city-and-highway drive cycle and a 12-kilometre mountain ghat cycle with 12 hairpin turns. Together they form five exams: T1 high-speed US06, T2 warm Indian urban driving at 38 degrees, T3 the 12-kilometre mountain descent starting at an 85 percent nearly-full battery, T4 aggressive driving in 44-degree summer heat, and T5 cold 8-degree driving where cold battery limits bite.

### Slide 20 · Headline Final Exam Leaderboard
> Here is the final test leaderboard across T1 through T5. Our frozen AI controller scores **92.86**, beating the standard production car rule B2 (78.61) by **14.3 points, or +18.1 percent**. It saves **76.8 percent** of all braking energy compared to 60.8 percent for the production rule, adjusts its dial **20 times more smoothly**, and achieves the **lowest braking lag of any controller (5.69%)**. And right above it, our Fair-Budget Imagined Practice controller scores **94.98 ± 1.17**, saving **79.1 percent** of all braking energy and closing more than two-thirds of the gap to the ideal one-second reference B3.

### Slide 21 · Exam-by-exam breakdown (T1 through T5)
> Looking road by road: on T2 warm Indian urban driving, both our frozen controller and Fair-Budget Practice match B1 and B3 to the exact decimal at **26.21**, nearly 10 points ahead of the production rule. On T4 hot 44-degree driving, our frozen controller scores **90.22** versus B3's 91.49 and B2's 62.67. And on T3, the 12-kilometre mountain ghat descent, Run 0 of our frozen controller scores **295.80** and Fair-Budget Practice averages **295.63** across all three runs—virtually tied with B3's 295.84.

### Slide 22 · Deep dive 1: T3 Mountain Ghat Descent
> Here is what happens second-by-second on T3 down the 12-kilometre mountain ghat. Top graph: battery charge climbs steadily through the 12 hairpin braking zones and crosses the 90 percent full-battery cut-back line at minute 12. Middle and bottom graphs: our main frozen run (solid green) and Fair-Budget Practice (solid blue) hold the motor dial at 100 percent all the way down, saving over **3,150 watt-hours**—400 watt-hours more than the production rule. Run 1 (dashed amber) stepped down to ~72 percent above 88 percent charge out of caution, which Fair-Budget Practice completely cured.

### Slide 23 · Deep dive 2: T4 Hot 44 °C Pack
> And here is T4, starting at 44 degrees Celsius. Three minutes in, battery temperature crosses the 45-degree heat-penalty line and peaks at 45.67 degrees. Notice why the 1-second ideal B3 and always-100% B1 are almost tied here: a 40 kilowatt-hour car battery weighs ratusan of kilograms and has huge thermal mass—like a large pot of water—so a single 10-minute drive only warms it by 1.67 degrees, and 85 percent of that heat comes from driving forward rather than braking. Our controller tracks the drive smoothly, saving 1,106 watt-hours versus 768 for the production rule.

### Slide 24 · How many recorded drives do we need? (27-model study E2)
> To answer how much training data is needed (requirement K4), we trained 27 separate controllers using 20, 40, 80, and 120 recorded drives. Three results stand out. First, on the green curve, 80 real drives are enough to reach peak score (92.9). Second, look at the hollow red circle at 40 drives: with only 4 validation drives to check the battery simulator, one rare braking spike caused the energy accuracy check to dip below 95 percent, so our safety gate automatically switched imagined practice off—protecting the controller from bad practice. Third, at 120 drives, Fair-Budget Practice (the blue diamond) hits **94.98**, the highest learned score in the study.

### Slide 25 · How accurate is the battery simulator? (Experiment E3)
> This table shows why our five-model battery simulator is so reliable at 120 drives. Because we replay the real road and only predict three smooth battery numbers, after 20 seconds of imagined driving its charge drift is just **0.007 percent** (70 times better than the 0.5 percent limit) and its temperature drift is just **0.001 degrees** (over 200 times better than the 0.5-degree limit).

---

### Slide 26 · Part VI: Reporting Every Target Honestly
> Part Six: our four pre-registered goals, our final K1-to-K7 scorecard, and takeaways.

### Slide 27 · Honest verdicts on Goals H1 and H2
> Before running the final exam, we locked four strict numerical targets, and we report every miss openly with its physical explanation.
> - **Goal H1** asked for a 10 percent gain from imagined practice at 20 and 40 drives. Under the original 600k-step recipe it missed (−9% at 20 drives, gated off at 40 drives) because of 6× over-training—while our equal-100k-budget discovery at 120 drives reached **94.98** and cut run-to-run spread by 3.5 times.
> - **Goal H2** asked our controller to beat the 1-second oracle B3 overall and on T3/T4. We tied B3 on T2 (26.21) and matched it on T3 (295.80 on Run 0 and 295.63 with Fair-Budget Practice vs 295.84), but averaged 92.86 vs 98.06 overall because the battery's thermal mass keeps single-drive heating under 1.7 degrees.

### Slide 28 · Honest verdicts on Goals H3 and H4
> - **Goal H3** asked for 15 percent lower whole-drive battery wear than B1. Whole-drive wear dropped by 1.6 percent because forward driving current creates 85 percent of total battery heating across a trip, capping how much any braking controller can move total wear.
> - **Goal H4** checked braking safety and lag. Our controller **passed the <15% worst-case safety limit at 12.73%**, and achieved the **lowest lag rate of any controller at 5.69%**—even lower than mechanical brakes alone (10.60%), because our fast 0.02-second electric motor helps fill the 0.15-second hydraulic pad delay when the driver first steps on the pedal.

### Slide 29 · Final K1–K7 Scorecard: 6 of 7 criteria met
> Returning to our seven literature criteria: at mid-semester K4 and K6 were still pending. Today, **six out of seven criteria are completely met**, including the 27-model training-cost curve (K4) and the one-pass unseen road exam on T1 through T5 (K6). Only K7—beating the 1-second ideal oracle B3 overall on single drives—remains open.

### Slide 30 · Thank you & Final Summary
> To summarise: we built a complete, safety-guaranteed smart braking controller that beats a standard production car rule by 18.1 percent on unseen roads with 20 times smoother control, solved the mid-semester imagined-practice paradox to reach 94.98 under an equal learning budget, and verified every single number across 30 automated tests in release `v1.0-final`. Thank you—we are happy to take your questions.
