function T = regen_limit(v_ms, soc, Tb_C, P)
%REGEN_LIMIT Max regen torque at the wheel [N*m] (PRD eq. 6). Must match python/regen/limits.py
%   to 1e-9 (tests/test_limits_parity.py). Vectorised. Also called from the Simulink model.
L = P.lim; V = P.veh.vehicle; M = P.veh.motor;
f_soc = interp1(L.f_soc.x, L.f_soc.y, min(max(soc, L.f_soc.x(1)), L.f_soc.x(end)));
f_T   = interp1(L.f_temp.x, L.f_temp.y, min(max(Tb_C, L.f_temp.x(1)), L.f_temp.x(end)));
kmh   = v_ms * 3.6;
f_v   = interp1(L.f_speed_kmh.x, L.f_speed_kmh.y, min(max(kmh, L.f_speed_kmh.x(1)), L.f_speed_kmh.x(end)));
i_max = L.i_chg_max_C * L.q_nom_Ah .* f_soc .* f_T;
w_w = v_ms / V.wheel_radius_m;
w_m = w_w * V.gear_ratio;
Tm  = min(M.peak_torque_Nm, M.peak_power_W ./ max(w_m, 1e-12));
motor_lim = Tm * V.gear_ratio * V.driveline_eff;
batt_lim  = L.v_nom * i_max ./ (max(w_w, 1e-12) * L.eta_regen_limit);
batt_lim(w_w <= 0) = inf;
T = f_v .* min(motor_lim, batt_lim);
T(~isfinite(T)) = 0;
end
