function run_batch(roundId, nEpisodes, policyMix, seed0)
%RUN_BATCH Run many episodes into data/raw/<round>/ (PRD 9.2-9.3). Owner: R1.
%   roundId: 0, 1 or 2.
%   nEpisodes: total episode count for this round (informational; the actual count is
%              sum(struct2array(policyMix)) -- passed separately so a mismatch is caught early).
%   policyMix: struct mapping policy_id (as a field name 'p10', 'p11', ...) to an episode count.
%              Round 0 (PRD 9.2): struct('p10', 40, 'p11', 30, 'p12', 20, 'p13', 30).
%              Rounds 1-2 (PRD 9.3): struct('p20', 30) with opts.refresh_eps = 0.1 and opts.qnet_W
%              set by the caller (this function does not know how to load qnet_weights.mat).
%   seed0: first seed; episode k uses seed0 + k - 1, so re-running a round is deterministic (V7).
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

seed = seed0;
for i = 1:numel(fields)
    policy_id = str2double(fields{i}(2:end));
    n = policyMix.(fields{i});
    for k = 1:n
        S = scenario_sampler(seed, 'train');
        S.round = roundId;
        S.seed = seed;
        % ponytail: Normal mode until full Xcode.app is installed -- Rapid Accelerator on macOS
        % needs xcodebuild, which Command Line Tools alone doesn't provide. Switch to 'rapid' then.
        opts = struct('seed', seed, 'sim_mode', 'normal');
        [pq, js] = run_episode(S, policy_id, outDir, opts);
        fprintf('round %d: %d/%d (policy %d) -> %s\n', roundId, i, numel(fields), policy_id, pq);
        seed = seed + 1;
    end
end
fprintf('round %d done: %d episodes in %s\n', roundId, total, outDir);
end
