function run_batch(roundId, nEpisodes, policyMix, seed0, qnetMat)
%RUN_BATCH Run many episodes into data/raw/<round>/ (PRD 9.2-9.3). Owner: R1.
%   roundId: 0, 1 or 2.
%   nEpisodes: total episode count for this round (informational; the actual count is
%              sum(struct2array(policyMix)) -- passed separately so a mismatch is caught early).
%   policyMix: struct mapping policy_id (as a field name 'p10', 'p11', ...) to an episode count.
%              Round 0 (PRD 9.2): struct('p10', 40, 'p11', 30, 'p12', 20, 'p13', 30).
%              Rounds 1-2 (PRD 9.3): struct('p20', 30) plus qnetMat (below).
%   seed0: first seed; episode k uses seed0 + k - 1, so re-running a round is deterministic (V7).
%   qnetMat: (Rounds 1-2) path to qnet_weights.mat; policy_id 20 then runs it with refresh_eps
%            from config/train.yaml on braking steps (PRD 9.3).
%
% ponytail: sequential (no parsim) -- add Parallel Computing Toolbox parsim once single-episode
% runs are verified; premature to parallelise something that hasn't run once yet.
root = fileparts(fileparts(mfilename('fullpath')));
outDir = fullfile(root, 'data', 'raw', num2str(roundId));
if ~isfolder(outDir), mkdir(outDir); end

fields = fieldnames(policyMix);
total = 0;
for i = 1:numel(fields), total = total + policyMix.(fields{i}); end
assert(total == nEpisodes, 'RegenDyna:runBatch', ...
    'policyMix sums to %d episodes, nEpisodes says %d', total, nEpisodes);

extra = struct();
if nargin >= 5 && ~isempty(qnetMat)
    tc = read_yaml_flat(fullfile(root, 'config', 'train.yaml'));
    extra = struct('qnet_W', load(qnetMat), 'refresh_eps', tc.refresh_eps);
end

seed = seed0;
for i = 1:numel(fields)
    policy_id = str2double(fields{i}(2:end));
    n = policyMix.(fields{i});
    for k = 1:n
        S = scenario_sampler(seed, 'train');
        S.round = roundId;
        S.seed = seed;
        opts = struct('seed', seed, 'sim_mode', 'rapid');
        for f = fieldnames(extra)', opts.(f{1}) = extra.(f{1}); end
        [pq, js] = run_episode(S, policy_id, outDir, opts);
        fprintf('round %d: %d/%d (policy %d) -> %s\n', roundId, i, numel(fields), policy_id, pq);
        seed = seed + 1;
    end
end
fprintf('round %d done: %d episodes in %s\n', roundId, total, outDir);
end
