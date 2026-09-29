function make_motor_map()
%MAKE_MOTOR_MAP Generate the Mapped Motor efficiency/loss map (PRD 7.4, eq. 1). Owner: R1.
%   P_loss = kc*tau^2 + ki*w + kw*w^3 + C0 (kc=0.10, ki=1.0, kw=1.5e-7, C0=200 W), same map for
%   motoring and generating. Envelope T_max(w)=min(250, 110000/w), max 12000 rpm.
%   Expect ~96% peak efficiency, ~92% at max torque. Save to simulink/motor_map.mat.
error('RegenDyna:notImplemented', 'make_motor_map is a scaffold stub -- see CLAUDE.md');
end
