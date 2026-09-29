function P = init_params(repoRoot)
%INIT_PARAMS Load vehicle + limit parameters from the SAME JSON files Python reads (PRD D3).
%   P = init_params(repoRoot) returns a struct used by ev_regen.slx and run_episode.m.
%   Owner: R1. Never hard-code a number here that also lives in config/.
if nargin < 1
    repoRoot = fileparts(fileparts(mfilename('fullpath')));
end
cfg = fullfile(repoRoot, 'config');
P.veh = jsondecode(fileread(fullfile(cfg, 'vehicle.json')));
P.lim = jsondecode(fileread(fullfile(cfg, 'limits.json')));
assert(P.lim.schema_version == 1, 'limits.json schema_version unsupported');

% convenience copies
b = P.veh.battery;
P.pack_ocv_soc = b.cell_ocv.soc(:);
P.pack_ocv_V   = b.cell_ocv.ocv_V(:) * b.cells_series;    % pack OCV = 96 x cell OCV
P.R0_T_x = b.R0_temp_factor.x_C(:);
P.R0_T_y = b.R0_temp_factor.y(:) * b.R0_25C_ohm;
P.limits_json_hash = local_hash(fullfile(cfg, 'limits.json'));
end

function h = local_hash(path)
% SHA-256 of a file, logged in every episode sidecar (PRD 7.10).
md = java.security.MessageDigest.getInstance('SHA-256');
md.update(uint8(fileread(path)));
h = lower(reshape(dec2hex(typecast(md.digest(), 'uint8'))', 1, []));
end
