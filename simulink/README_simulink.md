# Simulink side (owner: R1)

`ev_regen.slx` does not exist yet. Build it in MATLAB R2024b (>= R2023b ok) following PRD section 7
(Figure 2): Drive Cycle Source -> Longitudinal Driver (PI) -> brake-blend controller
(policy @ 1 Hz ZOH + safety layer @ 100 Hz) -> Mapped Motor (110 kW PMSM) + friction brake
(1st-order lag 0.15 s) -> 1-RC ECM battery + lumped thermal (our own 4 equations, D2) ->
1-DOF driveline/vehicle body -> 1 s logger.

Solver: fixed-step ode3, 10 ms. Rapid Accelerator for batches, Normal for debugging.

Safety layer (PRD 7.7), every 10 ms:
    T_rg_cmd = min(u * T_req, T_rg_max)
    T_fr_cmd = T_req - T_rg_act      (closed loop on MEASURED regen torque)

Order of work: init_params -> regen_limit (+ export_limits_grid, run python parity test) ->
make_motor_map -> model -> verify_model (V1-V7) -> scenario_sampler -> run_episode -> run_batch.
Powertrain Blockset is not confirmed licensed for this install (risk R1), so build_model.m builds
every block from plain Simulink using the equations in the PRD -- no Blockset dependency.

Status (2026-09-29): build_model.m, scenario_sampler.m (+ read_yaml_flat.m), run_episode.m,
run_batch.m and policy_block.m (all policy_ids) are written, but UNTESTED -- there is no working
MATLAB in the environment that wrote them. First real steps in actual MATLAB, in order:
  1. `make_motor_map()` -- pure math, no Simulink, should just work; confirms init_params/config.
  2. `build_model()` -- constructs ev_regen.slx. Open it, eyeball the wiring, try compiling
     (Simulink > Update Diagram) before attempting a sim.
  3. `make_synthetic_cycle()` then `run_episode(scenario_sampler(1,'train'), 1, 'data/raw/tmp')`
     with `S.cycle = 'smoketest'` -- a full run using the made-up smoke-test speed trace (not a
     real drive cycle), to shake out Simulink.SimulationInput/sim() plumbing bugs cheaply.
  4. `verify_model()` -- runs V1 (energy balance) and V7 (determinism) automatically; V2-V6 are
     documented TODOs in that file (V2 needs a small model addition, V3/V4 need more synthetic
     scenarios, V5/V6 need real WLTP/UDDS data -- see cycles/README.md).
  5. Source the real drive-cycle .mat files (cycles/README.md), then `run_batch` for Round 0.
Report the FIRST error from each step back rather than trying to fix the whole chain blind.
