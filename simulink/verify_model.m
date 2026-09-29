function results = verify_model()
%VERIFY_MODEL Run verification tests V1-V7 (PRD 7.11). MUST pass before any data collection.
%   V1 energy balance <0.5%; V2 coast-down <2%; V3 u step 0-1-0: max deficit <15%, recovers <0.5 s;
%   V4 SOC 0.97 -> regen<=limit, T_b 52 C -> regen = 0; V5 WLTP greedy 120-190 Wh/km;
%   V6 UDDS greedy recovery 50-80%; V7 bit-identical logs on rerun.
error('RegenDyna:notImplemented', 'verify_model is a scaffold stub -- see CLAUDE.md');
end
