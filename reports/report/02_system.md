# 2 System

## 2.1 Architecture: two worlds that share only files (D1)

MATLAB/Simulink simulates whole episodes and writes one Parquet log plus a JSON metadata file per
episode (log schema v2). Python loads the logs, computes the reward (D5), trains the world model and
agent, and exports the Q-network weights to `qnet_weights.mat`. A hand-written MATLAB Function block
then runs the policy inside Simulink (D11). There is no live bridge, MATLAB Engine, ONNX or code
generation. Every episode is archived with its git hash, and logs can be re-scored without
re-simulating. Both sides read one set of configuration files (`config/*.json|yaml`). Parity tests
check that the regen-limit map agrees between MATLAB and Python to ≤ 1e-9 on a 10 000-point grid,
and that the Q-network forward pass agrees to ≤ 1e-5 on 1 000 states.

## 2.2 Vehicle

| Parameter | Value |
|---|---|
| Curb mass · payload | 1 600 kg · 0–300 kg |
| C_d · A · C_rr | 0.30 · 2.3 m² · 0.010 |
| Wheel radius | 0.31 m |
| Motor | PMSM, 250 N·m peak, 110 kW peak, 12 000 rpm |
| Reduction · driveline efficiency | 9 : 1 · 0.97 |
| Actuator lags | motor 0.02 s, friction 0.15 s |
| Max friction torque | 5 000 N·m (wheel) |
| Battery | 96 s, 113 Ah, 355 V nominal (40.1 kWh) |

## 2.3 Regenerative-braking limit (eq. 6, D3)

    T_rg,max  = f_v(v) · min( T_max(ω_m)·G·η_d ,  V_nom·I_chg,max / (ω_w·η_rg) )
    I_chg,max = 1.5 C · f_SOC(SOC) · f_T(T_b)
    T_max(ω)  = min(250, 110 000/ω)

with G = 9, η_d = 0.97, η_rg = 0.85 and 1 C = 113 A. The first term is the motor envelope at the
wheel: flat at 2 183 N·m up to a base speed of 440 rad/s (≈ 55 km/h), then power-limited. The second
term is the battery charge-current limit, a constant power, so the allowed torque falls as 1/speed.
f_v removes regen below 5 km/h and ramps it to full at 15 km/h. At 25 °C and SOC 0.5 the battery term
binds above about 36 km/h, and at 50 km/h the limit is ≈ 1 580 N·m (≈ 0.32 g).

Derating: f_SOC = 1 up to 90 % SOC, falling to 0 at 98 %. f_T = 0 below 0 °C, ramping to 1 at 15 °C,
flat to 40 °C, back to 0 at 50 °C. Cold charging plates lithium on the anode, and heat accelerates
ageing. Production cars apply the same restrictions (source D1).

## 2.4 Battery model (D2)

Our own four-equation model, with current positive when discharging:

    V        = OCV(SOC) − I·R₀(T_b) − V₁
    dV₁/dt   = I/C₁ − V₁/(R₁C₁)
    dSOC/dt  = −I / (3 600·Q_nom)
    C_th·dT_b/dt = I²R₀(T_b) − hA·(T_b − T_amb)

The cell OCV spans 3.00–4.18 V. R₀ = 0.08 Ω at 25 °C (× 2.0 at 0 °C, × 0.85 at 45 °C), R₁ = 0.03 Ω,
C₁ = 700 F (τ = 21 s), C_th = 120 kJ/K and hA = 25 W/K (thermal τ = 80 min). V₁ and T_b are logged,
so the battery state z = (SOC, T_b, V₁) is fully observed.

## 2.5 Safety layer and braking deficit

The motor receives min(u·T_req, T_rg,max) and friction receives T_req minus the *measured* regen
torque, so total braking equals T_req for every u, apart from actuator dynamics. Because the
hydraulic brake lags (0.15 s) far more than the motor (0.02 s), friction cannot instantly cover the
gap at braking onsets or when the regen limit drops. The resulting deficit is

    δ = max(0, T_req − T_regen − T_fric) / T_req

counted only on samples where T_req > 50 N·m (change C2). Friction-only braking (B0) already exceeds
5 % deficit on 13.4 % of braking steps on the development set, which sets a physical floor.

## 2.6 Simulator and verification

The plant runs at a 10 ms fixed step (ode3). The policy acts at 1 Hz with a zero-order hold (D4).
Episodes run in Rapid Accelerator mode (≈ 3 s per development episode on an Apple M4).

| Check | Status |
|---|---|
| V1 energy balance < 0.5 % | **open: 0.77 %** (suspected 1 Hz logging resolution; not confirmed) |
| V2–V6 limit binding, derating, thermal step, deficit, ZOH | partially scripted |
| V7 determinism | pass |
| Limit-map parity MATLAB ↔ Python | ≤ 1e-9 |
| Q-net parity Simulink ↔ PyTorch | ≤ 1e-5 |
| Coulomb counting vs logged SOC | 0.01 % |
