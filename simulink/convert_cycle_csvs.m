function convert_cycle_csvs()
%CONVERT_CYCLE_CSVS Turn cycles/<name>.csv (t_s,v_ms columns) into cycles/<name>.mat,
% the format run_episode.m loads. Also bundles grade_x_m, grade_frac into ghat_descent.mat
% when cycles/ghat_descent_grade.csv exists. Owner: R1.
root = fileparts(fileparts(mfilename('fullpath')));
names = {'udds', 'hwfet', 'us06', 'nedc', 'wltp_class3', 'midc', 'ghat_descent'};
for i = 1:numel(names)
    name = names{i};
    csvPath = fullfile(root, 'cycles', [name '.csv']);
    if ~isfile(csvPath)
        continue;
    end
    T = readtable(csvPath);
    t_s = T.t_s; v_ms = T.v_ms; %#ok<NASGU>
    matPath = fullfile(root, 'cycles', [name '.mat']);
    gradeCsv = fullfile(root, 'cycles', [name '_grade.csv']);
    if isfile(gradeCsv)
        G = readtable(gradeCsv);
        grade_x_m = G.x_m; grade_frac = G.grade_frac; %#ok<NASGU>
        save(matPath, 't_s', 'v_ms', 'grade_x_m', 'grade_frac');
        fprintf('%s: %d samples, %.1f-%.1f s (+ grade profile %d pts)\n', ...
            name, numel(t_s), t_s(1), t_s(end), numel(grade_x_m));
    else
        save(matPath, 't_s', 'v_ms');
        fprintf('%s: %d samples, %.1f-%.1f s\n', name, numel(t_s), t_s(1), t_s(end));
    end
end
end
