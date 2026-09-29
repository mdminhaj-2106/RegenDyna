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
If Powertrain Blockset is not licensed (risk R1), build every block from plain Simulink using the
equations in the PRD.
