# Part 3 · The learning

**Slides 17–22 · about 2.5 minutes**

**What the audience should leave with:** the agent picks one of eleven values each second, is scored on energy minus four costs, uses reinforcement learning because today's choice changes tomorrow's limits, and learns mostly from logged Simulink drives, with extra practice on imagined ones.

Each slide draws itself in a few seconds. Start talking while it draws; say each number once it appears. Sentences in *italics* are optional.

---

### Slide 17 · Part III card
*On screen: "III · The learning", a small network with signals rippling through.*

> Now the controller itself.

### Slide 18 · The decision
*On screen: a dial from 0.0 to 1.0 that clicks between positions.*

> Every second while the car is braking, the agent turns this knob to one of eleven positions, from 0 to 1. That's the motor's share of the braking. When the car isn't braking, the knob stays at zero.

### Slide 19 · Reward
*On screen: a balance: one energy gain on the left, four cost weights on the right.*

> Each second, the agent gets a score. It gains for every watt-hour recovered. It pays four costs: battery stress when charging faster than half C, the battery running above 45 degrees, jumping the knob around, and any braking shortfall, which carries the heaviest weight. *The score is computed in Python from the logged physics, so we can change the weights without re-running a single simulation.*

### Slide 20 · Why reinforcement learning
*On screen: regen hard now → pack heats and fills → less regen later.*

> Why reinforcement learning, and not just the best choice for this second? Because of this chain: regen hard now, the pack heats up and fills, and later the limit is smaller. A one-second optimiser can't see that. Our agent weighs about the next 100 seconds, through a discount factor of 0.99.

### Slide 21 · Q-network
*On screen: 11 inputs, two hidden layers of 256, 11 outputs; the largest is highlighted.*

> The agent is a neural network, a Q-network. Eleven numbers go in, including speed, braking request, battery charge and battery temperature. Eleven scores come out, one per knob position: the future reward it expects. It picks the highest. We train it with Double DQN.

### Slide 22 · Deep Dyna-Q
*On screen: Simulink → real logs → agent; below, five world models feed imagined drives through a gate.*

> Simulink is accurate but slow, so the agent learns from recorded drives: 120 Simulink episodes, about 140 thousand one-second samples. Alongside it, five small networks learn just one thing: how the battery responds. If they pass accuracy checks, the agent also practises on imagined 20-second drives. *Speed and braking always come from real logs, so the models never have to invent the road.*

**Hand over:**
> Here's what happened when we actually trained it.

---

## Likely questions

- **Why discrete actions and DQN, not SAC or PPO?** Eleven discrete levels are fine-grained enough. DQN-style methods can learn from logged data, and the small network is easy to run inside Simulink.
- **What exactly is a Q-value?** The total discounted reward the agent expects if it picks that action now and acts well afterwards. No labels: it's learned from rewards, not classification.
- **Why five world models?** Where they disagree, the prediction is uncertain, so an imagined drive stops before it drifts.
- **How does the policy run in Simulink?** The trained weights are exported to a .mat file, and a MATLAB Function block runs the same network. A parity test checks the outputs match Python.
