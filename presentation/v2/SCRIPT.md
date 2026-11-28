# RegenDyna: presentation script (mid-sem, deck v2)

30 slides, **about 10 minutes**, in four parts. Each part has its own script with the words to say, what's on screen, a handover line and likely questions.

| Part | Slides | Story | Time | Script |
|---|---|---|---|---|
| **I · The problem** | 1–11 | Braking wastes real energy. What 26 sources do and miss, seven criteria, the gap, requirements, problem statement. | ~3.5 min | [part-1-the-problem.md](script/part-1-the-problem.md) |
| **II · The physics** | 12–16 | How much regen the car can take, the safety layer, and why battery heat links now to later. | ~2 min | [part-2-the-physics.md](script/part-2-the-physics.md) |
| **III · The learning** | 17–22 | The decision, the reward, why RL, the Q-network, and learning from logs plus imagined drives. | ~2 min | [part-3-the-learning.md](script/part-3-the-learning.md) |
| **IV · What we found** | 23–30 | Two training failures and fixes, results on 20 unseen dev scenarios, our K1–K7 scorecard, honest misses. | ~2.5 min | [part-4-what-we-found.md](script/part-4-what-we-found.md) |

How to use it:
- Open `presentation/v2/index.html` and use the arrow keys (`r` replays a slide's animation). Each part starts on its own title card (I–IV), and every slide's footer shows its part.
- Each slide draws itself in a few seconds. Start talking while it draws; say each number once it appears.
- Sentences in *italics* are optional. Drop them if you're running long.
- Always say **"dev set"**, never "test set". The held-out test drives haven't been run yet.
- What every picture means, plus backup material for questions, is in [STUDY_GUIDE.md](STUDY_GUIDE.md).
