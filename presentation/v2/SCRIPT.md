# RegenDyna: speaker script (mid-sem, deck v2)

27 slides, **about 9 minutes**, six speakers. Open `presentation/v2/index.html` and use the arrow keys (`r` replays a slide's animation).
Each slide draws itself in 2–6 seconds. Start talking while it draws; say the number once it appears.
Act title slides (3, 5, 9, 14, 20, 23) take two seconds: say the one line and move on.
For what each picture means, and for the backup material that was cut from the deck, see `STUDY_GUIDE.md`.

| Speaker | Slides | Part | Time |
|---|---|---|---|
| **Anjney** | 1–4 | Opening: why braking energy matters | 1 min |
| **Krish** | 5–8 | Literature gap and problem statement | 1.5 min |
| **Sanskar** | 9–11 | How much regen the car can take | 1 min |
| **Saad** | 12–13 | Safety layer and battery heat | 1 min |
| **Minhaj** | 14–22 | RL method, training, two fixes | 3 min |
| **Ravi** | 23–27 | Results and close | 1.5 min |

Rules:
- Say **"dev set"**, never "test set". The held-out test drives haven't been run yet.
- One fact per slide. If you're running long, drop the sentence in *italics*.

---

## Anjney (1–4) · 1 min

**1 · Cover**
> Good morning. We're team RegenDyna: Anjney, Sanskar, Minhaj, Saad, Krish and Ravi.

**2 · Title**
> When an electric car brakes, it can stop the wheel two ways: the pads turn motion into heat, or the motor works as a generator and charges the battery. Our controller decides, every second, how much of the braking the motor does.

**3 · Act I**
> Why this matters.

**4 · Ghat descent**
> A 1600 kg car coming down a 12 km ghat at 7 percent drops 840 metres. Gravity releases about 3.7 kilowatt-hours, nine percent of the battery, in one descent. *That's about 60 city stops' worth.* And halfway down, the battery may already be hot or full. Krish.

## Krish (5–8) · 1.5 min

**5 · Act II**
> What existing work does.

**6 · Seven criteria**
> We reviewed 26 sources and scored the 13 controller papers on seven criteria: does it use battery temperature, penalise battery stress, look ahead, report its data cost, guarantee braking, test on unseen driving, and beat a one-step rival.

**7 · Matrix**
> Four columns are empty. No paper we reviewed uses battery temperature, looks ahead, reports its data cost or tests on unseen driving. *And the learning-based papers mostly lose the braking guarantee that rule-based ones have.*

**8 · Problem statement**
> So our problem: a reinforcement-learning controller that splits braking between motor and friction, accounts for battery heat and charge over the whole drive, limits battery stress, never compromises braking, and learns from a limited number of simulations. Sanskar.

## Sanskar (9–11) · 1 min

**9 · Act III**
> The physics we built in Simulink.

**10 · Four limits**
> The motor can't take all the braking. The white line is the motor's limit. The cyan line is the battery's: it accepts at most 170 amps. At low speed, regen fades out. The yellow line is what you actually get: the smallest limit. At 50 km/h that's about 0.32 g. Anything above it must come from friction.

**11 · Derating**
> And the battery cuts that limit further: regen fades out above 90 percent charge, and outside 15 to 40 degrees, because cold charging plates lithium and heat ages the cell. Saad.

## Saad (12–13) · 1 min

**12 · Safety layer**
> Our controller turns one knob, u, the motor's share of braking. The motor gives what it can; the caliper always supplies the rest. So the total always equals what the driver asked for. Every policy, even a random one, stops the car the same way. The learning only decides where the energy goes.

**13 · Heat**
> Charging heats the battery: about a kilowatt at 1 C, and it leaves slowly. After 18 minutes the pack is 8 degrees hotter. So hard regen now means a hotter, more limited battery later. That's why we need a controller that plans ahead. Minhaj.

## Minhaj (14–22) · 3 min

**14 · Act IV**
> The method.

**15 · Dial**
> Every second while braking, the agent picks u from eleven values, 0 to 1.

**16 · Reward**
> It is scored every second: plus energy recovered, minus four costs: battery stress above half C, over-temperature, jumping u around, and braking shortfall, which is weighted heaviest.

**17 · Why RL**
> A one-second optimiser can't see this chain: regen hard now, the pack heats and fills, less regen later. With a discount factor of 0.99 our agent looks about 100 seconds ahead.

**18 · Q-network**
> The agent is a Q-network: eleven numbers in, including battery temperature and charge; two layers of 256; eleven scores out, one per u. It picks the largest. We train it with Double DQN.

**19 · Deep Dyna-Q**
> Simulink runs are slow, so the agent learns from logged drives: 120 episodes, about 140 thousand one-second samples. Five small world models learn only the battery's response. If they pass accuracy checks, the agent also practises on imagined 20-second drives. *Speed and braking always come from the real logs.*

**20 · Act V**
> Two things that broke.

**21 · Q explosion**
> First, learning only from logs, the agent's scores blew up to 1194 when the true scale was about 7: it trusted actions it had barely tried. Conservative Q-learning fixed it by pushing untried actions down.

**22 · Action gap**
> Second, the difference between good and slightly worse choices was 0.1 on a total of 26, smaller than the network's error. Advantage learning widens that gap. The score went from 71.5 to 85.6. Ravi.

## Ravi (23–27) · 1.5 min

**23 · Act VI**
> Results.

**24 · Leaderboard**
> We ran every controller in Simulink on 20 unseen dev scenarios, averaged over three training seeds. Always max regen: 89.3. Best-this-second optimiser: 88.8. Our agent: 85.6. With imagined practice: 81.9. A production-style rule: 67.4. Friction only: minus 3.5. Far ahead of the rule, close to max regen, not above it yet.

**25 · Replay**
> Here's why. On a 17-degree battery the agent holds u at 0.7 where max regen uses 1, but the charge rate never even reaches the stress threshold. The caution buys nothing: 65 watt-hours against 98.

**26 · Hypotheses**
> We report misses as misses. Imagined practice doesn't beat no practice yet, and the agent doesn't beat the one-step optimiser on the dev set. On driving like this, max regen is already near optimal. Hot batteries and long descents are where looking ahead should pay off.

**27 · Thank you**
> Thank you. Every number here comes from our configs and simulation logs. Happy to take questions.

---

## Questions: who answers first

| Topic | First | Backup |
|---|---|---|
| Motivation, energy numbers | Anjney | Sanskar |
| Literature, criteria, problem statement | Krish | Anjney |
| Regen limits, motor, derating | Sanskar | Saad |
| Safety layer, deficit, battery model, heat | Saad | Sanskar |
| RL, reward, Q-net, Dyna, CQL, training | Minhaj | Ravi |
| Results, baselines, hypotheses | Ravi | Minhaj |
