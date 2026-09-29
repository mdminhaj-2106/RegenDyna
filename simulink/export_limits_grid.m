function export_limits_grid()
%EXPORT_LIMITS_GRID Write a 10k-point grid of regen_limit to tests/fixtures for the parity test.
root = fileparts(fileparts(mfilename('fullpath')));
P = init_params(root);
rng(0);
n = 10000;
v = rand(n,1) * 45;            % 0..162 km/h
soc = rand(n,1);
Tb = -25 + rand(n,1) * 110;    % -25..85 C, covers every breakpoint
T = regen_limit(v, soc, Tb, P);
out = fullfile(root, 'tests', 'fixtures', 'limits_grid_matlab.csv');
fid = fopen(out, 'w'); fprintf(fid, 'v_ms,soc,T_b_C,T_rg_max\n');
fprintf(fid, '%.17g,%.17g,%.17g,%.17g\n', [v soc Tb T]'); fclose(fid);
fprintf('wrote %s\n', out);
end
