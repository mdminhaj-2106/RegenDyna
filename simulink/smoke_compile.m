function smoke_compile()
%SMOKE_COMPILE One-off: load ev_regen and try compiling it (catches wiring/type errors without
% running a full sim). Scratch/dev tool, not part of the pipeline.
root = fileparts(fileparts(mfilename('fullpath')));
load_system(fullfile(root, 'simulink', 'ev_regen.slx'));
assignin('base', 'T_amb0', 25); assignin('base', 'SOC0', 0.6); assignin('base', 'Tb0', 25);
assignin('base', 'V10', 0); assignin('base', 'payload_kg', 0);
assignin('base', 'grade_bp', 0:10:20000); assignin('base', 'grade_y', zeros(1, 2001));
assignin('base', 'policy_id', 1); assignin('base', 'refresh_eps', 0);
assignin('base', 'qnet_W1', zeros(256, 11)); assignin('base', 'qnet_b1', zeros(256, 1));
assignin('base', 'qnet_W2', zeros(256, 256)); assignin('base', 'qnet_b2', zeros(256, 1));
assignin('base', 'qnet_W3', zeros(11, 256)); assignin('base', 'qnet_b3', zeros(11, 1));
assignin('base', 'qnet_mu', zeros(11, 1)); assignin('base', 'qnet_sd', ones(11, 1));
assignin('base', 'qnet_zmask', zeros(11, 1));
assignin('base', 'episode_stop_time', 10);
try
    eval('ev_regen([],[],[],''compile'');');
    disp('COMPILE OK');
    eval('ev_regen([],[],[],''term'');');
catch e
    disp(getReport(e, 'extended', 'hyperlinks', 'off'));
end
end
