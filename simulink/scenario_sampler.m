function S = scenario_sampler(seed, split)
%SCENARIO_SAMPLER Draw one scenario (PRD 9.1) from config/scenarios.yaml ranges. Owner: R1.
%   rng(seed). Fields: cycle, grade profile theta(x) (flat/rolling/descent/mixed), soc0, T_amb,
%   T_b0 = T_amb + U(0,5), payload_kg. split='test' returns fixed T1..T5 (PRD 9.4).
error('RegenDyna:notImplemented', 'scenario_sampler is a scaffold stub -- see CLAUDE.md');
end
