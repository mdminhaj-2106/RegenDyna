# Part 1 · The problem

**Slides 1–11 · about 3.5 minutes**

**What the audience should leave with:** braking wastes real energy, the battery decides how much of it can be saved, and nothing in the literature handles both the battery and the long run. That gap is our problem statement.

Each slide draws itself in a few seconds. Start talking while it draws; say each number once it appears. Sentences in *italics* are optional.

---

### Slide 1 · Cover
*On screen: "RegenDyna", the course, and the team as a parts list.*

> Good morning. We're team RegenDyna, and this is our ME3106 project on regenerative braking.

### Slide 2 · Title
*On screen: a motor in cross-section; a red caliper clamps the rim; yellow energy flows into a battery.*

> When an electric car brakes, it can stop the wheel in two ways. The friction brake turns the motion into heat, which is lost. Or the motor runs as a generator and charges the battery. Our controller decides, every second, how much of the braking the motor does.

### Slide 3 · Part I card
*On screen: "I · The problem", a car rolling down a hill.*

> Let's start with why this matters.

### Slide 4 · Ghat descent
*On screen: a 12 km hill at 7 %; the energy counter climbs to 3.66 kWh, about 9 % of the pack.*

> Picture a 1600 kg car coming down a 12 km ghat at 7 percent. It drops 840 metres, and gravity releases about 3.7 kilowatt-hours: nine percent of a full battery, in one descent. *That's roughly sixty city stops' worth.* The catch: halfway down, the battery may already be warm or nearly full and unable to take much more. So the question is not whether to regen, but how much, and when.

### Slide 5 · 26 sources, four families
*On screen: four stacks of sheets: A 5, B 8, C 6 (highlighted), D 7.*

> To see how this is solved today, we reviewed 26 sources in four families: five review papers, eight classical controllers, six learning-based controllers, which is the family we build on, and seven industry and battery-physics sources.

### Slide 6 · What the 26 sources taught us
*On screen: one column per family, each with three findings tagged by paper.*

> What did they teach us? The reviews agree that deep reinforcement learning is data-hungry and leaves battery stress out of the goal. Classical controllers are safe, since friction covers the rest, but they decide one braking event at a time. The closest learning work, C1, penalises battery ageing, but no learning paper uses battery temperature or tests on unseen driving. And industry confirms the physics: Tesla limits regen when the battery is cold or full. *In one line: rules are safe but blind to the battery; learning adapts but is data-hungry and often drops the safety guarantee.*

### Slide 7 · Seven criteria
*On screen: seven icons, K1 to K7.*

> We scored the 13 controller papers on seven criteria: battery temperature as an input, battery stress in the goal, looking ahead, reporting data cost, guaranteed braking, testing on unseen driving, and beating a one-step rival.

### Slide 8 · Comparison matrix
*On screen: 13 papers by 7 criteria; four columns boxed in red.*

> Here's every paper against every criterion. Yellow is yes, hatching is partial. Guaranteed braking, K5, is met by all the classical controllers but mostly not by the learning ones. Only one paper penalises stress. And four columns are completely empty.

### Slide 9 · The gap
*On screen: "No published controller meets K1 K3 K4 K6."*

> No controller we reviewed uses battery temperature, looks ahead, reports its data cost, or tests on unseen driving. Those four gaps are the problem we chose.

### Slide 10 · Gaps become requirements
*On screen: lines from K1–K7 to requirements R1–R5.*

> Each gap became a requirement: use battery temperature and plan ahead; trade energy against stress; never under-deliver braking; learn from a small budget; *and prove it on unseen driving against a one-step rival.*

### Slide 11 · Problem statement
*On screen: the problem statement types itself in, with R1–R4 underlined.*

> Together, that's our problem statement: a reinforcement-learning controller that splits braking between motor and friction, accounts for battery heat and charge over the whole drive, limits battery stress, never compromises braking, and learns from a limited number of simulations.

**Hand over:**
> To build that, we first had to model what the car and battery physically allow.

---

## Likely questions

- **Is all 3.7 kWh recoverable?** No. That's the potential energy m·g·h. Drag, rolling resistance, losses and the motor and battery limits all reduce what can be recovered.
- **How is your work different from C1?** C1 has no battery-temperature input, doesn't report its data budget, and tests on the same cycles it trained on. We add all three, plus a guaranteed-braking layer.
- **Why were only 13 of the 26 scored?** Reviews, the evaluation-method paper and the industry/battery sources aren't controllers. They're evidence, not competitors.
- **"No controller" — really?** No controller *in our review of 26 sources*. We don't claim it about the whole field.
