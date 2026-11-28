function jsonPath = write_eval_json(outDir, split, seeds, policies, qnetMat, root)
%WRITE_EVAL_JSON Write eval.json provenance record into an eval directory (protocol rule 6).
%   Records git SHA, weights SHA-256, limits.json hash, split, seeds/testIds, and policies.
if nargin < 6 || isempty(root)
    root = fileparts(fileparts(mfilename('fullpath')));
end
P = init_params(root);

gitHash = 'unknown';
try
    [st, out] = system(sprintf('git -C "%s" rev-parse HEAD', root));
    if st == 0, gitHash = strtrim(out); end
catch
end

wPath = '';
wSha = '';
if nargin >= 5 && ~isempty(qnetMat)
    wPath = char(qnetMat);
    if isfile(wPath)
        wSha = local_sha256_file(wPath);
    end
end

info = struct( ...
    'created_utc', char(datetime('now', 'TimeZone', 'UTC', 'Format', 'yyyy-MM-dd''T''HH:mm:ss''Z''')), ...
    'git_commit', gitHash, ...
    'limits_json_hash', P.limits_json_hash, ...
    'split', char(split), ...
    'seeds', seeds(:)', ...
    'policies', policies(:)', ...
    'qnet_weights_path', wPath, ...
    'qnet_weights_sha256', wSha);

jsonPath = fullfile(outDir, 'eval.json');
fid = fopen(jsonPath, 'w');
fprintf(fid, '%s\n', jsonencode(info, 'PrettyPrint', true));
fclose(fid);
end

function hex = local_sha256_file(fpath)
md = java.security.MessageDigest.getInstance('SHA-256');
fid = fopen(fpath, 'rb');
assert(fid >= 0, 'RegenDyna:sha256', 'cannot open %s', fpath);
cleanup = onCleanup(@() fclose(fid)); %#ok<NASGU>
bytes = fread(fid, Inf, '*uint8');
md.update(bytes);
digest = typecast(md.digest(), 'uint8');
hex = lower(reshape(dec2hex(digest, 2)', 1, []));
end
