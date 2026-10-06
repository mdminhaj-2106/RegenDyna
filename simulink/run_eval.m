function run_eval(qnetMat, outName, seeds, policies)
%RUN_EVAL Run baselines + the learned policy on the same scenarios into data/eval/<outName>/.
%   qnetMat: path to qnet_weights.mat (python -m regen.export.export_weights runs/<id>).
%   seeds: scenario seeds for scenario_sampler(seed, 'train'). Dev set = 5001:5020, which never
%          appear in Round 0-2 data (those use seeds 1..180). NOT the PRD 9.4 test set T1-T5.
%   policies: policy_ids, default [0 1 2 20]. B3 (3) is not in the compiled model yet.
% Every policy sees identical scenarios, so differences are the policy's alone (eps = 0).
if nargin < 3 || isempty(seeds), seeds = 5001:5020; end
if nargin < 4 || isempty(policies), policies = [0 1 2 20]; end
root = fileparts(fileparts(mfilename('fullpath')));
outDir = fullfile(root, 'data', 'eval', outName);
W = load(qnetMat);
for seed = seeds
    S = scenario_sampler(seed, 'train');
    S.split = 'dev';
    S.round = -1;
    for p = policies
        opts = struct('seed', seed, 'sim_mode', 'rapid', 'qnet_W', W, 'refresh_eps', 0, ...
            'episode_id', sprintf('dev_p%d_s%04d', p, seed));
        pq = run_episode(S, p, outDir, opts);
        fprintf('eval %s: seed %d policy %d -> %s\n', outName, seed, p, pq);
    end
end
end
