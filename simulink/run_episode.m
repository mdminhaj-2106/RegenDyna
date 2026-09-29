function [parquetPath, jsonPath] = run_episode(S, policy_id, outDir, opts)
%RUN_EPISODE Run one complete Simulink episode and write <id>.parquet + <id>.json (PRD 7.10). Owner: R1.
%   Uses init_params, sets the scenario, sets policy_id on the policy block, sims ev_regen.slx
%   (Rapid Accelerator for batches), aggregates to 1 row/second with reset integrators for
%   energies, and writes the sidecar: schema_version=1, episode_id, round, scenario, policy_id,
%   seed, model_git_hash, limits_json_hash. Must be deterministic (V7).
error('RegenDyna:notImplemented', 'run_episode is a scaffold stub -- see CLAUDE.md');
end
