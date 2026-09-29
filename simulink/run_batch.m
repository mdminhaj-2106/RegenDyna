function run_batch(roundId, nEpisodes, policyMix, seed0)
%RUN_BATCH Run many episodes (optionally with parsim) into data/raw/<round>/ (PRD 9.2-9.3). Owner: R1.
%   Round 0: 40 uniform-random-per-step, 30 random-constant-per-event, 20 greedy, 30 eps-greedy(0.3).
%   Rounds 1-2: 30 episodes of the current Q policy with eps=0.1 on braking steps.
error('RegenDyna:notImplemented', 'run_batch is a scaffold stub -- see CLAUDE.md');
end
