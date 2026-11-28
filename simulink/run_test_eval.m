function run_test_eval(qnetMat, outName, testIds, policies)
%RUN_TEST_EVAL Run baselines and/or a frozen policy on the PRD 9.4 held-out test set (T1..T5).
%   qnetMat: path to frozen qnet_weights.mat ('' for baselines only).
%   outName: subdir under data/eval/ (e.g. 'test_baselines' or 'test_final_s0').
%   testIds: vector of test scenario indices 1..5 (default 1:5 -> T1..T5).
%   policies: policy_ids (default [0 1 2 3] if qnetMat empty, else 20).
% Writes test_p<policy>_T<id>.parquet + .json and eval.json provenance.
if nargin < 1, qnetMat = ''; end
if nargin < 2 || isempty(outName)
    if isempty(qnetMat), outName = 'test_baselines'; else, outName = 'test_agent'; end
end
if nargin < 3 || isempty(testIds), testIds = 1:5; end
if nargin < 4 || isempty(policies)
    if isempty(qnetMat), policies = [0 1 2 3]; else, policies = 20; end
end
root = fileparts(fileparts(mfilename('fullpath')));
outDir = fullfile(root, 'data', 'eval', outName);
hasW = ~isempty(qnetMat);
if hasW
    W = load(qnetMat);
end
tStart = tic;
for tid = testIds
    S = scenario_sampler(tid, 'test');
    S.round = -2;
    for p = policies
        opts = struct('seed', tid, 'sim_mode', 'rapid', 'refresh_eps', 0, ...
            'episode_id', sprintf('test_p%d_T%d', p, tid));
        if hasW
            opts.qnet_W = W;
        end
        pq = run_episode(S, p, outDir, opts);
        fprintf('test %s: T%d (%s) policy %d -> %s (%.1fs elapsed)\n', ...
            outName, tid, S.cycle, p, pq, toc(tStart));
    end
end
write_eval_json(outDir, 'test', testIds, policies, qnetMat, root);
fprintf('test %s complete in %.1fs\n', outName, toc(tStart));
end
