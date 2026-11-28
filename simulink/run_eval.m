function run_eval(qnetMat, outName, seeds, policies)
%RUN_EVAL Run baselines and/or a learned policy on identical dev scenarios into data/eval/<outName>/.
%   qnetMat: path to qnet_weights.mat ('' allowed when policies has no policy 20).
%   seeds: scenario seeds for scenario_sampler(seed, 'train'). Dev set = 5001:5020, which never
%          appear in Round 0-2 data (those use seeds 1..180). NOT the PRD 9.4 test set T1-T5.
%   policies: policy_ids, default [0 1 2 3 20] if qnetMat given, else [0 1 2 3].
% Every policy sees identical scenarios, so differences are the policy's alone (eps = 0).
if nargin < 1, qnetMat = ''; end
if nargin < 3 || isempty(seeds), seeds = 5001:5020; end
if nargin < 4 || isempty(policies)
    if isempty(qnetMat), policies = [0 1 2 3]; else, policies = [0 1 2 3 20]; end
end
root = fileparts(fileparts(mfilename('fullpath')));
outDir = fullfile(root, 'data', 'eval', outName);
hasW = ~isempty(qnetMat);
if hasW
    W = load(qnetMat);
end
for seed = seeds
    S = scenario_sampler(seed, 'train');
    S.split = 'dev';
    S.round = -1;
    for p = policies
        opts = struct('seed', seed, 'sim_mode', 'rapid', 'refresh_eps', 0, ...
            'episode_id', sprintf('dev_p%d_s%04d', p, seed));
        if hasW
            opts.qnet_W = W;
        end
        pq = run_episode(S, p, outDir, opts);
        fprintf('eval %s: seed %d policy %d -> %s\n', outName, seed, p, pq);
    end
end
write_eval_json(outDir, 'dev', seeds, policies, qnetMat, root);
end
