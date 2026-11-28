function [parquetPath, jsonPath] = run_episode(S, policy_id, outDir, opts)
%RUN_EPISODE Run one complete Simulink episode and write <id>.parquet + <id>.json (PRD 7.10). Owner: R1.
%   S: scenario struct from scenario_sampler.m (cycle, theta, soc0, T_amb, T_b0, payload_kg, ...).
%   policy_id: see simulink/policy_block.m.
%   outDir: e.g. data/raw/0 (created if missing).
%   opts (optional struct): episode_id, seed (default S.seed), refresh_eps (default 0), qnet_W
%       (default an empty placeholder, only actually needed for policy_id 20), sim_mode
%       ('rapid'|'normal', default 'rapid'; B3 is compiled into policy_1hz now).
%
% ponytail: written against the PRD and build_model.m's Out1 layout, but never run (no working
% MATLAB here). The riskiest untested part is the Simulink.SimulationInput / sim() output plumbing
% below -- if the first run errors there, that's the place to look.
%
% 1 Hz aggregation (energies via trapz -> Wh, means, a true peak |I|, u_eff as a ratio of torque
% integrals) happens HERE, in plain MATLAB, from the raw 10 ms log -- not inside the Simulink model
% (see build_model.m's header for why).
if nargin < 4, opts = struct(); end
root = fileparts(fileparts(mfilename('fullpath')));
if ~exist(fullfile(root, 'simulink', 'ev_regen.slx'), 'file')
    error('RegenDyna:runEpisode', 'ev_regen.slx not found -- run build_model() first');
end
if ~isfolder(outDir), mkdir(outDir); end

seed = local_getfield(opts, 'seed', local_getfield(S, 'seed', 0));
round_ = local_getfield(S, 'round', 0);
episode_id = local_getfield(opts, 'episode_id', sprintf('r%d_p%d_s%04d', round_, policy_id, seed));
refresh_eps = local_getfield(opts, 'refresh_eps', 0);
qnet_W = local_getfield(opts, 'qnet_W', local_placeholder_qnet());
sim_mode_arg = local_getfield(opts, 'sim_mode', 'rapid');
sim_mode = 'normal';
if strcmp(sim_mode_arg, 'rapid'), sim_mode = 'rapid-accelerator'; end

P = init_params(root);
rng(seed);   % single seeded RNG stream for this whole episode (PRD 15.5)

[t_s, v_ms] = local_load_cycle(root, S.cycle);
stop_time = t_s(end);
x_grid = 0:10:20000;
grade_y = S.theta(x_grid);

assignin('base', 'T_amb0', S.T_amb);
assignin('base', 'SOC0', S.soc0);
assignin('base', 'Tb0', S.T_b0);
assignin('base', 'V10', 0);
assignin('base', 'payload_kg', S.payload_kg);
assignin('base', 'grade_bp', x_grid);
assignin('base', 'grade_y', grade_y);
assignin('base', 'policy_id', policy_id);
assignin('base', 'refresh_eps', refresh_eps);
assignin('base', 'qnet_W1', qnet_W.W1); assignin('base', 'qnet_b1', qnet_W.b1);
assignin('base', 'qnet_W2', qnet_W.W2); assignin('base', 'qnet_b2', qnet_W.b2);
assignin('base', 'qnet_W3', qnet_W.W3); assignin('base', 'qnet_b3', qnet_W.b3);
assignin('base', 'qnet_mu', qnet_W.mu); assignin('base', 'qnet_sd', qnet_W.sd);
assignin('base', 'qnet_zmask', double(qnet_W.zmask));
assignin('base', 'episode_stop_time', stop_time);

load_system('ev_regen');
simIn = Simulink.SimulationInput('ev_regen');
simIn = simIn.setExternalInput([t_s, v_ms]);
simIn = simIn.setModelParameter('SimulationMode', sim_mode, 'SaveOutput', 'on', ...
    'OutputSaveName', 'yout', 'SaveFormat', 'Array', 'SaveTime', 'on', 'TimeSaveName', 'tout');
simOut = sim(simIn);

tt = simOut.tout;
Y = simOut.yout;   % N x 16, column order documented in build_model.m / printed by it
raw = struct('v', Y(:,1), 'x', Y(:,2), 'grade', Y(:,3), 'grade_ahead', Y(:,4), 'T_req', Y(:,5), ...
    'P_trac', Y(:,6), 'braking', Y(:,7) > 0.5, 'SOC', Y(:,8), 'T_b', Y(:,9), 'T_rg_max', Y(:,10), ...
    'u_cmd', Y(:,11), 'T_rg_act', Y(:,12), 'T_fr_act', Y(:,13), 'I_batt', Y(:,14), 'Vt', Y(:,15), ...
    'V1', Y(:,16));

Tt = local_aggregate_1hz(tt, raw, P.veh.vehicle.wheel_radius_m, P.lim.braking_threshold_Nm);
Tt.T_amb = repmat(S.T_amb, height(Tt), 1);
Tt = Tt(:, {'t', 'v', 'v_next', 'grade', 'grade_ahead', 'T_amb', 'T_req', 'T_req_obs', 'P_trac', 'braking', ...
    'SOC', 'T_b', 'V1', 'T_rg_max', 'u_cmd', 'u_eff', 'E_rec', 'E_out', 'E_brake', 'I_mean', ...
    'I_peak', 'c_chg', 'deficit'});

parquetPath = fullfile(outDir, [episode_id '.parquet']);
jsonPath = fullfile(outDir, [episode_id '.json']);
parquetwrite(parquetPath, Tt);

scenario_meta = rmfield(S, intersect(fieldnames(S), {'theta'}));   % function handles don't jsonencode
meta = struct('schema_version', 2, 'episode_id', episode_id, 'round', round_, ...
    'scenario', scenario_meta, 'policy_id', policy_id, 'seed', seed, ...
    'model_git_hash', local_git_hash(root), 'limits_json_hash', P.limits_json_hash);
fid = fopen(jsonPath, 'w');
fprintf(fid, '%s', jsonencode(meta));
fclose(fid);
end

function [t_s, v_ms] = local_load_cycle(root, cycleName)
%LOCAL_LOAD_CYCLE Every drive cycle is a plain workspace .mat (t_s, v_ms column vectors), for both
% the add-on cycles (WLTP/UDDS/HWFET/NEDC/JC08/US06) and the custom ones (MIDC, ghat_descent) --
% see cycles/README.md. This project is not using the Powertrain Blockset Drive Cycle Data add-on
% (licence not confirmed), so none of these can be assumed bundled; R1 needs to source/save each
% one once.
fname = fullfile(root, 'cycles', [lower(cycleName) '.mat']);
if ~isfile(fname)
    error('RegenDyna:runEpisode', ['drive cycle data for "%s" not found at %s -- save it as a ' ...
        '.mat with column vectors t_s, v_ms (see cycles/README.md)'], cycleName, fname);
end
d = load(fname, 't_s', 'v_ms');
t_s = d.t_s(:); v_ms = d.v_ms(:);
end

function T = local_aggregate_1hz(tt, raw, wheel_radius_m, brk_thr_Nm)
%LOCAL_AGGREGATE_1HZ Resample the 10 ms raw log to 1 row/second per PRD 7.10. Energies are
% integrated (trapz) over each interval, not sampled, so they're exact (PRD 7.9).
dt = tt(2) - tt(1);
n_per_s = round(1 / dt);
n_rows = floor(numel(tt) / n_per_s) - 1;   % row i needs sample i+1's v_next, so drop the partial tail
cols = struct('t', zeros(n_rows,1), 'v', zeros(n_rows,1), 'v_next', zeros(n_rows,1), ...
    'grade', zeros(n_rows,1), 'grade_ahead', zeros(n_rows,1), 'T_req', zeros(n_rows,1), ...
    'T_req_obs', zeros(n_rows,1), ...
    'P_trac', zeros(n_rows,1), 'braking', false(n_rows,1), 'SOC', zeros(n_rows,1), ...
    'T_b', zeros(n_rows,1), 'V1', zeros(n_rows,1), 'T_rg_max', zeros(n_rows,1), ...
    'u_cmd', zeros(n_rows,1), 'u_eff', zeros(n_rows,1), 'E_rec', zeros(n_rows,1), ...
    'E_out', zeros(n_rows,1), 'E_brake', zeros(n_rows,1), 'I_mean', zeros(n_rows,1), ...
    'I_peak', zeros(n_rows,1), 'c_chg', zeros(n_rows,1), 'deficit', zeros(n_rows,1));

for i = 0:n_rows-1
    idx = (i*n_per_s + 1):((i+1)*n_per_s);
    idx_next_start = (i+1)*n_per_s + 1;
    v_w = raw.v(idx) / wheel_radius_m;
    P_batt_out = max(raw.Vt(idx) .* raw.I_batt(idx), 0);
    P_batt_in = max(-raw.Vt(idx) .* raw.I_batt(idx), 0);
    P_brake = max((raw.T_rg_act(idx) + raw.T_fr_act(idx)) .* v_w, 0);
    c_inst = max(0, -raw.I_batt(idx)) / 113;
    % Deficit only counts on samples that are braking (T_req > threshold): delta = shortfall/T_req
    % is undefined as T_req -> 0, and onset/release samples with a few N*m of request gave 50-220%
    % artefacts (STATUS 2026-10-05, CLAUDE.md open question 5).
    T_req_i = raw.T_req(idx);
    deficit_inst = (T_req_i > brk_thr_Nm) .* max(0, T_req_i - raw.T_rg_act(idx) - raw.T_fr_act(idx)) ./ max(T_req_i, 1);

    r = i + 1;
    cols.t(r) = tt(idx(1));
    cols.v(r) = raw.v(idx(1));
    cols.v_next(r) = raw.v(idx_next_start);
    cols.grade(r) = raw.grade(idx(1));
    cols.grade_ahead(r) = raw.grade_ahead(idx(1));
    cols.T_req(r) = mean(raw.T_req(idx));
    cols.T_req_obs(r) = raw.T_req(idx(1));   % what policy_1hz sees at t (schema v2)
    cols.P_trac(r) = mean(raw.P_trac(idx));
    cols.braking(r) = raw.braking(idx(1));
    cols.SOC(r) = raw.SOC(idx(1));
    cols.T_b(r) = raw.T_b(idx(1));
    cols.V1(r) = raw.V1(idx(1));
    cols.T_rg_max(r) = raw.T_rg_max(idx(1));
    cols.u_cmd(r) = raw.u_cmd(idx(1));
    cols.u_eff(r) = sum(raw.T_rg_act(idx)) / max(sum(raw.T_req(idx)), 1e-9);
    cols.E_rec(r) = trapz(tt(idx), P_batt_in) / 3600;
    cols.E_out(r) = trapz(tt(idx), P_batt_out) / 3600;
    cols.E_brake(r) = trapz(tt(idx), P_brake) / 3600;
    cols.I_mean(r) = mean(raw.I_batt(idx));
    cols.I_peak(r) = max(abs(raw.I_batt(idx)));
    cols.c_chg(r) = mean(c_inst);
    cols.deficit(r) = mean(deficit_inst);
end
T = struct2table(cols);
end

function h = local_git_hash(root)
try
    [status, out] = system(sprintf('git -C "%s" rev-parse HEAD', root));
    if status == 0, h = strtrim(out); else, h = 'unknown'; end
catch
    h = 'unknown';
end
end

function W = local_placeholder_qnet()
%LOCAL_PLACEHOLDER_QNET Correctly-shaped (11-256-256-11, PRD 11.1) all-zero Q-net, so the model
% still runs before qnet_weights.mat exists. Only ever reached if policy_id == 20; every other
% policy_id ignores its qnet_* inputs entirely.
W = struct('W1', zeros(256, 11), 'b1', zeros(256, 1), 'W2', zeros(256, 256), ...
    'b2', zeros(256, 1), 'W3', zeros(11, 256), 'b3', zeros(11, 1), ...
    'mu', zeros(11, 1), 'sd', ones(11, 1), 'zmask', false(11, 1));
end

function v = local_getfield(s, f, default)
if isstruct(s) && isfield(s, f) && ~isempty(s.(f))
    v = s.(f);
else
    v = default;
end
end
