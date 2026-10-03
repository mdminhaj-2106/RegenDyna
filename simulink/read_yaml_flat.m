function cfg = read_yaml_flat(path)
%READ_YAML_FLAT Minimal YAML reader for config/scenarios.yaml. Owner: R1.
% ponytail: handles exactly the subset config/scenarios.yaml uses -- block mappings at any
% indentation depth, flow-style [] lists and {} maps as leaf values, true/false, numbers,
% bare-word strings, and full-line or trailing '#' comments. No other YAML feature (no anchors,
% no multi-line strings, no block/"- " sequences). MATLAB ships no YAML reader; this avoids
% adding an unconfirmed toolbox dependency for one small, stable config file. Upgrade path: swap
% for a real YAML library (e.g. yamlmatlab) if scenarios.yaml grows features beyond this subset.
%
% The indent-stack algorithm was written and checked against PyYAML's parse of the real file in
% Python first (same grammar), then hand-ported here -- see the commit that added this file.
lines = strsplit(fileread(path), newline);
cfg = struct();
stack = struct('indent', {}, 'path', {});   % stack(k).path is a cell array of field names
for i = 1:numel(lines)
    raw = lines{i};
    c = regexp(raw, '(^|\s)#', 'once');
    if ~isempty(c), raw = raw(1:c-1); end
    if isempty(strtrim(raw)), continue; end
    stripped = regexprep(raw, '^[ ]+', '');
    indent = numel(raw) - numel(stripped);
    line = strtrim(stripped);
    colon = local_find_key_colon(line);
    key = strtrim(line(1:colon-1));
    val = strtrim(line(colon+1:end));
    fkey = matlab.lang.makeValidName(key);

    while ~isempty(stack) && stack(end).indent >= indent
        stack(end) = [];
    end
    if isempty(stack)
        parentPath = {};
    else
        parentPath = stack(end).path;
    end
    fieldPath = [parentPath, {fkey}];

    if isempty(val)
        cfg = local_setfield_path(cfg, fieldPath, struct());
        stack(end+1) = struct('indent', indent, 'path', {fieldPath}); %#ok<AGROW>
    else
        cfg = local_setfield_path(cfg, fieldPath, local_parse_value(val));
    end
end
end

function s = local_setfield_path(s, path, value)
if numel(path) == 1
    s.(path{1}) = value;
else
    if ~isfield(s, path{1}), s.(path{1}) = struct(); end
    s.(path{1}) = local_setfield_path(s.(path{1}), path(2:end), value);
end
end

function colon = local_find_key_colon(line)
% the key:value separator is the FIRST ':' not inside [] or {} (a flow value can contain its own
% ':', e.g. "T3: {cycle: ghat_descent, ...}").
depth = 0;
colon = 0;
for i = 1:numel(line)
    switch line(i)
        case {'[', '{'}, depth = depth + 1;
        case {']', '}'}, depth = depth - 1;
        case ':'
            if depth == 0, colon = i; return; end
    end
end
error('RegenDyna:yaml', 'no key:value separator in line: %s', line);
end

function v = local_parse_value(s)
s = strtrim(s);
if isempty(s)
    v = [];
    return;
end
[v, ~] = local_parse_flow(s, 1);
end

function [v, pos] = local_parse_flow(s, pos)
pos = local_skip_ws(s, pos);
c = s(pos);
if c == '['
    pos = pos + 1;
    items = {};
    pos = local_skip_ws(s, pos);
    while s(pos) ~= ']'
        [item, pos] = local_parse_flow(s, pos);
        items{end+1} = item; %#ok<AGROW>
        pos = local_skip_ws(s, pos);
        if s(pos) == ','
            pos = pos + 1;
            pos = local_skip_ws(s, pos);
        end
    end
    pos = pos + 1;
    if ~isempty(items) && all(cellfun(@(x) isnumeric(x) && isscalar(x), items))
        v = cell2mat(items);
    else
        v = items;
    end
elseif c == '{'
    pos = pos + 1;
    v = struct();
    pos = local_skip_ws(s, pos);
    while s(pos) ~= '}'
        [key, pos] = local_parse_token(s, pos);
        pos = local_skip_ws(s, pos);
        assert(s(pos) == ':', 'RegenDyna:yaml', 'expected '':'' parsing "%s"', s);
        pos = pos + 1;
        [val, pos] = local_parse_flow(s, pos);
        v.(matlab.lang.makeValidName(key)) = val;
        pos = local_skip_ws(s, pos);
        if s(pos) == ','
            pos = pos + 1;
            pos = local_skip_ws(s, pos);
        end
    end
    pos = pos + 1;
else
    [tok, pos] = local_parse_token(s, pos);
    if strcmp(tok, 'true')
        v = true;
    elseif strcmp(tok, 'false')
        v = false;
    else
        n = str2double(tok);
        if ~isnan(n)
            v = n;
        else
            v = tok;
        end
    end
end
end

function pos = local_skip_ws(s, pos)
while pos <= numel(s) && s(pos) == ' '
    pos = pos + 1;
end
end

function [tok, pos] = local_parse_token(s, pos)
start = pos;
while pos <= numel(s) && ~any(s(pos) == ',]}: ')
    pos = pos + 1;
end
tok = strtrim(s(start:pos-1));
end
