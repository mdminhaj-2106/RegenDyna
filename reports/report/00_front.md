---
title: "RegenDyna: model-based reinforcement learning for regenerative-braking energy management"
subtitle: "ME3106 Automotive Technology · IIT Patna · final report"
date: "November 2026"
---

**Team:** Anjney Lawaniya (2402CS11) · Sanskar Agrawal (2401CS11) · Mohd Minhaj Uddin (2401CS39) ·
Manda Saad (2401AI28) · Krish Kumar (2401CS83) · Ravi Kumar (2401AI51)

## Abstract

When an electric vehicle brakes, the requested wheel torque can be delivered by the motor acting as a
generator, which recharges the battery, or by the friction brakes, which waste it as heat. We learn a
policy that, once per second while braking, chooses the regenerative share u ∈ {0, 0.1, …, 1.0}. A
non-learned safety layer assigns the measured remainder to friction, so the vehicle's motion is
identical under every policy. The objective trades recovered energy against battery charge-rate
stress, over-temperature, actuator chatter and braking deficit. Because heat and state of charge
built up now restrict regeneration later, the problem is sequential, and we solve it with Deep Dyna-Q:
a Double DQN agent that also practises on imagined drives from a five-member probabilistic ensemble
that models only the battery's response, while speed, braking demand and grade are replayed from
logs. Physics runs in our own Simulink model (1-RC equivalent-circuit battery with a lumped thermal
node), and the two sides exchange only files. On five held-out test conditions the learned policy
recovers substantially more energy than a production-style rule (mean return 92.9 vs 78.6) but does
not beat always-maximum regeneration (98.3) or a one-step optimiser of the same reward (98.1). All four
of our pre-registered hypotheses are reported as missed (with H4's worst-case deficit sub-clause
passing at 12.7 % < 15 %). A controlled experiment shows that the
apparent harm from imagined practice was mostly a confound in the number of gradient updates. With
the update budget equalised, planning matches the model-free agent on the development set. In the
low-data regime the world model often fails its quality gates, which switches planning off: gate
reliability, not imagination quality, limits model-based RL here.
