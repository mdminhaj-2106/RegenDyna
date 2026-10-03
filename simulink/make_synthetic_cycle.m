function make_synthetic_cycle()
%MAKE_SYNTHETIC_CYCLE Write cycles/smoketest.mat: a made-up accelerate/cruise/brake/repeat speed
% trace, NOT a real drive cycle. Owner: R1.
%
% ponytail: exists only so build_model.m / run_episode.m / verify_model.m can be smoke-tested
% before the real WLTP/UDDS/HWFET/NEDC/JC08/US06/MIDC data is sourced (this project isn't using
% the Powertrain Blockset Drive Cycle Data add-on -- licence not confirmed -- so none of those are
% bundled; see cycles/README.md). Never use this for anything in the PRD's actual experiments.
root = fileparts(fileparts(mfilename('fullpath')));
dt = 0.01;
seg = @(v0, v1, dur) v0 + (v1 - v0) * linspace(0, 1, round(dur/dt))';
v_ms = [seg(0, 20, 15); seg(20, 20, 20); seg(20, 5, 10); seg(5, 5, 5); ...
        seg(5, 22, 12); seg(22, 22, 25); seg(22, 0, 12); seg(0, 0, 5)];
v_ms = repmat(v_ms, 3, 1);
t_s = (0:numel(v_ms)-1)' * dt;

out = fullfile(root, 'cycles', 'smoketest.mat');
save(out, 't_s', 'v_ms');
fprintf('wrote %s (%.0f s)\n', out, t_s(end));
end
