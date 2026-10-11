# RegenDyna: speaker script (mid-sem, deck v2)

42 slides, about 19 minutes, six speakers. Open the deck with `presentation/v2/index.html` (arrow keys; `r` replays a slide's animation).
Every slide animates in over 2–6 seconds. **Wait for the drawing to finish before you start talking about a number.**
Slide numbers below match the deck. For what every picture means, read `STUDY_GUIDE.md`.

| # | Speaker | Slides | Part | Time |
|---|---|---|---|---|
| 1 | **Anjney** | 1–6 | Opening, Act I: where braking energy goes | 2.5 min |
| 2 | **Krish** | 7–13 | Act II: literature review and problem statement | 3 min |
| 3 | **Sanskar** | 14–19 | Act III (a): forces, gears, motor, regen limits | 3 min |
| 4 | **Saad** | 20–24 | Act III (b): brake blending, safety layer, battery | 2.5 min |
| 5 | **Minhaj** | 25–35 | Acts IV and V: the RL method, training, what broke | 5.5 min |
| 6 | **Ravi** | 36–42 | Act VI: results, honest scorecard, close | 3 min |

Rules for everyone:
- Say **"at the wheel"** for torques: every torque in the deck is wheel-side.
- Say **"dev set"** for results, never "test set". The held-out test set T1–T5 has not been run yet, and saying "test" is the one claim we must not make.
- One sentence of handoff at the end of your part (written below) so the transition sounds planned.

---

## 1 · Anjney: opening and hook (slides 1–6)

**Slide 1: cover (team parts list)**
> Good morning. We are team RegenDyna, for ME3106 Automotive Technology. I'm Anjney, and with me are Sanskar, Minhaj, Saad, Krish and Ravi. We drew the team as the parts list of an engineering drawing, because this project is a machine with six parts.

**Slide 2: title (rotor and caliper)**
> Our project is energy management for regenerative braking. Look at the wheel: when an electric car brakes, it can stop that wheel in two ways. The red caliper squeezes the disc and turns motion into heat. Or the motor works as a generator and sends that energy into the battery, the yellow flow. Our controller decides, every second, how much of the braking the motor does and how much it leaves to the pads.

**Slide 3: Act I card**
> First, why this matters.

**Slide 4: ghat descent** (let the car finish the slope; the counter reaches 3.66 kWh)
> Take a car of 1600 kilograms coming down a 12 km ghat at a 7 percent slope. That is 840 metres of height. Gravity hands the car m·g·h of energy: about 3.7 kilowatt-hours. That is about 9 percent of a 40 kWh battery, released in one descent, and the brakes have to absorb all of it.

**Slide 5: heat or charge**
> Every stop makes a choice. Friction: the pads squeeze the disc and the energy is gone as heat. Regen: the motor runs as a generator and pushes the energy back into the pack.

**Slide 6: stops vs hills**
> How big is that? One stop from 60 km/h is half m v squared, about 62 watt-hours. One ghat descent is worth 59 of those stops. So hills are where the split matters most. And on a long hill the battery can fill up, or get hot, halfway down, which changes what it can accept for the rest of the descent. Keep that in mind; it's the reason we need a controller that plans ahead.

**Handoff:**
> Before building anything we checked what the literature already does. Krish.

---

## 2 · Krish: literature (slides 7–13)

**Slide 7: Act II card**
> I read and scored the existing work.

**Slide 8: 26 sources, four families**
> We collected 26 sources in four families. A: five review papers that map the field. B: eight classical controllers: rule-based, fuzzy logic, game theory and model-predictive control. C: six learning-based controllers, mostly deep reinforcement learning. That's the family we build on. D: seven industry and battery-physics sources: Tesla's manual, Bosch hardware, and battery heating and ageing studies.

**Slide 9: seven criteria K1–K7**
> To compare them fairly we defined seven criteria. K1: does the controller use battery temperature as an input? K2: does it penalise battery stress in its goal? K3: does it look ahead, knowing that regen now changes the limits later? K4: does it report how much data training needed? K5: is the requested braking always delivered? K6: is it tested on driving it never saw in training? K7: does it beat a one-step rival that optimises the same goal without looking ahead?

**Slide 10: comparison matrix**
> Here are the 13 controller papers, B1 to B7 and C1 to C6, scored on all seven. Yellow is yes, yellow hatching is partial, grey hatching means the paper didn't say. Look at the bottom row: zero yes for K1, K3, K4 and K6. K5 is the column most papers meet, and mostly the classical ones. The learning-based papers often drop the safety guarantee.

**Slide 11: the gap**
> So no published controller we found uses battery temperature, looks ahead, reports its data cost, or tests on unseen driving. These four gaps are the problem we chose.

**Slide 12: gaps become five requirements**
> Each gap became a requirement. K1 and K3 give R1: use battery temperature and charge, and plan for later limits. K2 gives R2: trade energy against battery stress. K5 gives R3: never under-deliver the braking. K4 gives R4: learn from a small simulation budget. K6 and K7 give R5: prove it on unseen driving against a one-step rival.

**Slide 13: problem statement**
> Put together, our problem statement is: design a reinforcement-learning controller for regenerative braking that splits braking between motor and friction while accounting for battery thermal and charge state over the whole drive, limiting high-current battery stress, never compromising the requested deceleration, and learned from a limited budget of simulator episodes. R5 is not in the sentence; it is how we evaluate.

**Handoff:**
> To build that controller, we needed the physics of the car and the battery. Sanskar.

---

## 3 · Sanskar: vehicle, motor and regen limits (slides 14–19)

**Slide 14: Act III card**
> Act three: the physics. I'll cover the vehicle and the motor; Saad will cover the brakes and the battery.

**Slide 15: five forces**
> These are the five forces on a car braking down a 7 percent slope, at 60 km/h. Air drag, half rho Cd A v squared: 115 newtons. Rolling resistance, Crr m g: 157 newtons. Gravity along the slope, m g sin theta: about 1100 newtons, pushing the car downhill. Weight, 15.7 kilonewtons, straight down. And the brake force, which is whatever it takes to stop the car. Newton's second law along the road, written at the bottom, is the equation our Simulink model integrates. Notice that downhill, gravity is ten times bigger than drag. That is why the ghat matters.

**Slide 16: gear reduction**
> The motor doesn't connect directly to the wheel. There's a 9-to-1 reduction: nine motor turns for one wheel turn. We've drawn it as two 3-to-1 stages. Torque multiplies by the ratio and loses 3 percent in the gears: 250 newton-metres at the motor becomes about 2180 at the wheel. At 60 km/h the wheel spins at 54 radians per second and the motor at 484. From here on, every torque is measured at the wheel.

**Slide 17: torque-speed curve**
> This is the motor's limit. Up to the base speed, 440 radians per second, about 55 km/h, it can give the full 250 newton-metres: torque-limited. Above that, it hits its 110 kilowatt power limit, so the torque falls as one over speed: power-limited. The same machine drives and brakes, so this curve also caps regen braking.

**Slide 18: four limits, the smallest wins**
> But the motor isn't the only limit on regen. This plot is the most important physics slide. The white curve is the motor limit I just showed. The cyan curve is the battery's limit: it can accept at most 1.5 C, which is 170 amps of charging current, and at higher speed the same current carries more power, so the allowed torque falls. Third, state of charge and temperature can cut that current; that's the next slide. Fourth, below 15 km/h regen fades out, and it's zero below 5. The yellow curve is what the car actually gets: the smallest of the limits, times the fades. At 50 km/h, that's 1580 newton-metres, a deceleration of about 0.32 g. Anything the driver asks for above the yellow line must come from friction.

**Slide 19: derating curves**
> And the battery refuses charge in three situations. Left: a full battery. Regen fades from 90 percent state of charge and is zero at 98. Right: temperature. Full current only between 15 and 40 degrees. Below 15 it ramps down to zero at 0 degrees, because charging a cold lithium cell plates lithium metal on the anode. Above 40 it ramps down to zero at 50, because heat ages the cell. These two factors multiply the battery current limit on the previous slide.

**Handoff:**
> So the motor can only take part of the braking. Saad will show how friction covers the rest, and what happens inside the battery.

---

## 4 · Saad: blending, safety and the battery (slides 20–24)

**Slide 20: brake blending** (let the time cursor run to the end)
> This is one braking event over seven seconds. The white line is what the driver asks for. Yellow is the regen part, going to the battery; red hatching is the friction part, turning into heat. Friction always fills the gap. Watch around 3.2 seconds: the regen limit drops out, and friction has to take over. The motor reacts in 20 milliseconds, but the hydraulic friction brake needs 150, so for a moment the total falls short of the request. We call that shortfall the deficit, and our reward punishes it. This plot is simulated from our configuration lags, as an illustration.

**Slide 21: safety layer**
> This is the key design decision. The policy only turns one knob, u, the share of braking it asks the motor for. The motor gives the smaller of u times the request and the limit. The caliper then gives the request minus whatever regen was actually measured. So in the bar on the right the split moves, but the total always equals the driver's request. Every policy, even a random one, stops the car the same way. The learning part can't make braking unsafe; it only moves energy between the battery and the pads.

**Slide 22: battery circuit**
> Now the battery. We model it with an equivalent circuit, a standard electrical model of a cell. 96 cells in series, 355 volts, 113 amp-hours. 1 C means 113 amps, a full charge in one hour. The terminal voltage is the open-circuit voltage, which depends on state of charge, minus the drop across R0, minus V1, the voltage on an RC pair that gives a slow 21-second lag. R0 doubles at 0 °C, so a cold battery wastes more energy as heat. The cyan dots are the charging current during regen.

**Slide 23: heat balance** (it's a time-lapse: one second on screen is two minutes of driving)
> The current heats the battery: I squared R0. At a steady 1 C that's about one kilowatt. The heat leaves through the surface at only 25 watts per kelvin, and the pack stores 120 kilojoules per kelvin. So heat goes in fast and leaves slowly: after 18 minutes of steady 1 C charging the pack is about 8 degrees hotter, and it would settle 41 degrees above the air. This is why regen now can limit regen later.

**Slide 24: stress penalty**
> So we put battery stress in the goal. Charging below 0.5 C is free. Above it, the penalty grows with the square of the C-rate, and it is multiplied when the battery is cold or hot: 2.3 times at 5 °C, 1 at 25 °C, 2 at 45 °C. These weights come from our reward configuration.

**Handoff:**
> That's the physics. Minhaj will explain how the controller learns to use it.

---

## 5 · Minhaj: RL method, training, what broke (slides 25–35)

**Slide 25: Act IV card**
> Act four: the method.

**Slide 26: the dial**
> Our controller turns one knob with eleven clicks: u from 0 to 1 in steps of 0.1, once a second while braking. u is the share of braking the motor does; friction always does the rest. When the car isn't braking, the only allowed action is 0. That's called action masking.

**Slide 27: reward balance**
> Every second, the agent gets a score, the reward. One gain: 0.1 per watt-hour recovered. Four costs: battery stress above 0.5 C; over-temperature above 45 °C; chatter, which is jumping u around; and deficit squared, the braking shortfall, with the biggest weight, 2. We compute the reward only in Python, from the logged physics. So if we change the weights we can re-score old data without re-running Simulink.

**Slide 28: why RL**
> Why reinforcement learning and not a simple optimiser? Because of this chain. Regen hard now, the pack heats and fills, and the regen limit gets smaller later. A one-second optimiser can't see that. Our agent uses a discount factor gamma of 0.99, so it values about 100 seconds ahead: one over one minus gamma.

**Slide 29: the Q-network**
> The agent is a neural network, a Q-network. Eleven numbers go in: speed, braking request, whether we're braking, road grade now and ahead, state of charge, battery temperature, air temperature, how much regen is available, the last u and the last current. Two hidden layers of 256. Eleven numbers come out, one score per u: the total future reward the agent expects if it picks that u now. It picks the largest. This is not classification: there are no correct labels, only rewards. We train it with Double DQN, a standard deep Q-learning method that uses a second network to avoid over-estimating the scores.

**Slide 30: Deep Dyna-Q**
> Simulink is accurate but slow: every episode costs real time. So our method is Deep Dyna-Q. The agent learns from real logged drives. Alongside it, five small neural networks, the world models, learn only how the battery responds: state of charge, temperature, voltage, energy and current. Speed and braking come straight from the real logs, so the models never have to invent the road. Before the agent may practise on the models, they must pass accuracy gates, for example R squared at least 0.95. If they pass, the agent practises on imagined 20-second drives, five imagined updates per real one. Five models, not one, so we can see when they disagree and stop an imagined drive before it drifts.

**Slide 31: two worlds**
> Engineering-wise there are two worlds that only share files. MATLAB Simulink simulates the car and battery every 10 milliseconds and writes whole episodes as log files. Python reads the logs, computes rewards, trains the world models and the agent, and sends back the network weights as a .mat file. In Simulink the policy is a hand-written network forward pass in a MATLAB Function block. Parity tests check both sides compute the same limits and the same network outputs.

> Training, in numbers: Round 0 is 120 Simulink episodes from four exploration policies (random each second, random constant per event, greedy, and epsilon-greedy). We split them by episode: 108 to train, 12 to validate, about 140,000 one-second lessons. 100,000 updates with batches of 256, three random seeds.

**Slide 32: Act V card**
> Act five: what broke. The oscilloscope shows what our first training runs looked like.

**Slide 33: six failures**
> We hit six failures, and each was found by measuring, not guessing. One: fake braking deficits, from dividing by nearly zero at pedal onset; we guarded the ratio. Two: Q-values exploded; I'll show that next. Three: the CQL fix applied to imagined data made each seed lock onto one arbitrary u; we apply it only to real data. Four: our one-step baseline B3 was broken and always picked u = 1; we fixed its search. Five: the inputs in Simulink differed slightly from training, so they agreed on only 94 percent of decisions; now 100 percent. Six: a tiny action gap, the last slide of this act.

**Slide 34: Q-value explosion**
> The agent's scores grew to 1194, when the true scale of the return was about 7. Why? It learns only from logs, and its target takes the maximum score over all eleven actions, including actions it had barely tried. Their wrong guesses fed back into themselves. The fix is CQL, conservative Q-learning: it pushes all scores down a little and the actually-logged action up, so untried actions can't float. Our project spec already named it as the fallback if training diverged.

**Slide 35: the action gap**
> Last problem. One braking second is worth about 26 in total future reward. Choosing u = 1 instead of u = 0.6 changes that by only about 0.1, smaller than the network's fitting error. So its ranking of the eleven choices was partly noise. The fix is advantage learning: a change to the training target that widens the gap between the best action and the rest, without changing the network. The dev return went from 71.5 to 85.6.

**Handoff:**
> So how good is the agent? Ravi has the results.

---

## 6 · Ravi: results and close (slides 36–42)

**Slide 36: Act VI card**
> Act six: results. The needle settles at our agent's score; the cyan tick is max regen.

**Slide 37: leaderboard**
> We ran every controller in Simulink on 20 unseen dev scenarios, with exactly the same speed and braking for each. Agents are averaged over three training seeds. The score is the total reward. B1, always max regen: 89.3. B3, the best choice for this second only: 88.8. Our agent: 85.6. Our agent with imagined practice: 81.9. B2, a production-style rule: 67.4. B0, friction only: minus 3.5. So the agent is far ahead of the production-style rule and close to max regen, but not above it yet.

**Slide 38: does planning help?**
> Our hypothesis was that imagined practice helps. On this data, not yet. With practice the score drops from 85.6 to 81.9. But practice also means six times more gradient updates. When we gave the no-practice agent the same 600,000 updates, it dropped to 82.9 on its own. So 2.7 points come from the extra updates, and only 1.0 from imagined data, which is inside the spread between seeds. Imagined practice isn't clearly harmful; it doesn't yet pay for its extra updates.

**Slide 39: replay** (let it play; about 10 seconds)
> This is a real Simulink log, dev scenario 5010, battery at 17 °C. Top: speed and braking request. Middle: the regen share. Grey is max regen, yellow is our agent. Bottom: energy recovered. Our agent holds u at 0.7 where max regen uses 1. But the charge rate never even reaches 0.5 C, so there's no stress to avoid. The caution buys nothing and costs energy: 65 watt-hours against 98. This is the agent's main weakness, and we can see exactly where it is.

**Slide 40: our own scorecard**
> We scored ourselves on the same seven criteria we used for the literature. K1: battery temperature is an input. K2: stress and heat are in the reward. K3: gamma 0.99 looks about 100 seconds ahead. K4: a fixed, reported budget. K5: friction always fills the rest. K7: B3 is exactly the one-step rival. K6, unseen test cycles, is still planned: we haven't touched the held-out test set yet.

**Slide 41: hypotheses**
> And we report misses as misses. H1, planning beats no planning by 10 percent: not supported yet. H2, the agent at least matches the one-step optimiser B3: not met on the dev set, 85.6 against 88.8. On training-like driving, max regen is already close to optimal. H3 and H4 are measured on the held-out test set.

**Slide 42: thank you**
> Thank you. Every number in this deck is computed from our configuration files and simulation logs. We're happy to take questions.

---

## Questions: who answers what

| Topic | First answer | Backup |
|---|---|---|
| Sources, criteria, "why these papers" | Krish | Anjney |
| Forces, gears, motor curve, regen limit | Sanskar | Saad |
| Blending, deficit, safety layer, battery model, heat | Saad | Sanskar |
| RL, Q-net, reward, Dyna, CQL, training, Simulink↔Python | Minhaj | Ravi |
| Results, baselines, replay, hypotheses | Ravi | Minhaj |
| Why the project matters, energy numbers | Anjney | Sanskar |

The full question bank, with answers, is at the end of `STUDY_GUIDE.md`.
