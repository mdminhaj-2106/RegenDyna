function qnet_parity(matPath, statesCsv, outCsv)
%QNET_PARITY MATLAB side of tests/test_qnet_parity.py (PRD 12 D11). Evaluates the exact forward
% pass of policy_1hz case 20 (build_model.m) on raw (un-normalised) states, one per CSV row, and
% writes the 11 Q-values per row. KEEP IN SYNC with policy_1hz case 20.
W = load(matPath);
S = readmatrix(statesCsv);
Q = zeros(size(S, 1), 11);
for i = 1:size(S, 1)
    s = S(i, :)';
    zd = W.zmask(:);
    s = zd .* ((s - W.mu(:)) ./ W.sd(:)) + (1 - zd) .* s;
    Q(i, :) = (W.W3 * max(W.W2 * max(W.W1 * s + W.b1, 0) + W.b2, 0) + W.b3)';
end
writematrix(Q, outCsv);
end
