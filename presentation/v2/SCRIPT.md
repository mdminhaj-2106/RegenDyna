# RegenDyna: presentation script (mid-sem, deck v2)

29 slides, **about 10 minutes**, in **three parts**: one speaker per part, two handoffs in total.
Open `presentation/v2/index.html` and use the arrow keys (`r` replays a slide's animation).
Each slide draws itself in 2–6 seconds. Start talking while it draws; say each number once it appears.
Sentences in *italics* are optional: drop them if you're running long.
For what every picture means, and backup material for questions, see `STUDY_GUIDE.md`.

| Part | Slides | Story | Time |
|---|---|---|---|
| **1 · The problem** | 1–11 | Braking wastes real energy; what 26 sources do and miss; seven criteria, the gap, requirements, problem statement. | ~3.5 min |
| **2 · How it works** | 12–21 | What limits regen; the safety layer; why the battery forces look-ahead; the RL agent and how it learns. | ~3.5 min |
| **3 · What we found** | 22–29 | Two training failures and their fixes; results against four baselines; our K1–K7 scorecard; honest misses. | ~3 min |

Rule for everyone: say **"dev set"**, never "test set". The held-out test drives haven't been run yet.

---

## Part 1 · The problem (slides 1–11)

**1 · Cover**
> Good morning. We are team RegenDyna, and this is our ME3106 project.

**2 · Title**
> When an electric car brakes, there are two ways to stop the wheel. The pads squeeze the disc and the energy becomes heat. Or the motor runs as a generator and charges the battery. Our project is a controller that decides, every second, how much of the braking the motor does.

**3 · Part I: The problem**
> First, why this matters, and what existing work already does.

**4 · Ghat descent**
> Take a 1600 kg car coming down a 12 km ghat at a 7 percent slope. It drops 840 metres, and gravity releases about 3.7 kilowatt-hours: nine percent of the battery, in one descent. *That's about sixty city stops' worth of energy.* The catch: halfway down, the battery can already be hot or nearly full, and then it can't take any more.

**5 · 26 sources, four families**
> To see how others split braking, we reviewed 26 sources in four families: five reviews, eight classical controllers, six learning-based controllers, which is the family we build on, and seven industry and battery-physics sources.

**6 · What the sources taught us**
> What did they teach us? The reviews agree that deep RL is data-hungry and leaves battery stress out of the objective. Classical controllers are safe, since friction always does the rest, but they decide per braking event and look at most a few seconds ahead. The closest learning work to ours, C1, penalises battery ageing, but no learning paper uses battery temperature or tests on unseen driving. And industry confirms the physics: Tesla limits regen when the battery is cold or full, and regen pulses heat the pack and plate lithium. *In short: rules are safe but blind to the battery; learning adapts but is data-hungry and often drops the safety guarantee.*

**7 · Seven criteria**
> To compare them fairly, we scored the 13 controller papers on seven criteria: battery temperature as an input, battery stress in the goal, looking ahead, reporting data cost, guaranteed braking, testing on unseen driving, and beating a one-step rival.

**8 · Matrix**
> Yellow is yes, hatching is partial. Guaranteed braking, K5, is met by the classical controllers but mostly not by the learning ones. And four columns are completely empty.

**9 · The gap**
> No controller we reviewed uses battery temperature, looks ahead, reports its data cost, or tests on unseen driving. Those four gaps are the problem we chose.

**10 · Gaps become requirements**
> Each gap became a requirement: use battery temperature and plan ahead; trade energy against stress; never under-deliver braking; learn from a small budget; *and prove it on unseen driving against a one-step rival.*

**11 · Problem statement**
> Together that's our problem statement: a reinforcement-learning controller that splits braking between motor and friction, accounts for battery heat and charge over the whole drive, limits battery stress, never compromises braking, and learns from a limited number of simulator episodes. R5 is how we evaluate it.

**Handoff:**
> Next: how we built it.

---

## Part 2 · How it works (slides 12–21)

**12 · Part II: How it works**
> We built the car and battery in Simulink, and the controller in Python.

**13 · Four limits**
> First, the motor can't take all the braking. The white line is the motor's limit. The cyan line is the battery's: it accepts at most 170 amps of charge. At low speed regen fades out. What you actually get is the yellow line, the smallest of these. At 50 km/h that's about 0.32 g. Anything above it has to come from friction.

**14 · Derating**
> The battery cuts this further. Above 90 percent charge, regen fades out. Outside 15 to 40 degrees it also fades, because charging a cold cell plates lithium and heat ages it.

**15 · Safety layer**
> So our controller turns just one knob, u: the share of braking it asks from the motor. The motor gives what it can, and the caliper always supplies the rest. The total always equals what the driver asked for, so every policy, even a random one, stops the car the same way. The learning only decides where the energy goes.

**16 · Heat**
> Here's why that decision is hard. Charging heats the battery, about a kilowatt at 1 C, and the heat leaves slowly. After 18 minutes the pack is 8 degrees hotter. Hard regen now means a hotter, more limited battery later.

**17 · Dial**
> So every second while braking, the agent picks u from eleven values, 0 to 1.

**18 · Reward**
> Each second it gets a score: plus the energy recovered, minus four costs: battery stress above half C, over-temperature, jumping u around, and braking shortfall, which is weighted heaviest.

**19 · Why RL**
> A one-second optimiser can't see this chain: regen hard now, the pack heats and fills, less regen later. Our agent uses a discount factor of 0.99, so it looks about 100 seconds ahead. That's why we use reinforcement learning.

**20 · Q-network**
> The agent is a Q-network. Eleven numbers go in, including speed, braking request, battery temperature and charge. Two hidden layers of 256. Eleven scores come out, one per u, and it picks the largest. We train it with Double DQN.

**21 · Deep Dyna-Q**
> Simulink is slow, so the agent learns from logged drives: 120 episodes, about 140 thousand one-second samples. Five small world models learn just the battery's response. If they pass accuracy checks, the agent also practises on imagined 20-second drives. *Speed and braking always come from the real logs, so the models never invent the road.*

**Handoff:**
> And here's what happened when we trained it.

---

## Part 3 · What we found (slides 22–29)

**22 · Part III: What we found**
> Two things broke on the way, then the results.

**23 · Q explosion**
> First, learning only from logs, the agent's scores blew up to 1194 when the true scale was about 7. It trusted actions it had barely tried. Conservative Q-learning fixed it by pushing untried actions down.

**24 · Action gap**
> Second, the difference between a good choice and a slightly worse one was 0.1 on a total of 26, smaller than the network's own error, so its choices were partly noise. Advantage learning widens that gap. The score went from 71.5 to 85.6.

**25 · Leaderboard**
> We ran every controller in Simulink on 20 unseen dev scenarios, averaging our agents over three training seeds. Always max regen: 89.3. Best-this-second optimiser: 88.8. Our agent: 85.6. With imagined practice: 81.9. A production-style rule: 67.4. Friction only: minus 3.5. So we're far ahead of the production rule and close to max regen, but not above it yet.

**26 · Replay**
> This replay shows why. On a 17-degree battery the agent holds u at 0.7 where max regen uses 1, but the charge rate never even reaches the stress threshold. The caution buys nothing: 65 watt-hours against 98.

**27 · K1–K7 applied to us**
> Back to the seven criteria, now applied to us. We meet six by design: battery temperature is an input, stress is in the reward, we look ahead, our data budget is reported, braking is guaranteed, and B3 is the one-step rival. K6 stays open until we run the held-out test drives.

**28 · Hypotheses**
> We report misses as misses. Imagined practice doesn't beat no practice yet, and the agent doesn't beat the one-step optimiser on the dev set. On ordinary driving, max regen is already near optimal. Hot batteries and long descents are where looking ahead should pay off.

**29 · Thank you**
> Thank you. Every number here comes from our configs and simulation logs. We're happy to take questions.

---

## Questions: which part answers

| Topic | Part |
|---|---|
| Motivation, energy numbers, literature, problem statement | 1 |
| Regen limits, derating, safety layer, battery heat, reward, Q-network, Dyna | 2 |
| CQL, advantage learning, training data, results, baselines, hypotheses | 3 |
