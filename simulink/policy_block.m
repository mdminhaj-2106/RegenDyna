function u = policy_block(s_raw, braking, policy_id, W, eps, rngState) %#ok<INUSD>
%POLICY_BLOCK Body of the MATLAB Function block (sample time 1 s, ZOH). PRD 9.2, 12, 13. Owner: R1/R4.
%   ONE block holds every policy; switching is a parameter change (policy_id), never a model edit.
%   policy_id: 0=B0 friction-only, 1=B1 greedy, 2=B2 rule-based, 3=B3 myopic,
%              10=uniform random/step, 11=random constant/event, 12=greedy (behaviour),
%              13=eps-greedy(0.3) around greedy, 20=learned Q-policy (eps for refresh rounds)
%   s_raw: 11 state features BEFORE z-scoring, order = python/regen/normalize.py STATE_FEATURES
%          (raw physical units; only the 5 Z_SCORED ones get normalised, inside case 20, via W).
%   W: struct loaded from qnet_weights.mat (W1,b1,W2,b2,W3,b3,mu,sd,zmask). Unused/may be [] for
%      every policy_id except 20.
%   eps: exploration rate for policy_id 20 during Simulink refresh rounds (0 outside them, PRD 9.3).
%   rngState: unused -- caller seeds the shared MATLAB rng(seed) once per episode (PRD 15.5); every
%             rand/randi call below draws from that stream.
%
% ponytail: case 3 (B3) reads config/*.{json,yaml} on its first call and caches the result in a
% persistent, so it is NOT codegen-safe for Rapid Accelerator. B3 is only ever run for the 5-scenario
% baseline comparison (20 short episodes, E1), so Normal simulation mode is fine there; Round-0/
% refresh data collection never uses policy_id 3, only 0/1/10-13/20, which stay codegen-safe.
%
% All `persistent` declarations live here, unconditionally, even the ones only ever POPULATED
% inside one switch-case branch (Pb, below) -- Simulink's MATLAB Function block compiler cannot
% size/type-infer a persistent declared conditionally inside a branch (confirmed by isolating it:
% see simulink/diag_persistent_in_case.m), even though plain MATLAB has no such restriction.
persistent was_braking evt_u11 Pb
if isempty(was_braking), was_braking = false; end
new_event = braking && ~was_braking;
was_braking = braking;

if ~braking
    u = 0; return;          % only legal action when not braking (PRD 8.2)
end

switch policy_id
    case 0  % B0 friction only
        u = 0;
    case 1  % B1 greedy max-regen
        u = 1;
    case 2  % B2 rule-based (production-like), rate-limited +-0.2/s (PRD 13)
        SOC = s_raw(6); Tb = s_raw(7); u_prev = s_raw(10);
        u_soc = 1 - 4*max(0, SOC - 0.85);
        u_temp = 1 - 0.04*max(0, Tb - 35);
        target = max(0, min([1, u_soc, u_temp]));
        u = min(u_prev + 0.2, max(u_prev - 0.2, target));
        u = min(1, max(0, u));
    case 3  % B3 myopic one-step optimiser: evaluate all 11 actions, pick the one that maximises
            % this step's reward under a static (OCV, R0) battery model. Zero look-ahead (PRD 13).
        if isempty(Pb)
            root = fileparts(fileparts(mfilename('fullpath')));
            veh = jsondecode(fileread(fullfile(root, 'config', 'vehicle.json')));
            % MUST MATCH config/reward.yaml (D7: fixed weights, no tuning sweep planned).
            % Hardcoded, not read via read_yaml_flat: that reader's growable struct array
            % (stack(end+1) = ...) is a dynamic-size pattern Simulink's MATLAB Function block
            % compiler can't size-infer (confirmed in isolation, see diag_persistent_in_case.m's
            % sibling tests); it's fine everywhere else this file is called from plain MATLAB.
            Pb.rw = struct('energy_weight', 0.1, 'stress_weight', 1.0, 'stress_c0', 0.5, ...
                'chatter_weight', 0.05, 'overtemp_weight', 0.05, 'overtemp_limit_C', 45, ...
                'deficit_weight', 2.0, 'g_cold_ref_C', 25, 'g_cold_span', 15, ...
                'g_hot_ref_C', 35, 'g_hot_span', 10);
            Pb.ocv_soc = veh.battery.cell_ocv.soc(:)';
            Pb.ocv_V = veh.battery.cell_ocv.ocv_V(:)' * veh.battery.cells_series;
            Pb.R0_x = veh.battery.R0_temp_factor.x_C(:)';
            Pb.R0_y = veh.battery.R0_temp_factor.y(:)' * veh.battery.R0_25C_ohm;
        end
        T_req = s_raw(2) * 5000; SOC = s_raw(6); Tb = s_raw(7); u_prev = s_raw(10);
        T_rg_max_est = s_raw(9) * max(T_req, 50);     % s_raw(9) = clip(T_rg_max/max(T_req,50),0,2)
        w_w = s_raw(1) / 0.31;                        % wheel angular speed; wheel_radius_m (PRD 7.3)
        OCV = interp1(Pb.ocv_soc, Pb.ocv_V, SOC, 'linear', 'extrap');
        R0 = interp1(Pb.R0_x, Pb.R0_y, Tb, 'linear', 'extrap');
        rw = Pb.rw;
        g = 1 + max(0, (rw.g_cold_ref_C - Tb)/rw.g_cold_span) + max(0, (Tb - rw.g_hot_ref_C)/rw.g_hot_span);
        best_r = -inf; u = 0;
        for uc = 0:0.1:1
            T_rg = min(uc * T_req, T_rg_max_est);
            P_in = T_rg * w_w * 0.85;                  % eta_rg (PRD eq. 6), electrical power to pack
            if P_in > 0 && R0 > 0
                I = (OCV - sqrt(OCV^2 + 4*R0*P_in)) / (2*R0);   % R0 I^2 - OCV I - P_in = 0, I<0 root
            else
                I = 0;
            end
            c = max(0, -I) / 113;                      % charging C-rate (1C = 113 A, PRD front matter)
            E_rec = P_in / 3600;                        % Wh for a 1 s step
            deficit = 0;   % static model: friction loop (eq. 8) fills the gap; matches policy_1hz
            r = rw.energy_weight*E_rec - rw.stress_weight*g*max(0, c - rw.stress_c0)^2 ...
                - rw.chatter_weight*abs(uc - u_prev) - rw.overtemp_weight*max(0, Tb - rw.overtemp_limit_C)^2 ...
                - rw.deficit_weight*deficit^2;
            if r > best_r, best_r = r; u = uc; end
        end
    case 10  % uniform random per step (Round 0 behaviour policy, PRD 9.2)
        u = randi([0 10]) / 10;
    case 11  % random constant per braking event (Round 0 behaviour policy)
        if new_event || isempty(evt_u11)
            evt_u11 = randi([0 10]) / 10;
        end
        u = evt_u11;
    case 12  % greedy (Round 0 behaviour policy) -- same as B1
        u = 1;
    case 13  % eps-greedy(0.3) around greedy (Round 0 behaviour policy), fresh draw every step
        if rand() < 0.3
            u = randi([0 10]) / 10;
        else
            u = 1;
        end
    case 20  % learned Q-policy (PRD D11); eps-random on braking steps during refresh rounds
        s = s_raw(:);
        % Elementwise blend, not s(W.zmask)=... : logical indexing with a runtime (non-constant)
        % mask is variable-size from Simulink's MATLAB Function block compiler's point of view,
        % even though the assignment provably preserves s's size here (confirmed in isolation,
        % see diag_policy1hz_real.m). This blend is fixed-size (11 elements) throughout instead.
        zmask_d = double(W.zmask(:));
        s_norm = (s - W.mu(:)) ./ W.sd(:);
        s = zmask_d .* s_norm + (1 - zmask_d) .* s;
        if eps > 0 && rand() < eps
            a = randi(11);
        else
            q = W.W3 * max(W.W2 * max(W.W1 * s + W.b1, 0) + W.b2, 0) + W.b3;   % PRD D11
            [~, a] = max(q);
        end
        u = 0.1 * (a - 1);
    otherwise
        error('RegenDyna:notImplemented', 'policy_id %d not implemented', policy_id);
end
end
