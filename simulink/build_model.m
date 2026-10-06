function build_model()
%BUILD_MODEL Programmatically construct simulink/ev_regen.slx (PRD Figure 2, D2/D4/D11), using
%plain core Simulink (no Powertrain Blockset -- licence not confirmed for this project, so this
%follows the PRD's own documented fallback, risk R1) plus two MATLAB Function blocks that hold
%essentially all the physics as reviewable MATLAB code (eq. 1-8), rather than a large web of
%primitive Sum/Product/Lookup blocks. Owner: R1.
%
% ponytail: this script was written carefully against the PRD but NEVER RUN -- there is no working
% MATLAB install in the environment that authored it. Run it once, open_system('ev_regen') and try
% a short sim; the first error is much more useful to send back than trying to debug this file by
% re-reading it. Known rough edges, flagged inline: the driver PI gains (Kp/Ki) are a first guess,
% not tuned. policy_1hz's I_prev is the true previous-second mean (from the SOC change).
%
% Every physical quantity needed at 10 ms is logged raw via one 16-wide Out1 (v, x, grade,
% grade_ahead, T_req, P_trac, braking, SOC, T_b, T_rg_max, u_cmd, T_rg_act, T_fr_act, I_batt, Vt,
% V1, in that order); 1 Hz aggregation (means, peaks, Wh integrals) happens in run_episode.m as a
% post-processing step in plain MATLAB, not inside the model -- much lower-risk to get right than
% scripting reset-integrator/tick logic into the block diagram itself.
%
% Packed-vector layout (documented once here; each MATLAB Function block unpacks by index):
%   veh_p  = [curb_mass_kg, CdA, air_density, Crr, wheel_radius_m, gear_ratio, driveline_eff,
%             max_friction_torque_Nm, g_m_s2]                                    (1x9)
%   mot_p  = [peak_torque_Nm, peak_power_W, kc, ki, kw, C0_W, torque_lag_s]       (1x7)
%   batt_p = [R1_ohm, C1_F, Cth_J_per_K, hA_W_per_K, q_nom_Ah]                    (1x5)
%   lim_p  = [i_chg_max_C, eta_regen_limit, v_nom, q_nom_Ah, braking_threshold_Nm] (1x5)
%   R0_t, f_soc_t, f_temp_t, f_speed_t, ocv_t = [x breakpoints row; y values row]  (2xN)
%
% Per-episode workspace variables run_episode.m must assignin('base', ...) before sim() (besides
% the vstar external input): T_amb0, SOC0, Tb0, V10, payload_kg, grade_bp (1x2001, dx=10m out to
% 20 km), grade_y (1x2001), policy_id, refresh_eps, qnet_W1/b1/W2/b2/W3/b3/mu/sd/zmask (the Q-net,
% flat -- any correctly-shaped placeholder is fine as long as policy_id ~= 20), episode_stop_time.

root = fileparts(fileparts(mfilename('fullpath')));
P = init_params(root);
mdl = 'ev_regen';
if bdIsLoaded(mdl), close_system(mdl, 0); end
new_system(mdl);
open_system(mdl);
set_param(mdl, 'SolverType', 'Fixed-step', 'Solver', 'ode3', 'FixedStep', '0.01', ...
    'StopTime', 'episode_stop_time');

v = P.veh.vehicle; m = P.veh.motor; b = P.veh.battery; l = P.lim; fr = P.veh.friction_brake;
veh_p = [v.curb_mass_kg, v.cd*v.frontal_area_m2, v.air_density_kg_m3, v.crr, v.wheel_radius_m, ...
         v.gear_ratio, v.driveline_eff, v.max_friction_torque_Nm, v.g_m_s2];
mot_p = [m.peak_torque_Nm, m.peak_power_W, m.loss_model.kc, m.loss_model.ki, m.loss_model.kw, ...
         m.loss_model.C0_W, m.torque_lag_s];
batt_p = [b.R1_ohm, b.C1_F, b.C_th_J_per_K, b.hA_W_per_K, b.q_nom_Ah];
lim_p = [l.i_chg_max_C, l.eta_regen_limit, l.v_nom, l.q_nom_Ah, l.braking_threshold_Nm];
R0_t = [b.R0_temp_factor.x_C(:)'; b.R0_temp_factor.y(:)' * b.R0_25C_ohm];
f_soc_t = [l.f_soc.x(:)'; l.f_soc.y(:)'];
f_temp_t = [l.f_temp.x(:)'; l.f_temp.y(:)'];
f_speed_t = [l.f_speed_kmh.x(:)'; l.f_speed_kmh.y(:)'];
ocv_t = [b.cell_ocv.soc(:)'; b.cell_ocv.ocv_V(:)' * b.cells_series];
fric_lag_s = fr.lag_s;
rw = read_yaml_flat(fullfile(root, 'config', 'reward.yaml'));   % B3 reward weights (D7, locked)
rw_p = [rw.energy_weight, rw.stress_weight, rw.stress_c0, rw.chatter_weight, rw.overtemp_weight, ...
        rw.overtemp_limit_C, rw.deficit_weight, rw.g_cold_ref_C, rw.g_cold_span, rw.g_hot_ref_C, ...
        rw.g_hot_span];

local_const(mdl, 'veh_p_c', veh_p, [20 40 110 70]);
local_const(mdl, 'mot_p_c', mot_p, [20 90 110 120]);
local_const(mdl, 'batt_p_c', batt_p, [20 140 110 170]);
local_const(mdl, 'lim_p_c', lim_p, [20 190 110 220]);
local_const(mdl, 'R0_t_c', R0_t, [20 240 110 270]);
local_const(mdl, 'f_soc_t_c', f_soc_t, [20 290 110 320]);
local_const(mdl, 'f_temp_t_c', f_temp_t, [20 340 110 370]);
local_const(mdl, 'f_speed_t_c', f_speed_t, [20 390 110 420]);
local_const(mdl, 'ocv_t_c', ocv_t, [20 440 110 470]);
local_const(mdl, 'fric_lag_s_c', fric_lag_s, [20 490 110 520]);
local_const(mdl, 'rw_p_c', rw_p, [20 640 110 670]);

% SOC0/Tb0/V10 are NOT wired here -- the Integrator blocks below reference them directly by name
% via their InitialCondition parameter (a workspace-expression string), so a Constant block for
% them would be unused and Simulink can't size an output with no consumer (this bit us once).
local_const_named(mdl, 'T_amb0_c', 'T_amb0', [150 40 240 70]);
local_const_named(mdl, 'payload_c', 'payload_kg', [150 240 240 270]);
local_const_named(mdl, 'grade_bp_c', 'grade_bp', [150 290 240 320]);
local_const_named(mdl, 'grade_y_c', 'grade_y', [150 340 240 370]);
local_const_named(mdl, 'policy_id_c', 'policy_id', [150 390 240 420]);
local_const_named(mdl, 'refresh_eps_c', 'refresh_eps', [150 440 240 470]);
% Q-net weights as 9 flat numeric constants, not one struct -- Simulink Constant blocks reject a
% bare MATLAB struct without a declared Bus object, and flat arrays match this file's pattern for
% every other per-episode input anyway. policy_1hz rebuilds the W struct locally before calling
% policy_block.m (unchanged, still takes a W struct -- keeps that function's own tests/signature
% stable). run_episode.m assigns these 9 base-workspace variables (with a zeros/identity
% placeholder when qnet_weights.mat doesn't exist yet).
local_const_named(mdl, 'qnet_W1_c', 'qnet_W1', [150 490 240 510]);
local_const_named(mdl, 'qnet_b1_c', 'qnet_b1', [150 515 240 535]);
local_const_named(mdl, 'qnet_W2_c', 'qnet_W2', [150 540 240 560]);
local_const_named(mdl, 'qnet_b2_c', 'qnet_b2', [150 565 240 585]);
local_const_named(mdl, 'qnet_W3_c', 'qnet_W3', [150 590 240 610]);
local_const_named(mdl, 'qnet_b3_c', 'qnet_b3', [150 615 240 635]);
local_const_named(mdl, 'qnet_mu_c', 'qnet_mu', [150 640 240 660]);
local_const_named(mdl, 'qnet_sd_c', 'qnet_sd', [150 665 240 685]);
local_const_named(mdl, 'qnet_zmask_c', 'qnet_zmask', [150 690 240 710]);

add_block('simulink/Sources/In1', [mdl '/vstar']);
set_param([mdl '/vstar'], 'Position', [20 560 50 580]);

add_block('simulink/Continuous/Integrator', [mdl '/x_int']);
set_param([mdl '/x_int'], 'Position', [700 40 730 70], 'InitialCondition', '0');
add_block('simulink/Continuous/Integrator', [mdl '/v_int']);
set_param([mdl '/v_int'], 'Position', [700 90 730 120], 'InitialCondition', '0');
add_block('simulink/Continuous/Integrator', [mdl '/SOC_int']);
set_param([mdl '/SOC_int'], 'Position', [700 140 730 170], 'InitialCondition', 'SOC0');
add_block('simulink/Continuous/Integrator', [mdl '/V1_int']);
set_param([mdl '/V1_int'], 'Position', [700 190 730 220], 'InitialCondition', 'V10');
add_block('simulink/Continuous/Integrator', [mdl '/Tb_int']);
set_param([mdl '/Tb_int'], 'Position', [700 240 730 270], 'InitialCondition', 'Tb0');

% Breaks the physics_1 <-> policy_1hz algebraic loop: policy_1hz's u_held only changes once per
% second anyway (ZOH), so delaying it by one 10 ms base-rate step before physics_1 sees it is
% free -- not a behavioural compromise, just how any real digital controller actually works.
add_block('simulink/Discrete/Memory', [mdl '/u_mem']);
set_param([mdl '/u_mem'], 'Position', [620 620 650 640], 'X0', '0');

physics_code = strjoin({
'function [v_dot, SOC_dot, V1_dot, Tb_dot, T_req, P_trac, braking, grade, grade_ahead, ...'
'    T_rg_max, T_rg_act, T_fr_act, I_batt, Vt] = physics_1( ...'
'    vstar, x, v, SOC, V1, Tb, T_amb0, grade_bp, grade_y, veh_p, mot_p, batt_p, lim_p, ...'
'    R0_t, f_soc_t, f_temp_t, f_speed_t, ocv_t, fric_lag_s, payload_kg, u_held)'
'%PHYSICS_1 Everything that evolves at the 10 ms base rate (PRD 7, eq. 1-8). One block, not a'
'%web of primitive blocks, so the physics stays reviewable MATLAB code (D2 spirit).'
'Ts = 0.01;'
''
'grade = interp1(grade_bp, grade_y, x, ''linear'', ''extrap'');'
'xs = x + linspace(0, 500, 11);'
'grade_ahead = mean(interp1(grade_bp, grade_y, xs, ''linear'', ''extrap''));'
''
'% -- driver PI (speed tracker); ponytail: Kp/Ki are a first guess, not tuned to this vehicle'
'persistent I_pi'
'if isempty(I_pi), I_pi = 0; end'
'Kp = 4000; Ki = 400;'
'e = vstar - v;'
'I_pi = I_pi + e*Ts;'
'I_pi = max(min(I_pi, veh_p(8)/Ki), -veh_p(8)/Ki);'
'F_cmd = Kp*e + Ki*I_pi;'
'if F_cmd >= 0'
'    T_req = 0;'
'    P_trac = min(F_cmd * max(v, 0.5), mot_p(2));'
'else'
'    T_req = min(-F_cmd, veh_p(8));'
'    P_trac = 0;'
'end'
'braking = double(T_req > lim_p(5));'
''
'% -- regen limit: reuse regen_limit.m (PRD eq. 6), struct rebuilt from the flat inputs above'
'Pr.veh.vehicle.wheel_radius_m = veh_p(5); Pr.veh.vehicle.gear_ratio = veh_p(6);'
'Pr.veh.vehicle.driveline_eff = veh_p(7);'
'Pr.veh.motor.peak_torque_Nm = mot_p(1); Pr.veh.motor.peak_power_W = mot_p(2);'
'Pr.lim.f_soc.x = f_soc_t(1,:); Pr.lim.f_soc.y = f_soc_t(2,:);'
'Pr.lim.f_temp.x = f_temp_t(1,:); Pr.lim.f_temp.y = f_temp_t(2,:);'
'Pr.lim.f_speed_kmh.x = f_speed_t(1,:); Pr.lim.f_speed_kmh.y = f_speed_t(2,:);'
'Pr.lim.i_chg_max_C = lim_p(1); Pr.lim.eta_regen_limit = lim_p(2);'
'Pr.lim.v_nom = lim_p(3); Pr.lim.q_nom_Ah = lim_p(4);'
'T_rg_max = regen_limit(v, SOC, Tb, Pr);'
''
'% -- safety layer (PRD eq. 7-8) then first-order actuator lags, as discrete Euler updates on'
'% persistent state (Ts matches the fixed base rate) -- avoids needing separate Transfer Fcn'
'% blocks and their own wiring.'
'T_rg_cmd = min(u_held * T_req, T_rg_max);'
'w_w = v / veh_p(5);'
'w_m = w_w * veh_p(6);'
'T_trac_cmd = 0;'
'if P_trac > 0'
'    T_trac_cmd = min(P_trac / max(w_m, 1), min(mot_p(1), mot_p(2)/max(w_m, 1)));'
'end'
'% T_rg_cmd/T_req/T_rg_max are WHEEL-side torques (PRD 7.6/7.7), but T_trac_cmd above is computed'
'% MOTOR-side (via w_m and the motor''s own torque/power envelope). Convert regen to motor-side'
'% before combining -- mixing frames here previously multiplied wheel-side regen torque by motor'
'% shaft speed for P_mech, inflating recovered energy by roughly the gear ratio (a real bug this'
'% model actually hit: 8500 Wh recovered over a 5-minute synthetic smoke test).'
'T_rg_cmd_m = T_rg_cmd / (veh_p(6) * veh_p(7));   % wheel -> motor-shaft (regen_limit.m''s own'
'                                                  % convention: wheel = motor * gear * eff)'
'T_motor_cmd = T_trac_cmd - T_rg_cmd_m;   % + traction, - regen; one shared motor lag, motor-side'
''
'persistent T_motor_act'
'if isempty(T_motor_act), T_motor_act = 0; end'
'T_motor_act = T_motor_act + (T_motor_cmd - T_motor_act) * (Ts / mot_p(7));'
'T_trac_act = max(T_motor_act, 0);                 % motor-side'
'T_rg_act_m = max(-T_motor_act, 0);                % motor-side'
'T_rg_act = T_rg_act_m * veh_p(6) * veh_p(7);      % back to wheel-side: this IS the logged value'
''
'T_fr_cmd = T_req - T_rg_act;           % closed loop on MEASURED regen torque (PRD eq. 8), wheel-side'
'persistent T_fr_act_s'
'if isempty(T_fr_act_s), T_fr_act_s = 0; end'
'T_fr_act_s = T_fr_act_s + (T_fr_cmd - T_fr_act_s) * (Ts / fric_lag_s);'
'T_fr_act = T_fr_act_s;'
''
'% -- motor electrical power (eq. 1, same loss map motoring and generating) --'
'k = mot_p(3:6);'
'P_loss = k(1)*T_motor_act^2 + k(2)*w_m + k(3)*w_m^3 + k(4);'
'P_mech = T_motor_act * w_m;'
'P_elec = P_mech + P_loss;              % >0 draws from the battery, <0 charges it'
''
'% -- battery ECM (PRD eq. 2-5): solve V*I = P_elec with V = OCV(SOC) - I*R0(Tb) - V1 --'
'OCV = interp1(ocv_t(1,:), ocv_t(2,:), SOC, ''linear'', ''extrap'');'
'R0 = interp1(R0_t(1,:), R0_t(2,:), Tb, ''linear'', ''extrap'');'
'Vdiff = OCV - V1;'
'disc = max(0, Vdiff^2 - 4*R0*P_elec);'
'if abs(R0) > 1e-9'
'    I_batt = (Vdiff - sqrt(disc)) / (2*R0);'
'else'
'    I_batt = P_elec / max(Vdiff, 1);'
'end'
'Vt = OCV - I_batt*R0 - V1;'
''
'SOC_dot = -I_batt / (3600 * batt_p(5));'
'V1_dot = -V1/(batt_p(1)*batt_p(2)) + I_batt/batt_p(2);'
'Tb_dot = (I_batt^2*R0 + V1^2/batt_p(1) - batt_p(4)*(Tb - T_amb0)) / batt_p(3);'
''
'% -- vehicle body, 1-DOF longitudinal --'
'mass = veh_p(1) + payload_kg;'
'F_trac = T_trac_act * veh_p(6) * veh_p(7) / veh_p(5);'
'F_brake = (T_rg_act + T_fr_act) / veh_p(5);'
'F_drag = 0.5 * veh_p(3) * veh_p(2) * v * abs(v);'
'F_roll = veh_p(4) * mass * veh_p(9);'
'F_grade = mass * veh_p(9) * grade;'
'v_dot = (F_trac - F_brake - F_drag - F_roll - F_grade) / mass;'
'end'
}, newline);
% A MATLAB Function block with persistent state (I_pi, T_motor_act, T_fr_act_s) cannot inherit a
% continuous sample time (it would by default, wired to the continuous Integrators) -- it needs
% an explicit discrete one, matching the fixed base rate (PRD 7.9, D4). Set in the SAME call as
% the Script (not a separate sfroot().find() afterward) -- a second lookup's handle didn't
% reliably pick up property changes made via a different handle to the same block.
local_mlfb(mdl, 'physics_1', [320 40 620 300], physics_code, '0.01');

policy_code = strjoin({
'function u_held = policy_1hz(v, T_req, braking, grade, grade_ahead, SOC, Tb, T_amb0, ...'
'    T_rg_max, I_batt, policy_id, refresh_eps, W1, b1, W2, b2, W3, b3, qnet_mu, qnet_sd, qnet_zmask, ...'
'    R0_t, ocv_t, veh_p, lim_p, rw_p)'
'%POLICY_1HZ Builds the 11-feature state (PRD 8.1) and runs the policy, once per second.'
'%'
'% ponytail: policy logic for cases 0,1,2,10,11,12,13,20 is INLINED here -- a deliberate,'
'% documented duplicate of simulink/policy_block.m''s same cases -- rather than calling'
'% policy_block.m as an external function. Simulink''s MATLAB Function block compiler cannot'
'% resolve output types/sizes across a call to that function once its inputs (braking, policy_id)'
'% are genuine runtime variables, even though the identical logic inlined directly here compiles'
'% fine (confirmed empirically: simulink/diag_minimal2.m passes, diag_minimal3.m -- the same code'
'% as an external call -- fails with the same error this model hit). KEEP BOTH IN SYNC if either'
'% changes. B3 (case 3) gets its tables/weights as inputs (rw_p from config/reward.yaml at build'
'% time) instead of policy_block.m''s file reads, so it compiles for Rapid too.'
'persistent was_braking evt_u11 u_prev SOC_prev'
'if isempty(was_braking), was_braking = false; end'
'if isempty(u_prev), u_prev = 0; end'
'brk = braking > 0.5;'
'new_event = brk && ~was_braking;'
'was_braking = brk;'
''
'regen_avail = min(2, max(0, T_rg_max / max(T_req, 50)));'
'% I_prev = true mean current over the previous second, from the SOC change (SOC_dot ='
'% -I/(3600 q_nom) exactly), matching the logged I_mean that Python trains on. 0 on the first'
'% call, as in make_state. I_batt (instantaneous) is no longer used.'
'if isempty(SOC_prev), SOC_prev = SOC; end   % first call -> I_prev = 0'
'I_prev = (SOC_prev - SOC) * 3600 * lim_p(4);'
'SOC_prev = SOC;'
's_raw = [v, T_req/5000, double(brk), grade, grade_ahead, SOC, Tb, T_amb0, regen_avail, ...'
'    u_prev, I_prev/(1.5*lim_p(4))];'
''
'if ~brk'
'    u_held = 0;'
'else'
'    switch policy_id'
'        case 0, u_held = 0;                 % B0 friction only'
'        case 1, u_held = 1;                 % B1 greedy max-regen'
'        case 2  % B2 rule-based, rate-limited +-0.2/s (PRD 13)'
'            u_soc = 1 - 4*max(0, SOC - 0.85);'
'            u_temp = 1 - 0.04*max(0, Tb - 35);'
'            target = max(0, min([1, u_soc, u_temp]));'
'            u_held = min(u_prev + 0.2, max(u_prev - 0.2, target));'
'            u_held = min(1, max(0, u_held));'
'        case 10  % uniform random per step (Round 0 behaviour policy)'
'            u_held = randi([0 10]) / 10;'
'        case 11  % random constant per braking event (Round 0 behaviour policy)'
'            if new_event || isempty(evt_u11)'
'                evt_u11 = randi([0 10]) / 10;'
'            end'
'            u_held = evt_u11;'
'        case 3  % B3 myopic one-step optimiser (PRD 13): all 11 actions under a static (OCV, R0)'
'                % battery model, maximise THIS step''s reward. Deficit predicted 0: in a static'
'                % model the friction loop (eq. 8) fills the gap; only actuator lag makes it >0.'
'            OCV = interp1(ocv_t(1,:), ocv_t(2,:), SOC, ''linear'', ''extrap'');'
'            R0 = interp1(R0_t(1,:), R0_t(2,:), Tb, ''linear'', ''extrap'');'
'            g = 1 + max(0, (rw_p(8) - Tb)/rw_p(9)) + max(0, (Tb - rw_p(10))/rw_p(11));'
'            w_w = v / veh_p(5);'
'            best_r = -inf; u_held = 0;'
'            for ai = 0:10'
'                uc = ai / 10;'
'                P_in = min(uc * T_req, T_rg_max) * w_w * lim_p(2);   % eta_rg, eq. 6'
'                I = 0;'
'                if P_in > 0, I = (OCV - sqrt(OCV^2 + 4*R0*P_in)) / (2*R0); end'
'                c = max(0, -I) / lim_p(4);'
'                r = rw_p(1)*P_in/3600 - rw_p(2)*g*max(0, c - rw_p(3))^2 - rw_p(4)*abs(uc - u_prev) ...'
'                    - rw_p(5)*max(0, Tb - rw_p(6))^2;'
'                if r > best_r, best_r = r; u_held = uc; end'
'            end'
'        case 12, u_held = 1;                 % greedy (Round 0 behaviour policy) -- same as B1'
'        case 13  % eps-greedy(0.3) around greedy, fresh draw every step'
'            if rand() < 0.3'
'                u_held = randi([0 10]) / 10;'
'            else'
'                u_held = 1;'
'            end'
'        case 20  % learned Q-policy (PRD D11); eps-random on braking steps during refresh rounds'
'            s = s_raw(:);'
'            zd = qnet_zmask(:);'
'            s_norm = (s - qnet_mu(:)) ./ qnet_sd(:);'
'            s = zd .* s_norm + (1 - zd) .* s;'
'            if refresh_eps > 0 && rand() < refresh_eps'
'                a = randi(11);'
'            else'
'                q = W3 * max(W2 * max(W1 * s + b1, 0) + b2, 0) + b3;'
'                [~, a] = max(q);'
'            end'
'            u_held = 0.1 * (a - 1);'
'        otherwise'
'            u_held = -1;'
'            error(''RegenDyna:notImplemented'', ''policy_id %d not supported here'', policy_id);'
'    end'
'end'
'u_prev = u_held * double(brk);   % PRD 8.1 feature 10: 0 if THIS step was not braking'
'end'
}, newline);
local_mlfb(mdl, 'policy_1hz', [320 350 560 520], policy_code, '1');

add_block('simulink/Signal Routing/Mux', [mdl '/log_mux']);
set_param([mdl '/log_mux'], 'Position', [800 400 830 700], 'Inputs', '16');
add_block('simulink/Sinks/Out1', [mdl '/Out1']);
set_param([mdl '/Out1'], 'Position', [870 540 900 560]);

wires = {
    'vstar/1', 'physics_1/1'; 'x_int/1', 'physics_1/2'; 'v_int/1', 'physics_1/3'
    'SOC_int/1', 'physics_1/4'; 'V1_int/1', 'physics_1/5'; 'Tb_int/1', 'physics_1/6'
    'T_amb0_c/1', 'physics_1/7'; 'grade_bp_c/1', 'physics_1/8'; 'grade_y_c/1', 'physics_1/9'
    'veh_p_c/1', 'physics_1/10'; 'mot_p_c/1', 'physics_1/11'; 'batt_p_c/1', 'physics_1/12'
    'lim_p_c/1', 'physics_1/13'; 'R0_t_c/1', 'physics_1/14'; 'f_soc_t_c/1', 'physics_1/15'
    'f_temp_t_c/1', 'physics_1/16'; 'f_speed_t_c/1', 'physics_1/17'; 'ocv_t_c/1', 'physics_1/18'
    'fric_lag_s_c/1', 'physics_1/19'; 'payload_c/1', 'physics_1/20'
    'policy_1hz/1', 'u_mem/1'; 'u_mem/1', 'physics_1/21'
    'physics_1/1', 'v_int/1'; 'physics_1/2', 'SOC_int/1'; 'physics_1/3', 'V1_int/1'
    'physics_1/4', 'Tb_int/1'; 'v_int/1', 'x_int/1'
    'v_int/1', 'policy_1hz/1'; 'physics_1/5', 'policy_1hz/2'; 'physics_1/7', 'policy_1hz/3'
    'physics_1/8', 'policy_1hz/4'; 'physics_1/9', 'policy_1hz/5'; 'SOC_int/1', 'policy_1hz/6'
    'Tb_int/1', 'policy_1hz/7'; 'T_amb0_c/1', 'policy_1hz/8'; 'physics_1/10', 'policy_1hz/9'
    'physics_1/13', 'policy_1hz/10'; 'policy_id_c/1', 'policy_1hz/11'
    'refresh_eps_c/1', 'policy_1hz/12'
    'qnet_W1_c/1', 'policy_1hz/13'; 'qnet_b1_c/1', 'policy_1hz/14'; 'qnet_W2_c/1', 'policy_1hz/15'
    'qnet_b2_c/1', 'policy_1hz/16'; 'qnet_W3_c/1', 'policy_1hz/17'; 'qnet_b3_c/1', 'policy_1hz/18'
    'qnet_mu_c/1', 'policy_1hz/19'; 'qnet_sd_c/1', 'policy_1hz/20'; 'qnet_zmask_c/1', 'policy_1hz/21'
    'R0_t_c/1', 'policy_1hz/22'; 'ocv_t_c/1', 'policy_1hz/23'; 'veh_p_c/1', 'policy_1hz/24'
    'lim_p_c/1', 'policy_1hz/25'; 'rw_p_c/1', 'policy_1hz/26'
    'v_int/1', 'log_mux/1'; 'x_int/1', 'log_mux/2'; 'physics_1/8', 'log_mux/3'
    'physics_1/9', 'log_mux/4'; 'physics_1/5', 'log_mux/5'; 'physics_1/6', 'log_mux/6'
    'physics_1/7', 'log_mux/7'; 'SOC_int/1', 'log_mux/8'; 'Tb_int/1', 'log_mux/9'
    'physics_1/10', 'log_mux/10'; 'policy_1hz/1', 'log_mux/11'; 'physics_1/11', 'log_mux/12'
    'physics_1/12', 'log_mux/13'; 'physics_1/13', 'log_mux/14'; 'physics_1/14', 'log_mux/15'
    'V1_int/1', 'log_mux/16'
    'log_mux/1', 'Out1/1'
};
for i = 1:size(wires, 1)
    add_line(mdl, wires{i, 1}, wires{i, 2}, 'autorouting', 'on');
end

out = fullfile(root, 'simulink', 'ev_regen.slx');
save_system(mdl, out);
fprintf('wrote %s\n', out);
fprintf(['Out1 column order: v, x, grade, grade_ahead, T_req, P_trac, braking, SOC, T_b, ' ...
    'T_rg_max, u_cmd, T_rg_act, T_fr_act, I_batt, Vt, V1\n']);
end

function local_const(mdl, name, value, pos)
add_block('simulink/Sources/Constant', [mdl '/' name]);
set_param([mdl '/' name], 'Value', mat2str(value), 'Position', pos, ...
    'ShowName', 'on', 'VectorParams1D', 'off');
end

function local_const_named(mdl, name, varName, pos)
add_block('simulink/Sources/Constant', [mdl '/' name]);
set_param([mdl '/' name], 'Value', varName, 'Position', pos, ...
    'ShowName', 'on', 'VectorParams1D', 'off');
end

function local_mlfb(mdl, name, pos, code, sampleTime)
% ponytail: sample time is set via set_param(blockPath, 'SystemSampleTime', ...) on the SubSystem
% wrapping the chart, NOT via the Stateflow.EMChart object's own .SampleTime property -- that
% property accepts the assignment silently but never actually applies it (confirmed empirically:
% simulink/diag_probe_emchart.m through _emchart4.m). SystemSampleTime is the one that persists
% across save/reload and is what the compiler actually reads.
add_block('simulink/User-Defined Functions/MATLAB Function', [mdl '/' name]);
set_param([mdl '/' name], 'Position', pos);
rt = sfroot;
blk = rt.find('-isa', 'Stateflow.EMChart', 'Path', [mdl '/' name]);
blk.Script = code;
if nargin >= 5 && ~isempty(sampleTime)
    set_param([mdl '/' name], 'SystemSampleTime', sampleTime);
end
end
