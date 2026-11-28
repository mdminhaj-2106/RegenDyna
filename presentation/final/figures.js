// Diagrams and config tables for the final deck. Numbers are read from DECK (configs) / FINAL (results)
// or are documented constants from docs/STATUS.md (marked with their source in the slide footers).
(() => {
const D = window.DECK, F = window.FINAL || {};
const NS = 'http://www.w3.org/2000/svg';
const COL = { volt: '#ffd23f', heat: '#ff5a47', cold: '#45d3ff', chalk: '#eef4fb', ink2: '#b9cbe2', mute: '#7f9cc0', line: '#1d3d63', line2: '#2b527f', ok: '#7ee08a', panel: '#0d2b4d' };
const el = (tag, at = {}, p) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (p) p.appendChild(e); return e; };
const txt = (p, x, y, s, at = {}) => { const t = el('text', { x, y, fill: COL.ink2, 'font-family': 'Ubuntu', 'font-size': 22, ...at }, p); t.textContent = s; return t; };
const $ = id => document.getElementById(id);
const rows = (tb, list) => { tb.innerHTML = '<tr><th>parameter</th><th class="n">value</th></tr>' + list.map(([a, b]) => `<tr><td>${a}</td><td class="n">${b}</td></tr>`).join(''); };

function tables() {
  const v = D.vehicle.vehicle, m = D.vehicle.motor, b = D.vehicle.battery, fb = D.vehicle.friction_brake;
  if ($('tbl-body')) rows($('tbl-body'), [['curb mass', `${v.curb_mass_kg} kg`], ['payload', `${v.payload_kg_range[0]}–${v.payload_kg_range[1]} kg`], ['C_d · A', `${v.cd} · ${v.frontal_area_m2} m²`], ['C_rr', v.crr], ['wheel radius', `${v.wheel_radius_m} m`], ['max friction torque', `${v.max_friction_torque_Nm.toLocaleString()} N·m`], ['friction lag', `${fb.lag_s} s`]]);
  if ($('tbl-motor')) rows($('tbl-motor'), [['type', m.type], ['peak torque', `${m.peak_torque_Nm} N·m`], ['peak power', `${m.peak_power_W / 1000} kW`], ['max speed', `${m.max_speed_rpm.toLocaleString()} rpm`], ['gear ratio · η_d', `${v.gear_ratio} : 1 · ${v.driveline_eff}`], ['torque lag', `${m.torque_lag_s} s`]]);
  if ($('tbl-batt')) rows($('tbl-batt'), [['cells in series', b.cells_series], ['capacity', `${b.q_nom_Ah} Ah`], ['nominal voltage', `${b.v_nom} V`], ['energy', `${(b.v_nom * b.q_nom_Ah / 1000).toFixed(1)} kWh`], ['R₀ at 25 °C', `${b.R0_25C_ohm} Ω`], ['R₁ · C₁', `${b.R1_ohm} Ω · ${b.C1_F} F`], ['C_th · hA', `${b.C_th_J_per_K / 1000} kJ/K · ${b.hA_W_per_K} W/K`], ['charge limit', `${D.limits.i_chg_max_C} C = ${(D.limits.i_chg_max_C * b.q_nom_Ah).toFixed(0)} A`]]);
}

// K1–K7 matrix of the 13 scored controller papers (Literature review §3): 1 yes, .5 partial, 0 no
function matrix() {
  const svg = $('matrix'); if (!svg) return;
  const P = { B1: [0, 0, 0, 0, 1, 0, 0], B2: [0, 0, 0, 0, 1, 0, 0], B3: [0, 0, 0, 0, 1, 0, 0], B4: [0, 0, 0, 0, 1, 0, 0], B5: [0, 0, .5, 0, 1, 0, 0], B6: [0, 0, 0, 0, 1, 0, 0], B7: [0, 0, 0, 0, 1, 0, 0],
    C1: [0, 1, .5, 0, 0, 0, 1], C2: [0, 0, 0, 0, 0, 0, 1], C3: [0, 0, 0, 0, 0, 0, 0], C4: [0, 0, 0, 0, 0, 0, 0], C5: [.5, 0, 0, 0, 1, 0, 0], C6: [0, 0, 0, 0, 0, 0, 0] };
  const ids = Object.keys(P), x0 = 110, y0 = 50, cw = 118, ch = 36;
  const defs = el('defs', {}, svg), pat = el('pattern', { id: 'mh', width: 10, height: 10, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
  el('line', { x1: 0, y1: 0, x2: 0, y2: 10, stroke: COL.volt, 'stroke-width': 4 }, pat);
  for (let k = 0; k < 7; k++) {
    const zero = ids.every(i => P[i][k] < 1);
    txt(svg, x0 + k * cw + cw / 2, 34, 'K' + (k + 1), { 'text-anchor': 'middle', 'font-family': 'Ubuntu Mono', 'font-weight': 700, fill: zero ? COL.heat : COL.volt, 'font-size': 24 });
    if (zero) el('rect', { x: x0 + k * cw + 4, y: y0 - 6, width: cw - 8, height: ids.length * ch + 66, rx: 10, fill: 'none', stroke: COL.heat, 'stroke-width': 2.5 }, svg);
  }
  ids.forEach((id, r) => {
    txt(svg, x0 - 18, y0 + r * ch + ch / 2 + 8, id, { 'text-anchor': 'end', 'font-family': 'Ubuntu Mono', fill: id[0] === 'C' ? COL.volt : COL.ink2 });
    P[id].forEach((v, k) => el('rect', { x: x0 + k * cw + 14, y: y0 + r * ch + 5, width: cw - 28, height: ch - 10, rx: 5, fill: v === 1 ? COL.volt : v ? 'url(#mh)' : 'transparent', stroke: v ? COL.volt : COL.line2, 'stroke-width': 1.5, opacity: v === 1 ? .95 : 1 }, svg));
  });
  const yS = y0 + ids.length * ch + 40;
  txt(svg, x0 - 18, yS, 'yes', { 'text-anchor': 'end', fill: COL.mute, 'font-size': 20 });
  for (let k = 0; k < 7; k++) { const n = ids.filter(i => P[i][k] === 1).length; txt(svg, x0 + k * cw + cw / 2, yS, n, { 'text-anchor': 'middle', 'font-family': 'Ubuntu Mono', 'font-weight': 700, 'font-size': 28, fill: n ? COL.chalk : COL.heat }); }
}

// Brake blending over one event: illustration simulated from the configured first-order lags
function blend() {
  const svg = $('blendfig'); if (!svg) return;
  const lagM = D.vehicle.motor.torque_lag_s, lagF = D.vehicle.friction_brake.lag_s, dt = .005, T = 7;
  const req = t => t < .4 ? 0 : t < 1 ? 2000 * (t - .4) / .6 : t < 5.6 ? 2000 : t < 6.2 ? 2000 * (6.2 - t) / .6 : 0;
  const lim = t => t < 3.2 ? 1500 : 0;      // regen limit collapses at 3.2 s (e.g. pack hits a limit)
  let rg = 0, fr = 0; const S = [];
  for (let t = 0; t <= T; t += dt) { const rc = Math.min(req(t), lim(t)); rg += (rc - rg) * dt / lagM; const fc = Math.max(0, req(t) - rg); fr += (fc - fr) * dt / lagF; S.push([t, req(t), rg, fr]); }
  const l = 90, r = 20, t0 = 30, b = 60, W = 1000, H = 560, sx = t => l + t / T * (W - l - r), sy = v => H - b - v / 2300 * (H - t0 - b);
  const area = (f, g, fill) => el('path', { d: 'M' + S.map(s => `${sx(s[0])},${sy(g(s))}`).join('L') + 'L' + S.slice().reverse().map(s => `${sx(s[0])},${sy(f(s))}`).join('L') + 'Z', fill }, svg);
  [0, 1000, 2000].forEach(v => { el('line', { x1: l, x2: W - r, y1: sy(v), y2: sy(v), stroke: COL.line }, svg); txt(svg, l - 12, sy(v) + 7, v, { 'text-anchor': 'end', 'font-family': 'Ubuntu Mono', fill: COL.mute }); });
  [0, 1, 2, 3, 4, 5, 6, 7].forEach(v => txt(svg, sx(v), H - b + 32, v + ' s', { 'text-anchor': 'middle', 'font-family': 'Ubuntu Mono', fill: COL.mute }));
  area(s => 0, s => s[2], 'rgba(255,210,63,.75)');
  area(s => s[2], s => s[2] + s[3], 'rgba(255,90,71,.55)');
  el('path', { d: 'M' + S.map(s => `${sx(s[0])},${sy(s[1])}`).join('L'), stroke: COL.chalk, 'stroke-width': 3.5, fill: 'none' }, svg);
  const worst = S.reduce((a, s) => (s[1] - s[2] - s[3]) > (a[1] - a[2] - a[3]) ? s : a);
  el('circle', { cx: sx(worst[0]), cy: sy(worst[1] - 300), r: 46, fill: 'none', stroke: COL.heat, 'stroke-width': 3, 'stroke-dasharray': '6 6' }, svg);
  txt(svg, sx(worst[0]) + 56, sy(worst[1] - 300) - 30, `DEFICIT ${((worst[1] - worst[2] - worst[3]) / worst[1] * 100).toFixed(0)} %`, { fill: COL.heat, 'font-weight': 700 });
  txt(svg, sx(1.3), sy(700), 'regen', { fill: '#04121f', 'font-weight': 700, 'font-size': 26 });
  txt(svg, sx(4.2), sy(1100), 'friction', { fill: COL.chalk, 'font-weight': 700, 'font-size': 26 });
  txt(svg, sx(.45), sy(2150), 'T_req', { fill: COL.chalk, 'font-family': 'Ubuntu Mono' });
  txt(svg, l, H - 6, `illustration simulated from the configured lags (motor ${lagM * 1000} ms, friction ${lagF * 1000} ms), not a logged episode`, { fill: COL.mute, 'font-size': 18 });
}

function qnet() {
  const svg = $('qnetfig'); if (!svg) return;
  const L = [11, 14, 14, 11], X = [80, 360, 640, 900], H = 320;
  const pos = (i, j) => [X[i], 20 + (j + .5) * (H - 40) / L[i]];
  for (let i = 0; i < 3; i++) for (let a = 0; a < L[i]; a++) for (let b = 0; b < L[i + 1]; b++) if ((a * 7 + b * 3) % 4 === 0) { const [x1, y1] = pos(i, a), [x2, y2] = pos(i + 1, b); el('line', { x1, y1, x2, y2, stroke: COL.line2, 'stroke-width': 1, opacity: .6 }, svg); }
  L.forEach((n, i) => { for (let j = 0; j < n; j++) { const [x, y] = pos(i, j); el('circle', { cx: x, cy: y, r: i === 3 && j === 10 ? 11 : 8, fill: i === 0 ? COL.cold : i === 3 ? (j === 10 ? COL.volt : COL.ink2) : COL.panel, stroke: i === 1 || i === 2 ? COL.line2 : 'none', 'stroke-width': 2 }, svg); } });
  txt(svg, X[0], H + 0, '11 state', { 'text-anchor': 'middle', fill: COL.cold, 'font-size': 20 });
  txt(svg, (X[1] + X[2]) / 2, H + 0, '256 → 256 ReLU', { 'text-anchor': 'middle', fill: COL.mute, 'font-size': 20 });
  txt(svg, X[3], H + 0, 'Q(s, u) × 11', { 'text-anchor': 'middle', fill: COL.volt, 'font-size': 20 });
  txt(svg, X[3] + 22, pos(3, 10)[1] + 7, 'argmax', { fill: COL.volt, 'font-size': 18 });
}

// Documented magnitudes (docs/CLARIFICATION_NOTE.md, STATUS.md): log-scale bar pair
function qblow() {
  const svg = $('qblow'); if (!svg) return;
  const l = 120, b = 70, W = 860, H = 520, lg = v => Math.log10(v), sy = v => H - b - lg(v) / lg(2000) * (H - 40 - b);
  [1, 10, 100, 1000].forEach(v => { el('line', { x1: l, x2: W - 30, y1: sy(v), y2: sy(v), stroke: COL.line }, svg); txt(svg, l - 14, sy(v) + 7, v.toLocaleString(), { 'text-anchor': 'end', 'font-family': 'Ubuntu Mono', fill: COL.mute }); });
  const bar = (x, v, c, name, sub) => { el('rect', { x, y: sy(v), width: 200, height: sy(1) - sy(v), rx: 8, fill: c }, svg); txt(svg, x + 100, sy(v) - 16, v.toLocaleString(), { 'text-anchor': 'middle', 'font-family': 'Ubuntu Mono', 'font-weight': 700, 'font-size': 40, fill: COL.chalk }); txt(svg, x + 100, H - b + 34, name, { 'text-anchor': 'middle', fill: c, 'font-weight': 500 }); txt(svg, x + 100, H - b + 60, sub, { 'text-anchor': 'middle', fill: COL.mute, 'font-size': 19 }); };
  bar(220, 1194, COL.heat, 'what the agent believed', 'mean max-Q, before CQL');
  bar(540, 7, COL.cold, 'true return scale', '|r̄| / (1 − γ)');
  txt(svg, l - 100, 28, 'value (log scale)', { fill: COL.mute, 'font-size': 20 });
}

function gap() {
  const svg = $('gapfig'); if (!svg) return;
  // Q-values in one typical braking state, before/after AL (docs/STATUS.md 6 Oct); u = 0.5 … 1.0
  // Only the documented points: before = three logged values; after = the reported range (min, u = 1).
  const W = 860, H = 520, half = (x0, items, lo, hi, c, title) => {
    const l = x0 + 70, w = 330, sy = v => H - 80 - (v - lo) / (hi - lo) * (H - 160);
    txt(svg, l, 40, title, { fill: c, 'font-weight': 700, 'font-size': 24 });
    [lo, hi].forEach(v => txt(svg, l - 10, sy(v) + 7, v, { 'text-anchor': 'end', 'font-family': 'Ubuntu Mono', fill: COL.mute, 'font-size': 19 }));
    const best = items.reduce((b, it, i) => it[1] > items[b][1] ? i : b, 0), bw = w / items.length;
    items.forEach(([lab, v], i) => { const x = l + i * bw; el('rect', { x, y: sy(v), width: bw - 16, height: sy(lo) - sy(v), rx: 5, fill: i === best ? COL.volt : c, opacity: i === best ? 1 : .55 }, svg);
      txt(svg, x + (bw - 16) / 2, sy(v) - 10, v.toFixed(1), { 'text-anchor': 'middle', 'font-family': 'Ubuntu Mono', fill: COL.chalk, 'font-size': 20 });
      txt(svg, x + (bw - 16) / 2, H - 48, lab, { 'text-anchor': 'middle', 'font-family': 'Ubuntu Mono', fill: COL.mute, 'font-size': 17 }); });
  };
  half(0, [['u=0.5', 27.1], ['u=0.6', 25.6], ['u=0.8', 27.2]], 25, 28, COL.mute, 'before: arg-max is noise');
  half(430, [['lowest', 6.6], ['u=1.0', 11.3]], 0, 12, COL.cold, 'after AL: u = 1 on top');
  txt(svg, 40, H - 10, 'documented values from one typical braking state (docs/STATUS.md, 6 Oct)', { fill: COL.mute, 'font-size': 18 });
}

function decomp() {
  const svg = $('decomp'); if (!svg) return;
  const dev = F.dev || {}, a0 = dev['DQN k=0 + AL'] ? dev['DQN k=0 + AL'].return.mean : 85.6, a5 = dev['Dyna k=5 + AL'] ? dev['Dyna k=5 + AL'].return.mean : 81.9, mid = 82.9;
  const items = [['k = 0 · 100k updates', a0, COL.volt], ['k = 0 · 600k real updates', mid, COL.mute], ['k = 5 · 100k real + 500k imagined', a5, COL.cold]];
  const l = 60, W = 1000, H = 520, lo = 78, hi = 87, sy = v => H - 90 - (v - lo) / (hi - lo) * (H - 160);
  [78, 80, 82, 84, 86].forEach(v => { el('line', { x1: l, x2: W - 20, y1: sy(v), y2: sy(v), stroke: COL.line }, svg); txt(svg, l - 10, sy(v) + 7, v, { 'text-anchor': 'end', 'font-family': 'Ubuntu Mono', fill: COL.mute, 'font-size': 19 }); });
  items.forEach(([n, v, c], i) => { const x = l + 60 + i * 300; el('rect', { x, y: sy(v), width: 180, height: sy(lo) - sy(v), rx: 8, fill: c, opacity: .9 }, svg); txt(svg, x + 90, sy(v) - 14, v.toFixed(1), { 'text-anchor': 'middle', 'font-family': 'Ubuntu Mono', 'font-weight': 700, 'font-size': 34, fill: COL.chalk }); txt(svg, x + 90, H - 54, n, { 'text-anchor': 'middle', fill: c, 'font-size': 19 }); });
  const brace = (x, y1, y2, s, c) => { el('path', { d: `M${x} ${y1} h14 V${y2} h-14`, fill: 'none', stroke: c, 'stroke-width': 2.5 }, svg); txt(svg, x + 24, (y1 + y2) / 2 + 8, s, { fill: c, 'font-weight': 700 }); };
  brace(l + 250, sy(a0), sy(mid), `−${(a0 - mid).toFixed(1)} more updates`, COL.heat);
  brace(l + 550, sy(mid), sy(a5), `−${(mid - a5).toFixed(1)} imagination`, COL.cold);
  txt(svg, l, H - 10, 'mean dev return, 3 seeds; the 600k control run is from docs/STATUS.md session 9', { fill: COL.mute, 'font-size': 18 });
}

function gates() {
  const tb = $('gates'); if (!tb) return;
  const G = F.gates, spec = [['one-step R² ΔSOC', '≥ 0.95', 'r2_dSOC', 'r2_dSOC'], ['one-step R² ΔT_b', '≥ 0.95', 'r2_dTb', 'r2_dTb'], ['one-step R² E_rec', '≥ 0.95', 'r2_Erec', 'r2_Erec'], ['20-step SOC MAE', '< 0.005', 'soc_mae_20step', 'soc_mae_20step'], ['20-step T_b MAE', '< 0.5 K', 'tb_mae_20step', 'tb_mae_20step'], ['2σ coverage', '90–98 %', 'calibration_coverage', 'calibration']];
  const find = key => G && G.values ? G.values[key] : null;
  const fmtv = (k, v) => k === 'calibration_coverage' ? (v * 100).toFixed(1) + ' %' : k.startsWith('r2') ? v.toFixed(4) : k.startsWith('tb') ? v.toFixed(4) + ' K' : v.toExponential(1);
  tb.innerHTML = '<tr><th>gate</th><th class="n">threshold</th><th class="n">frozen model</th><th>status</th></tr>' + spec.map(([n, th, key, pk]) => { const v = find(key), ok = G && G.pass ? G.pass[pk] : null; return `<tr><td>${n}</td><td class="n">${th}</td><td class="n">${v == null ? '–' : fmtv(key, v)}</td><td>${ok == null ? '<span class="badge b-pend">–</span>' : ok ? '<span class="badge b-pass">PASS</span>' : '<span class="badge b-miss">FAIL</span>'}</td></tr>`; }).join('');
  if (G && G.pass) { const allPass = Object.values(G.pass).every(Boolean); tb.insertAdjacentHTML('beforeend', `<tr class="me"><td colspan="3">all gates (${G.run})</td><td><span class="badge ${allPass ? 'b-pass' : 'b-miss'}">${allPass ? 'PLANNING ALLOWED' : 'k FORCED TO 0'}</span></td></tr>`); }
}

function kVerdicts() {
  const H2 = document.querySelector('[data-verdict="H2"] .badge'), A = F.agent_label || 'DQN k=0 + AL', T = F.test && F.test[A] ? F.test : null;   // agent rows must exist
  const k6 = document.querySelector('[data-verdict-k="K6"]'), k7 = document.querySelector('[data-verdict-k="K7"]');
  if (T && k6) k6.innerHTML = '<span class="badge b-pass">TESTED</span>';
  if (T && k7 && H2) k7.innerHTML = `<span class="badge ${H2.className.includes('pass') ? 'b-pass">MET' : 'b-miss">NOT MET'}</span>`;
}

window.FIG = { mount() { [tables, matrix, blend, qnet, qblow, gap, decomp, gates, kVerdicts].forEach(f => { try { f(); } catch (e) { console.error(f.name, e); } }); } };
})();
