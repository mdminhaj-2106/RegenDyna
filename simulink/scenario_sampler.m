function S = scenario_sampler(seed, split)
%SCENARIO_SAMPLER Draw one scenario (PRD 9.1) from config/scenarios.yaml ranges. Owner: R1.
%   S = scenario_sampler(seed, split). split = 'train' (default): rng(seed) then draw a random
%   scenario. split = 'test': seed selects T1..T5 (seed=1 -> T1, ..., seed=5 -> T5, PRD 9.4);
%   these are the fixed, never-randomised held-out scenarios, so no rng call happens for them.
%
%   S fields: cycle, grade_profile (name), theta (function handle, grade(x_m) -> fraction),
%   soc0, T_amb, T_b0, payload_kg, split, seed.
%
% ponytail: theta(x) for 'rolling'/'descent'/'mixed' has some shape choices the PRD leaves open
% (sinusoid wavelength, descent's flat-approach length) -- see CLAUDE.md "open questions" style
% note in this file's header. Confirm with the team if these should be config-driven instead.
if nargin < 2, split = 'train'; end
root = fileparts(fileparts(mfilename('fullpath')));
cfg = read_yaml_flat(fullfile(root, 'config', 'scenarios.yaml'));

if strcmp(split, 'test')
    names = {'T1', 'T2', 'T3', 'T4', 'T5'};
    assert(seed >= 1 && seed <= 5, 'RegenDyna:scenario', 'test seed must be 1..5 (T1..T5), got %d', seed);
    t = cfg.test.(names{seed});
    S.cycle = t.cycle;
    S.grade_profile = t.grade;
    S.theta = local_grade_theta(t.grade, struct());
    S.soc0 = t.soc0;
    S.T_amb = t.T_amb_C;
    S.T_b0 = S.T_amb;              % fixed test scenarios: no random T_b0 offset
    S.payload_kg = 0;
    S.split = 'test';
    S.seed = seed;
    return;
end

rng(seed);
cycles = cfg.train.cycles;
% ponytail: JC08 has no sourced data yet (cycles/README.md), so draw only cycles whose .mat exists.
% Round-0 therefore covers 4 of the 5 PRD training cycles. Remove this filter once jc08.mat exists.
cycles = cycles(cellfun(@(c) isfile(fullfile(root, 'cycles', [lower(c) '.mat'])), cycles));
S.cycle = cycles{randi(numel(cycles))};

profiles = fieldnames(cfg.train.grade_profiles);
S.grade_profile = profiles{randi(numel(profiles))};
S.theta = local_grade_theta(S.grade_profile, cfg.train.grade_profiles.(S.grade_profile));

S.soc0 = local_uniform(cfg.train.soc0);
S.T_amb = local_uniform(cfg.train.T_amb_C);
S.T_b0 = S.T_amb + local_uniform(cfg.train.T_b0_offset_C);
S.payload_kg = local_uniform(cfg.train.payload_kg);
S.split = split;
S.seed = seed;
end

function x = local_uniform(range)
x = range(1) + (range(2) - range(1)) * rand();
end

function theta = local_grade_theta(kind, params)
%LOCAL_GRADE_THETA theta(x_m) -> grade fraction (e.g. 0.05 = +5%), for x in metres from episode
% start (PRD 9.1, A5). 'ghat' matches the custom test route (cycles/ghat_descent.mat); its true
% profile lives with that file, so this is a flat-ish placeholder unless ghat_descent.mat also
% exports a theta -- TODO(R1): wire the real ghat profile through once that file exists.
switch kind
    case {'flat', 'ghat'}
        theta = @(x) zeros(size(x));
    case 'rolling'
        n = params.n_sinusoids;
        cap = params.max_abs_grade_pct / 100;
        amp = (cap / n) * rand(1, n);
        wavelength_m = 200 + 800 * rand(1, n);   % a few hundred metres per sinusoid (A5 range)
        phase = 2*pi * rand(1, n);
        theta = @(x) local_sum_sin(x, amp, wavelength_m, phase);
    case 'descent'
        g = params.grade_pct(1) + diff(params.grade_pct) * rand();     % e.g. -8..-5 %
        len_m = 1000 * (params.length_km(1) + diff(params.length_km) * rand());
        start_m = 200;                            % short flat approach before the descent begins
        theta = @(x) (g/100) * double(x >= start_m & x <= start_m + len_m);
    case 'mixed'
        theta_roll = local_grade_theta('rolling', struct('n_sinusoids', 3, 'max_abs_grade_pct', 4));
        theta_desc = local_grade_theta('descent', struct('grade_pct', [-8 -5], 'length_km', [2 5]));
        theta = @(x) theta_roll(x) + theta_desc(x);
    otherwise
        error('RegenDyna:scenario', 'unknown grade profile "%s"', kind);
end
end

function g = local_sum_sin(x, amp, wavelength_m, phase)
g = zeros(size(x));
for i = 1:numel(amp)
    g = g + amp(i) * sin(2*pi*x/wavelength_m(i) + phase(i));
end
end
