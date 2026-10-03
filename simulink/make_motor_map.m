function make_motor_map()
%MAKE_MOTOR_MAP Generate the Mapped Motor efficiency/loss map (PRD 7.4, eq. 1). Owner: R1.
%   P_loss = kc*tau^2 + ki*w + kw*w^3 + C0 (kc=0.10, ki=1.0, kw=1.5e-7, C0=200 W), same map for
%   motoring and generating. Envelope T_max(w) = min(250, 110000/w), max 12000 rpm.
%   Checks the PRD's own numbers (~96% peak efficiency, ~92% at max torque) and saves
%   simulink/motor_map.mat. Not used by build_model.m (which evaluates eq. 1 directly in a
%   MATLAB Function block, codegen-safe for Rapid Accelerator); this is the standalone
%   verification + report artifact the PRD calls out.
root = fileparts(fileparts(mfilename('fullpath')));
P = init_params(root);
mot = P.veh.motor;
k = mot.loss_model;

w_max = mot.max_speed_rpm * 2*pi/60;                 % rad/s
w = linspace(1, w_max, 400);                          % avoid the w=0 singularity in T_max(w)
w_base = mot.peak_power_W / mot.peak_torque_Nm;       % base speed: T_max(w_base) == peak torque

eta_env = nan(size(w));
for j = 1:numel(w)
    Tj = min(mot.peak_torque_Nm, mot.peak_power_W / w(j));
    Pl = k.kc*Tj^2 + k.ki*w(j) + k.kw*w(j)^3 + k.C0_W;
    eta_env(j) = (Tj*w(j)) / (Tj*w(j) + Pl);
end
[eta_peak, i_peak] = max(eta_env);
[~, i_base] = min(abs(w - w_base));
eta_at_max_torque = eta_env(i_base);

fprintf('eta at max torque (base speed %.1f rad/s) = %.3f (PRD expects ~0.92)\n', w_base, eta_at_max_torque);
fprintf('eta peak (at %.1f rad/s)                   = %.3f (PRD expects ~0.96)\n', w(i_peak), eta_peak);
assert(eta_at_max_torque > 0.85 && eta_at_max_torque < 0.96, ...
    'RegenDyna:motorMap', 'eta@max-torque (%.3f) out of expected band -- check loss_model coeffs', eta_at_max_torque);
assert(eta_peak > 0.90 && eta_peak < 0.99, ...
    'RegenDyna:motorMap', 'eta peak (%.3f) out of expected band -- check loss_model coeffs', eta_peak);

% full (tau, w) grid, for reference/plots only
tau = linspace(-mot.peak_torque_Nm, mot.peak_torque_Nm, 200);
[W, TAU] = meshgrid(w, tau);
P_loss = k.kc*TAU.^2 + k.ki*W + k.kw*W.^3 + k.C0_W;

out = fullfile(root, 'simulink', 'motor_map.mat');
save(out, 'w', 'tau', 'W', 'TAU', 'P_loss', 'eta_env', 'eta_peak', 'eta_at_max_torque');
fprintf('wrote %s\n', out);
end
