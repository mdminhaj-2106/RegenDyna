function u = policy_block(s_raw, braking, policy_id, W, eps, rngState)
%POLICY_BLOCK Body of the MATLAB Function block (sample time 1 s, ZOH). PRD 9.2, 12, 13. Owner: R1/R4.
%   ONE block holds every policy; switching is a parameter change (policy_id), never a model edit.
%   policy_id: 0=B0 friction-only, 1=B1 greedy, 2=B2 rule-based, 3=B3 myopic,
%              10=uniform random/step, 11=random constant/event, 12=greedy (behaviour),
%              13=eps-greedy(0.3) around greedy, 20=learned Q-policy (eps for refresh rounds)
%   s_raw: 11 state features BEFORE z-scoring, order = python/regen/normalize.py STATE_FEATURES.
%   W: struct loaded from qnet_weights.mat (W1,b1,W2,b2,W3,b3,mu,sd,zmask).
if ~braking
    u = 0; return;          % only legal action when not braking (PRD 8.2)
end
switch policy_id
    case 0,  u = 0;
    case 1,  u = 1;
    case 20
        s = s_raw(:);
        s(W.zmask) = (s(W.zmask) - W.mu(W.zmask)) ./ W.sd(W.zmask);
        q = W.W3 * max(W.W2 * max(W.W1 * s + W.b1, 0) + W.b2, 0) + W.b3;   % PRD D11
        [~, a] = max(q);
        u = 0.1 * (a - 1);
        % TODO: eps-random on braking steps during refresh rounds (seeded; rngState)
    otherwise
        % TODO(R1/R4): B2 (rate-limited +/-0.2/s, needs u_prev), B3 (one-step static battery model),
        %              behaviour policies 10-13.
        error('RegenDyna:notImplemented', 'policy_id %d not implemented', policy_id);
end
end
