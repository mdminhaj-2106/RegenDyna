function S = scenario_sampler(seed, split)
%SCENARIO_SAMPLER Draw one scenario (PRD 9.1) from config/scenarios.yaml ranges. Owner: R1.
%   S = scenario_sampler(seed, split). split = 'train' (default): rng(seed) then draw a random
%   scenario. split = 'test': seed selects T1..T5 (seed=1 -> T1, ..., seed=5 -> T5, PRD 9.4);
%   these are fixed, deterministic held-out scenarios (seeded at 9000+seed for rolling/mixed grade
%   profiles, and loaded directly from cycles/ghat_descent.mat for 'ghat').
%
%   S fields: cycle, grade_profile (name), theta (function handle, grade(x_m) -> fraction),
%   soc0, T_amb, T_b0, payload_kg, split, seed.
if nargin < 2, split = 'train'; end
root = fileparts(fileparts(mfilename('fullpath')));
cfg = read_yaml_flat(fullfile(root, 'config', 'scenarios.yaml'));

if strcmp(split, 'test')
    names = {'T1', 'T2', 'T3', 'T4', 'T5'};
    assert(seed >= 1 && seed <= 5, 'RegenDyna:scenario', 'test seed must be 1..5 (T1..T5), got %d', seed);
    t = cfg.test.(names{seed});
    S.cycle = t.cycle;
    S.grade_profile = t.grade;
    if isfield(cfg.train.grade_profiles, t.grade)
        gparams = cfg.train.grade_profiles.(t.grade);
    else
        gparams = struct();
    end
    st = rng;
    cleanup = onCleanup(@() rng(st)); %#ok<NASGU>
    rng(9000 + seed);   % deterministic fixed grade profile per test scenario (never collides with train/dev)
    S.theta = local_grade_theta(t.grade, gparams, root);
    S.soc0 = t.soc0;
    S.T_amb = t.T_amb_C;
    S.T_b0 = S.T_amb;              % fixed test scenarios: no random T_b0 offset
    S.payload_kg = 0;
    S.split = 'test';
    S.seed = seed;
    S.test_id = names{seed};
    return;
end

rng(seed);
cycles = cfg.train.cycles;
% ponytail: JC08 dropped per sprint decision D-5; draw only cycles whose .mat exists.
cycles = cycles(cellfun(@(c) isfile(fullfile(root, 'cycles', [lower(c) '.mat'])), cycles));
S.cycle = cycles{randi(numel(cycles))};

profiles = fieldnames(cfg.train.grade_profiles);
S.grade_profile = profiles{randi(numel(profiles))};
S.theta = local_grade_theta(S.grade_profile, cfg.train.grade_profiles.(S.grade_profile), root);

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

function theta = local_grade_theta(kind, params, root)
%LOCAL_GRADE_THETA theta(x_m) -> grade fraction (e.g. 0.05 = +5%), for x in metres from episode
% start (PRD 9.1, A5). 'ghat' loads grade_x_m and grade_frac from cycles/ghat_descent.mat.
switch kind
    case 'flat'
        theta = @(x) zeros(size(x));
    case 'ghat'
        gfile = fullfile(root, 'cycles', 'ghat_descent.mat');
        assert(isfile(gfile), 'RegenDyna:scenario', ...
            'cycles/ghat_descent.mat not found -- run make_test_cycles.py and convert_cycle_csvs()');
        d = load(gfile, 'grade_x_m', 'grade_frac');
        gx = d.grade_x_m(:);
        gf = d.grade_frac(:);
        theta = @(x) interp1(gx, gf, x, 'linear', 0.0);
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
        theta_roll = local_grade_theta('rolling', struct('n_sinusoids', 3, 'max_abs_grade_pct', 4), root);
        theta_desc = local_grade_theta('descent', struct('grade_pct', [-8 -5], 'length_km', [2 5]), root);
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
