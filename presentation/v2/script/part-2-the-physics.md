# Part 2 · The physics

**Slides 12–16 · about 2 minutes**

**What the audience should leave with:** the motor can only take part of the braking, the battery's charge and temperature shrink that part, a safety layer keeps braking identical for every policy, and battery heat links what we do now to what we can do later.

Each slide draws itself in a few seconds. Start talking while it draws; say each number once it appears. Sentences in *italics* are optional.

---

### Slide 12 · Part II card
*On screen: "II · The physics", a planetary gear set turning.*

> We modelled the car, motor, brakes and battery in Simulink. Here's what that model tells us.

### Slide 13 · Four limits, the smallest wins
*On screen: wheel torque against speed; white motor line, cyan battery line, yellow "what you get".*

> The motor can't take all the braking. The white line is the motor's own limit. The cyan line is the battery's: it accepts at most 170 amps of charge, so at higher speed the allowed torque falls. Near standstill, regen fades out. The car gets the yellow line, the smallest of these: at 50 km/h, about 0.32 g. Anything above it comes from friction.

### Slide 14 · Derating
*On screen: two curves, regen allowed against charge level and against battery temperature.*

> The battery shrinks that limit further. Above 90 percent charge, regen fades out, because a full battery has no room. Below 15 degrees and above 40 it fades as well: charging a cold cell deposits lithium metal, and heat ages the cell.

### Slide 15 · Safety layer
*On screen: driver → knob u → motor and caliper; a bar whose split moves but whose total stays fixed.*

> So our controller turns one knob, u: the share of braking it asks from the motor. The motor delivers what it can, and friction always supplies the rest, so the total always equals what the driver asked for. Every controller, even a random one, stops the car the same way. The learning only decides where the energy goes.

### Slide 16 · Heat
*On screen: a battery pack warming in time-lapse; heat in fast, out slowly.*

> And here's what makes the decision hard. Charging heats the battery, about a kilowatt at one C, and that heat leaves very slowly. After 18 minutes of steady charging the pack is 8 degrees hotter. So hard regen now means a hotter, more limited battery later. *That link between now and later is exactly why a simple rule isn't enough.*

**Hand over:**
> So how does the controller learn to make that trade-off?

---

## Likely questions

- **Why does the battery limit fall with speed?** The current limit fixes the charging power. Braking torque is power divided by wheel speed, so at higher speed the same power means less torque.
- **What does 0.32 g mean?** About 3.2 m/s² of deceleration. That covers most gentle city braking; harder stops need friction too.
- **What is the "deficit"?** The friction brake reacts in 0.15 s and the motor in 0.02 s. When regen drops out suddenly, braking briefly falls short of the request. The reward penalises that shortfall heavily.
- **What battery model do you use?** An equivalent circuit (voltage source, resistor and an RC pair) plus a lumped thermal model: 96 cells, 355 V, 113 Ah.
