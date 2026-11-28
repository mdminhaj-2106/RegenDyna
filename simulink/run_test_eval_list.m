function run_test_eval_list(items, testIds, policies, prefix)
%RUN_TEST_EVAL_LIST Batch-evaluate a list of trained runs (qnet_weights.mat) on held-out T1..T5.
%   Only call AFTER m3-policy-frozen is tagged!
%   items: cell array of run dirs (containing qnet_weights.mat) or .mat paths, OR a glob like 'runs/e2_*'.
%   testIds: vector of test indices 1..5 (default 1:5).
%   policies: policy_ids (default 20).
%   prefix: output dir prefix under data/eval/ (default 'test_').
% Resume-safe: skips any item whose data/eval/<prefix><name>/eval.json already exists.
if nargin < 2 || isempty(testIds), testIds = 1:5; end
if nargin < 3 || isempty(policies), policies = 20; end
if nargin < 4 || isempty(prefix), prefix = 'test_'; end

root = fileparts(fileparts(mfilename('fullpath')));
if ischar(items) || isstring(items)
    d = dir(char(items));
    items = {};
    for i = 1:numel(d)
        if d(i).isdir && ~startsWith(d(i).name, '.')
            cand = fullfile(d(i).folder, d(i).name, 'qnet_weights.mat');
            if isfile(cand)
                items{end+1} = fullfile(d(i).folder, d(i).name); %#ok<AGROW>
            end
        elseif endsWith(d(i).name, '.mat')
            items{end+1} = fullfile(d(i).folder, d(i).name); %#ok<AGROW>
        end
    end
end

tAll = tic;
nDone = 0; nSkip = 0;
fprintf('run_test_eval_list: %d items, %d test scenarios, policies=[%s]\n', ...
    numel(items), numel(testIds), num2str(policies));
for i = 1:numel(items)
    it = char(items{i});
    if isfolder(it)
        matPath = fullfile(it, 'qnet_weights.mat');
        [~, nm, ext] = fileparts(strip(it, 'right', filesep));
        runName = [nm ext];
    else
        matPath = it;
        [parentDir, stem] = fileparts(it);
        if strcmp(stem, 'qnet_weights')
            [~, nm, ext] = fileparts(strip(parentDir, 'right', filesep));
            runName = [nm ext];
        else
            runName = stem;
        end
    end
    assert(isfile(matPath), 'RegenDyna:testEvalList', 'qnet_weights.mat not found: %s', matPath);
    outName = [prefix runName];
    outDir = fullfile(root, 'data', 'eval', outName);
    if isfile(fullfile(outDir, 'eval.json'))
        nSkip = nSkip + 1;
        fprintf('[%d/%d] SKIP %s (eval.json exists)\n', i, numel(items), outName);
        continue;
    end
    tOne = tic;
    fprintf('[%d/%d] RUN  %s (%s)\n', i, numel(items), outName, matPath);
    run_test_eval(matPath, outName, testIds, policies);
    nDone = nDone + 1;
    fprintf('[%d/%d] DONE %s in %.1fs (total %.1fs)\n', i, numel(items), outName, toc(tOne), toc(tAll));
end
fprintf('run_test_eval_list finished: %d ran, %d skipped, total %.1fs\n', nDone, nSkip, toc(tAll));
end
