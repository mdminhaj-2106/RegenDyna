# Part 4 · What we found

**Slides 23–30 · about 2.5 minutes**

**What the audience should leave with:** we found and fixed two real training failures, the agent beats a production-style rule by a wide margin but doesn't yet beat always-max-regen, we know exactly where it falls short, and we report our misses honestly.

Each slide draws itself in a few seconds. Start talking while it draws; say each number once it appears. Sentences in *italics* are optional.
Always say **"dev set"**, never "test set": the held-out test drives haven't been run yet.

---

### Slide 23 · Part IV card
*On screen: "IV · What we found", a gauge whose needle settles at 85.6.*

> Two things broke along the way. Then the results.

### Slide 24 · Q-values exploded
*On screen: a bar climbs to 1,194, then a "CQL" clamp crushes it to about 7.*

> First: learning only from logged drives, the agent's scores blew up to 1194, when the true scale was about 7. It had become over-confident about actions it had barely tried. Conservative Q-learning fixed this by pushing down the scores of untried actions.

### Slide 25 · The action gap
*On screen: a vernier caliper measures 26; a magnifier shows a 0.1 difference; 71.5 → 85.6.*

> Second: a whole braking second is worth about 26 in future reward, but a good choice and a slightly worse one differ by only 0.1. That's smaller than the network's own error, so its choices were partly noise. Advantage learning widens that gap, and the score went from 71.5 to 85.6.

### Slide 26 · Leaderboard
*On screen: six bars; ours in yellow.*

> We ran every controller in Simulink on 20 unseen dev scenarios with identical driving, averaging our agent over three training runs. Always maximum regen: 89.3. Best-choice-this-second: 88.8. Our agent: 85.6. With imagined practice: 81.9. A production-style rule: 67.4. Friction only: minus 3.5. Far ahead of the production rule, close to max regen, not above it yet.

### Slide 27 · Replay
*On screen: a real Simulink log: speed, the knob position (grey max regen, yellow our agent), energy recovered; counters 98 Wh vs 65 Wh.*

> This replay shows where we lose. On a 17-degree battery, our agent holds the knob at 0.7 where maximum regen uses 1. But the charge rate never even reaches the point where stress costs anything. The caution buys nothing: 65 watt-hours against 98.

### Slide 28 · K1–K7 applied to us
*On screen: the seven criteria from the literature, each stamped MET except K6, PLANNED.*

> Back to the seven criteria from the literature, applied to us. By design we meet six. The open one is testing on unseen drive cycles, which waits for the held-out test drives.

### Slide 29 · Hypotheses
*On screen: two red stamps, "NOT SUPPORTED YET" and "NOT MET ON DEV".*

> And we report misses as misses. Imagined practice doesn't beat no practice yet, and our agent doesn't beat the one-step optimiser on the dev set. On ordinary driving, maximum regen is already close to optimal. Hot batteries and long descents are where looking ahead should pay off.

### Slide 30 · Thank you
*On screen: the wheel coasts to a stop; its energy fills the pack.*

> Thank you. Every number in this presentation comes from our configuration files and simulation logs. We're happy to take questions.

---

## Likely questions

- **So the agent loses to always-max-regen. What's the point?** On training-like driving, max regen is nearly optimal, so there's little to gain. Look-ahead should pay off when heat or a full battery matter: the hot and long-descent test cases.
- **Why is imagined practice worse?** Practice also means six times more gradient updates. With the same extra updates and no imagination, the agent dropped to 82.9 on its own. So most of the drop comes from over-training, not imagination.
- **What's the dev set?** 20 Simulink scenarios from the same kind of driving as training, but never used in training. The held-out test set (five fixed drives) hasn't been run.
- **Why three seeds?** RL results vary between training runs: our agent ranged from 83.8 to 88.1. Averaging is the honest number.
