function smoke_run_episode()
%SMOKE_RUN_EPISODE One-off: run one real episode end-to-end (scenario_sampler -> run_episode)
% using the synthetic cycle, and report on the result. Scratch/dev tool.
root = fileparts(fileparts(mfilename('fullpath')));
S = scenario_sampler(1, 'train');
S.cycle = 'smoketest';
S.round = -1;
outDir = fullfile(root, 'data', 'raw', 'smoketest');
if ~isfolder(outDir), mkdir(outDir); end
try
    [pq, js] = run_episode(S, 1, outDir, struct('seed', 42, 'episode_id', 'smoke1', 'sim_mode', 'normal'));
    fprintf('EPISODE OK: %s\n%s\n', pq, js);
    T = parquetread(pq);
    fprintf('rows=%d cols=%d\n', height(T), width(T));
    fprintf('SOC: %.4f -> %.4f\n', T.SOC(1), T.SOC(end));
    fprintf('T_b: %.2f -> %.2f\n', T.T_b(1), T.T_b(end));
    fprintf('v: min=%.2f max=%.2f\n', min(T.v), max(T.v));
    fprintf('E_rec total: %.4f Wh, E_out total: %.4f Wh\n', sum(T.E_rec), sum(T.E_out));
    fprintf('any NaN: %d\n', any(any(ismissing(T))));
    disp(T(1:min(5,height(T)), {'t','v','T_req','braking','SOC','T_b','T_rg_max','u_cmd','E_rec'}));
catch e
    disp(getReport(e, 'extended', 'hyperlinks', 'off'));
end
end
