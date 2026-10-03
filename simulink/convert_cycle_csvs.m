function convert_cycle_csvs()
%CONVERT_CYCLE_CSVS One-off: turn cycles/<name>.csv (t_s,v_ms columns) into cycles/<name>.mat,
% the format run_episode.m loads. The CSVs themselves come from simulink's parsed raw downloads
% (see cycles/raw_downloads/ and the conversion notes in cycles/README.md). Owner: R1.
root = fileparts(fileparts(mfilename('fullpath')));
names = {'udds', 'hwfet', 'us06', 'nedc', 'wltp_class3'};
for i = 1:numel(names)
    name = names{i};
    T = readtable(fullfile(root, 'cycles', [name '.csv']));
    t_s = T.t_s; v_ms = T.v_ms; %#ok<NASGU>
    save(fullfile(root, 'cycles', [name '.mat']), 't_s', 'v_ms');
    fprintf('%s: %d samples, %.1f-%.1f s\n', name, numel(t_s), t_s(1), t_s(end));
end
end
