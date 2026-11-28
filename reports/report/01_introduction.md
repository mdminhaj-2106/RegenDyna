# 1 Introduction

## 1.1 The decision

An EV driver's brake request becomes a wheel torque demand T_req. Two actuators can meet it. The
permanent-magnet synchronous motor, run as a generator through the 9:1 reduction, returns energy to
the pack. The hydraulic friction brakes convert it to heat. Production cars use a simple rule: regen
up to the available limit, friction for the rest (source B1). We ask whether a learned controller can
do better by choosing, every second, the share of braking the motor provides:

  u ∈ {0, 0.1, …, 1.0},  motor torque = min(u·T_req, T_rg,max),  friction = T_req − measured regen.

Because friction always fills the *measured* remainder, the car decelerates identically under every
policy. The policy decides only where the energy goes (PRD decision D6, criterion K5).

## 1.2 How much energy is at stake

A 12 km descent at −7 % drops the 1 600 kg vehicle by 840 m, releasing m·g·Δh = 13.2 MJ = 3.66 kWh,
about 9 % of the 40.1 kWh pack (355 V × 113 Ah). A stop from 60 km/h releases ½mv² = 62 Wh, so one
descent carries the energy of about 59 city stops. Hills are where the split matters most, and where
the battery is most likely to refuse charge: starting at SOC 0.85, a descent pushes the pack past the
90 % knee where the charge limit begins to close.

## 1.3 Why it is a sequential problem

Charging at 1 C (113 A) dissipates I²R₀ ≈ 1.0 kW in the pack. The pack sheds heat at only
hA = 25 W/K against a heat capacity of 120 kJ/K, a time constant of 80 minutes. Heat and charge
accumulated now lower the regen limit (f_T, f_SOC) and raise the stress penalty g(T) for the rest of
the drive. A controller that optimises each second in isolation cannot see this chain. With
discount γ = 0.99 our agent values about 100 s ahead.

## 1.4 Gap in the literature

We reviewed 26 sources in four families: reviews (A1–A5), classical and MPC controllers (B1–B8),
learning-based controllers (C1–C6), and industry and battery studies (D1–D7). We scored the 13
controller papers (B1–B7, C1–C6) on seven criteria:

| K | Criterion: "yes" when the paper… | yes count |
|---|---|---|
| K1 | feeds battery temperature to the controller | 0 |
| K2 | penalises ageing, C-rate or heat in its objective | 1 |
| K3 | accounts for how regen now changes later limits | 0 |
| K4 | reports how much training data it needed | 0 |
| K5 | has a non-learned layer that guarantees braking | 8 |
| K6 | tests on drive cycles not used in training | 0 |
| K7 | beats a same-goal controller without look-ahead | 2 |

Classical controllers guarantee braking (K5) but are blind to the battery. Learning-based controllers
adapt, but none uses battery temperature, reports its data cost or tests on unseen driving, and most
lose the braking guarantee. No source in our review meets K1, K3, K4 or K6.

## 1.5 Requirements and problem statement

| Req | Requirement | From |
|---|---|---|
| R1 | Use battery temperature and charge; plan for later limits | K1, K3 |
| R2 | Trade recovered energy against battery stress | K2 |
| R3 | Never under-deliver the requested braking | K5 |
| R4 | Learn from a small simulation budget | K4 |
| R5 | Prove it on unseen driving against a one-step rival | K6, K7 |

**Problem statement.** Learn a regen-share policy that uses battery temperature and SOC to plan for
later limits (R1), trades recovered energy against battery stress (R2), never reduces the braking
delivered (R3), and learns from a small simulation budget (R4). It is evaluated on held-out cycles
against a one-step optimiser of the same objective (R5).

## 1.6 Hypotheses (fixed in the PRD before any experiment)

- **H1.** Planning with k = 5 imagined updates per real update gives ≥ 10 % higher test return than
  k = 0 at 20 and 40 real episodes.
- **H2.** The agent is ≥ B3 (one-step optimiser) overall and strictly better on T3 and T4.
- **H3.** Compared with B1 (always max regen), degradation proxy D is ≥ 15 % lower while η_rec drops
  by ≤ 5 percentage points.
- **H4.** Torque deficit exceeds 5 % in < 0.5 % of braking steps, and the worst case is < 15 %.

A measured miss is reported as a miss.
