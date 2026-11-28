// RegenDyna final deck: every chart is SVG computed from window.DECK (configs, replay; ../deck_data.js)
// and window.FINAL (make_figures outputs; final_data.js). Nothing here is a typed-in result.
(() => {
const D = window.DECK, F = window.FINAL || {};
const COL = { volt: '#ffd23f', heat: '#ff5a47', cold: '#45d3ff', chalk: '#eef4fb', ink2: '#b9cbe2', mute: '#7f9cc0', dim: '#4f6f96', line: '#1d3d63', line2: '#2b527f', ok: '#7ee08a' };
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, at = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (parent) parent.appendChild(e); return e; };
const txt = (p, x, y, s, at = {}) => { const t = el('text', { x, y, fill: COL.ink2, 'font-family': 'Ubuntu', 'font-size': 22, ...at }, p); t.textContent = s; return t; };
const interp = (x, xs, ys) => { if (x <= xs[0]) return ys[0]; for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]); return ys[ys.length - 1]; };
const fmt = (v, d = 1) => (v == null || isNaN(v)) ? '–' : Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const rng = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));

// ------------------------------------------------------------- physics from config (eq. 6)
const veh = D.vehicle.vehicle, mot = D.vehicle.motor, L = D.limits, R = D.reward;
const xy = o => [o.x, o.y];
const f_soc = s => interp(s, ...xy(L.f_soc)), f_T = T => interp(T, ...xy(L.f_temp)), f_v = k => interp(k, ...xy(L.f_speed_kmh));
const TmaxMotor = w => Math.min(mot.peak_torque_Nm, mot.peak_power_W / Math.max(w, 1e-9));
function limitParts(v_kmh, soc = 0.5, Tb = 25) {
  const v = v_kmh / 3.6, ww = v / veh.wheel_radius_m, wm = ww * veh.gear_ratio;
  const motor = TmaxMotor(wm) * veh.gear_ratio * veh.driveline_eff;
  const I = L.i_chg_max_C * L.q_nom_Ah * f_soc(soc) * f_T(Tb);
  const batt = ww > 0 ? L.v_nom * I / (ww * L.eta_regen_limit) : Infinity;
  return { motor, batt, total: f_v(v_kmh) * Math.min(motor, batt) };
}
const gT = T => 1 + Math.max(0, (R.g_cold_ref_C - T) / R.g_cold_span) + Math.max(0, (T - R.g_hot_ref_C) / R.g_hot_span);
const stress = (c, T) => R.stress_weight * gT(T) * Math.max(0, c - R.stress_c0) ** 2;

// ------------------------------------------------------------- axes kit
function frame(svg, { x0, x1, y0, y1, l = 110, r = 30, t = 20, b = 70, xt, yt, xl, yl, xf = v => v, yf = v => v }) {
  const W = svg.viewBox.baseVal.width, H = svg.viewBox.baseVal.height;
  const sx = v => l + (v - x0) / (x1 - x0) * (W - l - r), sy = v => H - b - (v - y0) / (y1 - y0) * (H - t - b);
  const g = el('g', {}, svg);
  (yt || []).forEach(v => { el('line', { x1: l, x2: W - r, y1: sy(v), y2: sy(v), stroke: COL.line, 'stroke-width': 1 }, g); txt(g, l - 14, sy(v) + 7, yf(v), { 'text-anchor': 'end', 'font-family': 'Ubuntu Mono', fill: COL.mute }); });
  (xt || []).forEach(v => { el('line', { x1: sx(v), x2: sx(v), y1: H - b, y2: H - b + 8, stroke: COL.line2 }, g); txt(g, sx(v), H - b + 34, xf(v), { 'text-anchor': 'middle', 'font-family': 'Ubuntu Mono', fill: COL.mute }); });
  el('line', { x1: l, x2: W - r, y1: H - b, y2: H - b, stroke: COL.line2, 'stroke-width': 2 }, g);
  if (xl) txt(g, W - r, H - 8, xl, { 'text-anchor': 'end', fill: COL.mute, 'font-size': 20 });
  if (yl) txt(g, l - 100, t - 2 + 2, yl, { fill: COL.mute, 'font-size': 20 });
  return { sx, sy, W, H, l, r, t, b };
}
const pathD = pts => pts.filter(p => isFinite(p[1])).map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('');
function line(svg, pts, at) { const p = el('path', { d: pathD(pts), fill: 'none', 'stroke-width': 4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', class: 'ln', ...at }, svg); try { p.style.setProperty('--len', Math.ceil(p.getTotalLength())); } catch (e) { } return p; }
const label = (svg, x, y, s, c, at = {}) => txt(svg, x, y, s, { fill: c, 'font-weight': 500, 'font-size': 24, ...at });

// ------------------------------------------------------------- charts
const C = {};

C.limits = svg => {
  svg.classList.add('draw');
  const f = frame(svg, { x0: 0, x1: 160, y0: 0, y1: 2600, xt: [0, 20, 40, 60, 80, 100, 120, 140, 160], yt: [0, 500, 1000, 1500, 2000, 2500], xl: 'vehicle speed  km/h', yl: 'wheel torque  N·m', yf: v => v.toLocaleString() });
  const vs = rng(0.5, 160, 320);
  const P = vs.map(v => [v, limitParts(v)]);
  const area = [[f.sx(0), f.sy(0)], ...P.map(([v, p]) => [f.sx(v), f.sy(p.total)]), [f.sx(160), f.sy(0)]];
  el('path', { d: pathD(area) + 'Z', fill: 'rgba(255,210,63,.12)' }, svg);
  el('rect', { x: f.sx(0), y: f.t, width: f.sx(15) - f.sx(0), height: f.sy(0) - f.t, fill: 'url(#hatch)', opacity: .7 }, svg);
  line(svg, P.map(([v, p]) => [f.sx(v), f.sy(Math.min(p.motor, 2600))]), { stroke: COL.chalk, 'stroke-width': 3, 'stroke-dasharray': '' });
  line(svg, P.filter(([v, p]) => p.batt < 2600).map(([v, p]) => [f.sx(v), f.sy(p.batt)]), { stroke: COL.cold, 'stroke-width': 3 });
  line(svg, P.map(([v, p]) => [f.sx(v), f.sy(p.total)]), { stroke: COL.volt, 'stroke-width': 6 });
  const p50 = limitParts(50).total;
  el('circle', { cx: f.sx(50), cy: f.sy(p50), r: 9, fill: COL.volt }, svg);
  label(svg, f.sx(50) + 22, f.sy(p50) + 40, `${Math.round(p50).toLocaleString()} N·m at 50 km/h ≈ ${(p50 / (veh.wheel_radius_m * veh.curb_mass_kg * veh.g_m_s2)).toFixed(2)} g`, COL.volt);
  label(svg, f.sx(96), f.sy(limitParts(96).motor) - 18, '① motor · T_max(ω)·G·η_d', COL.chalk);
  label(svg, f.sx(158), f.sy(limitParts(150).batt) + 52, '② battery · V·I_chg,max / (ω_w·η_rg)', COL.cold, { 'text-anchor': 'end' });
  label(svg, f.sx(1), f.t + 30, '④ fade', COL.mute, { 'font-size': 20 });
};

C.derate = svg => {
  svg.classList.add('draw');
  const W = svg.viewBox.baseVal.width, H = svg.viewBox.baseVal.height;
  const half = (x, w, build) => { const g = el('svg', { x, y: 0, width: w, height: H, viewBox: `0 0 ${w} ${H}` }, svg); build(g); };
  half(0, W / 2 - 10, g => {
    const f = frame(g, { x0: 0, x1: 1, y0: 0, y1: 1.1, xt: [0, .25, .5, .75, .9, 1], yt: [0, .5, 1], xf: v => (v * 100) + '%', xl: 'SOC', yl: 'f_SOC', l: 80 });
    el('rect', { x: f.sx(.9), y: f.t, width: f.sx(1) - f.sx(.9), height: f.sy(0) - f.t, fill: 'rgba(255,90,71,.12)' }, g);
    line(g, rng(0, 1, 200).map(s => [f.sx(s), f.sy(f_soc(s))]), { stroke: COL.volt, 'stroke-width': 5 });
    label(g, f.sx(.9) - 10, f.t + 40, 'full → no room', COL.heat, { 'text-anchor': 'end' });
  });
  half(W / 2 + 10, W / 2 - 10, g => {
    const f = frame(g, { x0: -10, x1: 60, y0: 0, y1: 1.1, xt: [-10, 0, 15, 25, 40, 50, 60], yt: [0, .5, 1], xf: v => v + '°', xl: 'battery T_b  °C', yl: 'f_T', l: 80 });
    el('rect', { x: f.sx(-10), y: f.t, width: f.sx(15) - f.sx(-10), height: f.sy(0) - f.t, fill: 'rgba(69,211,255,.1)' }, g);
    el('rect', { x: f.sx(40), y: f.t, width: f.sx(60) - f.sx(40), height: f.sy(0) - f.t, fill: 'rgba(255,90,71,.12)' }, g);
    line(g, rng(-10, 60, 300).map(T => [f.sx(T), f.sy(f_T(T))]), { stroke: COL.volt, 'stroke-width': 5 });
    label(g, f.sx(-8), f.t + 40, 'cold: Li plating', COL.cold);
    label(g, f.sx(58), f.t + 40, 'hot: ageing', COL.heat, { 'text-anchor': 'end' });
  });
};

C.stress = svg => {
  svg.classList.add('draw');
  const f = frame(svg, { x0: 0, x1: 2, y0: 0, y1: 4, xt: [0, .5, 1, 1.5, 2], yt: [0, 1, 2, 3, 4], xf: v => v + ' C', xl: 'mean charge rate c̄', yl: 'penalty / s' });
  el('line', { x1: f.sx(.5), x2: f.sx(.5), y1: f.t, y2: f.sy(0), stroke: COL.mute, 'stroke-dasharray': '6 8' }, svg);
  label(svg, f.sx(.5) - 12, f.t + 26, 'free below 0.5 C', COL.mute, { 'text-anchor': 'end', 'font-size': 20 });
  [[5, COL.cold], [25, COL.volt], [45, COL.heat]].forEach(([T, c]) => {
    line(svg, rng(0, 2, 200).map(x => [f.sx(x), f.sy(Math.min(stress(x, T), 4.2))]), { stroke: c, 'stroke-width': 4 });
    const xe = Math.min(2, .5 + Math.sqrt(4 / gT(T)));
    label(svg, f.sx(xe) - 8, f.sy(Math.min(stress(xe, T), 4)) - 12, `${T} °C · g = ${gT(T).toFixed(2)}`, c, { 'text-anchor': 'end', 'font-size': 21 });
  });
};

C.heat = svg => {      // step response of the lumped thermal model at a constant 1 C charge
  svg.classList.add('draw');
  const b = D.vehicle.battery, I = b.q_nom_Ah, R0 = b.R0_25C_ohm, Q = I * I * R0, tau = b.C_th_J_per_K / b.hA_W_per_K, dTinf = Q / b.hA_W_per_K;
  const f = frame(svg, { x0: 0, x1: 300, y0: 0, y1: 45, xt: [0, 60, 120, 180, 240, 300], yt: [0, 10, 20, 30, 40], xf: v => v + ' min', yf: v => '+' + v, xl: 'time at a steady 1 C', yl: 'ΔT_b  K' });
  line(svg, rng(0, 300, 200).map(m => [f.sx(m), f.sy(dTinf * (1 - Math.exp(-m * 60 / tau)))]), { stroke: COL.heat, 'stroke-width': 5 });
  el('line', { x1: f.sx(0), x2: f.sx(300), y1: f.sy(dTinf), y2: f.sy(dTinf), stroke: COL.heat, 'stroke-dasharray': '4 8', opacity: .6 }, svg);
  label(svg, f.sx(300), f.sy(dTinf) - 12, `settles +${dTinf.toFixed(0)} K above air`, COL.heat, { 'text-anchor': 'end' });
  el('line', { x1: f.sx(tau / 60), x2: f.sx(tau / 60), y1: f.sy(0), y2: f.sy(dTinf * (1 - 1 / Math.E)), stroke: COL.mute, 'stroke-dasharray': '4 6' }, svg);
  label(svg, f.sx(tau / 60) + 12, f.sy(6), `τ = C_th/hA = ${(tau / 60).toFixed(0)} min`, COL.ink2);
};

// ---- results
const SHORT = { 'Dyna k=5 eq + AL': 'k=5 eq', 'Dyna k=5 + AL': 'k=5 PRD' };
const shortName = (k, name) => SHORT[k] || name.split(' · ')[0];
const POL = [['B1 max-regen', 'B1 · always max regen', COL.chalk], ['B3 myopic', 'B3 · best this second', COL.cold], ['DQN k=0 + AL', 'Agent · DQN k=0 + AL', COL.volt], ['Dyna k=5 eq + AL', 'Dyna k=5 · equal budget', COL.volt], ['Dyna k=5 + AL', 'Dyna k=5 · PRD budget', COL.volt], ['B2 rule-based', 'B2 · production rule', COL.mute], ['B0 friction', 'B0 · friction only', COL.heat]];
const agentLabel = () => F.agent_label || 'DQN k=0 + AL';

function bars(svg, set, metric, { max, fmtv = v => fmt(v, 1), unit = '' } = {}) {
  svg.classList.add('grow');
  const W = svg.viewBox.baseVal.width, H = svg.viewBox.baseVal.height, rows = POL.filter(p => set[p[0]]);
  const l = 430, r = 150, rowH = H / rows.length, m = max ?? Math.max(...rows.map(p => set[p[0]][metric].mean)) * 1.05;
  const sx = v => l + Math.max(0, v) / m * (W - l - r);
  rows.forEach(([k, name, c], i) => {
    const y = i * rowH + rowH * .18, h = rowH * .64, v = set[k][metric].mean, isA = k === agentLabel();
    txt(svg, l - 22, y + h / 2 + 9, name, { 'text-anchor': 'end', fill: isA ? COL.volt : COL.ink2, 'font-size': 27, 'font-weight': isA ? 700 : 400 });
    const bar = el('rect', { x: l, y, width: Math.max(2, sx(v) - l), height: h, rx: 6, fill: c, opacity: k.startsWith('Dyna') ? .45 : (isA ? 1 : .82), class: 'bar' }, svg);
    bar.style.animationDelay = (i * 0.08) + 's';
    txt(svg, sx(v) + 16, y + h / 2 + 11, fmtv(v) + unit, { fill: COL.chalk, 'font-family': 'Ubuntu Mono', 'font-size': 30, 'font-weight': 700 });
  });
}
C.devbars = svg => F.dev ? bars(svg, F.dev, 'return', { max: 100 }) : pend(svg, 'dev_metrics.csv');
C.testbars = svg => F.test ? bars(svg, F.test, 'return') : pend(svg, 'test_metrics.csv: T1–T5 run once with the frozen policy');

C.tradeoff = svg => {   // eta_rec vs degradation proxy D, per policy (dev or test)
  const set = (svg.dataset.set === 'test' ? F.test : F.dev); if (!set) return pend(svg, 'metrics');
  const regen = POL.filter(p => set[p[0]] && set[p[0]].eta_rec && set[p[0]].eta_rec.mean > .3), off = POL.filter(p => set[p[0]] && !regen.includes(p));
  const Ds = regen.map(p => set[p[0]].degradation_D.mean), Es = regen.map(p => set[p[0]].eta_rec.mean);
  const x0 = Math.floor(Math.min(...Ds)), x1 = Math.ceil(Math.max(...Ds)) + 1, y0 = Math.floor(Math.min(...Es) * 10) / 10 - .05, y1 = Math.min(1, Math.ceil(Math.max(...Es) * 10) / 10 + .05);
  const f = frame(svg, { x0, x1, y0, y1, xt: rng(x0, x1, x1 - x0 + 1).map(Math.round), yt: rng(y0 + .05, y1 - .05, Math.round((y1 - y0 - .1) * 10) + 1), yf: v => (v * 100).toFixed(0) + '%', xl: 'degradation proxy D  (lower is better) →', yl: 'η_rec', t: 50 });
  off.forEach(([k, name, c], j) => txt(svg, f.l + 14, f.H - f.b - 18 - 30 * j, `${name.split(' · ')[0]} off chart: η_rec ${(set[k].eta_rec.mean * 100).toFixed(0)} %, D ${set[k].degradation_D.mean.toFixed(1)}`, { fill: c, 'font-size': 20 }));
  const pts = regen.map(([k, name, c]) => ({ k, name, c, X: f.sx(set[k].degradation_D.mean), Y: f.sy(set[k].eta_rec.mean) }));
  pts.forEach(p => el('circle', { cx: p.X, cy: p.Y, r: p.k === agentLabel() ? 14 : 10, fill: p.c, stroke: '#04121f', 'stroke-width': 3, opacity: p.k.startsWith('Dyna') ? .55 : 1 }, svg));
  let last = -1e9;   // stack labels top-down so none overlap; a leader line joins a moved label to its point
  [...pts].sort((a, b) => a.Y - b.Y).forEach(p => {
    const ly = Math.max(p.Y + 8, last + 28); last = ly;
    if (ly - p.Y > 18) el('line', { x1: p.X + 10, y1: p.Y, x2: p.X + 34, y2: ly - 7, stroke: p.c, 'stroke-width': 1.5, opacity: .7 }, svg);
    txt(svg, p.X + 38, ly, shortName(p.k, p.name), { fill: p.c, 'font-size': 22, 'font-weight': p.k === agentLabel() ? 700 : 500 });
  });
};

C.perscen = svg => {    // return minus B1, per dev scenario
  if (!F.dev) return pend(svg, 'dev_metrics.csv');
  const ref = F.dev['B1 max-regen'].by_scenario, ids = Object.keys(ref);
  const series = [['B3 myopic', COL.cold], [agentLabel(), COL.volt], ['B2 rule-based', COL.mute]];
  const f = frame(svg, { x0: -0.5, x1: ids.length - .5, y0: -40, y1: 10, xt: ids.map((_, i) => i).filter(i => i % 2 === 0), xf: i => ids[i], yt: [-40, -30, -20, -10, 0, 10], yf: v => (v > 0 ? '+' : '') + v, xl: 'dev scenario', yl: 'return − B1' });
  el('line', { x1: f.sx(-.5), x2: f.sx(ids.length - .5), y1: f.sy(0), y2: f.sy(0), stroke: COL.chalk, 'stroke-width': 2, opacity: .6 }, svg);
  series.forEach(([k, c], j) => {
    const s = F.dev[k]; if (!s) return;
    ids.forEach((id, i) => { const d = s.by_scenario[id] - ref[id]; el('circle', { cx: f.sx(i) + (j - 1) * 11, cy: f.sy(Math.max(-40, d)), r: 7, fill: c, opacity: .92 }, svg); });
  });
  series.forEach(([k, c], j) => label(svg, f.W - f.r - 10, f.t + 26 + j * 30, k === agentLabel() ? 'agent' : k.split(' ')[0], c, { 'text-anchor': 'end', 'font-size': 22 }));
};

C.replay = svg => {
  const rp = D.replay; if (!rp) return pend(svg, 'replay logs');
  svg.classList.add('draw');
  const W = svg.viewBox.baseVal.width, H = svg.viewBox.baseVal.height, t0 = rp.t[0], t1 = rp.t[rp.t.length - 1];
  const band = (y, h, y0, y1, yt, yl, build) => {
    const g = el('svg', { x: 0, y, width: W, height: h, viewBox: `0 0 ${W} ${h}` }, svg);
    const f = frame(g, { x0: t0, x1: t1, y0, y1, yt, yl, xt: y + h >= H - 1 ? rng(t0, t1, 7).map(Math.round) : [], xf: v => (v - t0).toFixed(0) + ' s', t: 34, b: y + h >= H - 1 ? 60 : 16, l: 120 });
    build(g, f);
  };
  const h3 = H / 3;
  band(0, h3, 0, Math.max(...rp.v_kmh) * 1.1, [0, 40, 80], 'speed km/h · braking', (g, f) => {
    const mx = Math.max(...rp.T_req);
    rp.t.forEach((t, i) => { if (rp.T_req[i] > 0) el('rect', { x: f.sx(t), y: f.sy(0) - rp.T_req[i] / mx * (f.sy(0) - f.t) * .6, width: Math.max(1.5, f.sx(rp.t[1]) - f.sx(rp.t[0])), height: rp.T_req[i] / mx * (f.sy(0) - f.t) * .6, fill: COL.heat, opacity: .28 }, g); });
    line(g, rp.t.map((t, i) => [f.sx(t), f.sy(rp.v_kmh[i])]), { stroke: COL.chalk, 'stroke-width': 3 });
  });
  band(h3, h3, 0, 1.1, [0, .5, 1], 'regen share u', (g, f) => {
    const step = a => { const p = []; rp.t.forEach((t, i) => { if (i) p.push([f.sx(t), f.sy(a[i - 1])]); p.push([f.sx(t), f.sy(a[i])]); }); return p; };
    line(g, step(rp.u_B1), { stroke: COL.chalk, 'stroke-width': 3, opacity: .55 });
    line(g, step(rp.u_B3), { stroke: COL.cold, 'stroke-width': 3, opacity: .8 });
    line(g, step(rp.u_agent), { stroke: COL.volt, 'stroke-width': 5 });
  });
  band(2 * h3, h3, 0, Math.max(...rp.E_B1) * 1.15, [0, 50, 100], 'recovered Wh (cum.)', (g, f) => {
    [['E_B1', COL.chalk, 'B1'], ['E_B3', COL.cold, 'B3'], ['E_agent', COL.volt, 'agent']].forEach(([k, c, n], j) => {
      line(g, rp.t.map((t, i) => [f.sx(t), f.sy(rp[k][i])]), { stroke: c, 'stroke-width': k === 'E_agent' ? 5 : 3 });
      label(g, f.sx(t1) - 8, f.sy(rp[k][rp[k].length - 1]) - 12 + (j === 1 ? 30 : 0) - (j === 0 ? 4 : 0), `${n} ${rp[k][rp[k].length - 1].toFixed(0)} Wh`, c, { 'text-anchor': 'end', 'font-size': 22 });
    });
  });
};

C.e2 = svg => {   // H1: return vs real-episode budget, k=0 vs k=5 (+ equal-budget k=5 at the top budget)
  const E = svg.dataset.set === 'test' ? F.e2_test : F.e2;
  if (!E) return pend(svg, svg.dataset.set === 'test' ? 'e2_test_metrics.csv: every E2 arm on T1–T5' : 'e2_metrics.csv: E2 data-budget grid');
  svg.classList.add('draw');
  const bs = [...new Set(E.map(r => r.budget))].sort((a, b) => a - b);
  const vals = E.flatMap(r => r.seeds), lo = Math.floor(Math.min(...vals) / 10) * 10 - 10, hi = Math.ceil(Math.max(...vals) / 10) * 10 + 5;
  const ix = b => bs.indexOf(b);
  const f = frame(svg, { x0: -.3, x1: bs.length - .7, y0: lo, y1: hi, xt: bs.map((_, i) => i), xf: i => bs[i] + ' eps', yt: rng(lo, hi - 5, 5).map(Math.round), xl: 'real Round-0 episodes used', yl: svg.dataset.set === 'test' ? 'test return' : 'dev return' });
  [[0, COL.mute, 'k = 0 (no planning)'], [5, COL.volt, 'k = 5 (planning)']].forEach(([k, c, n], j) => {
    const rs = E.filter(r => r.k === k && !r.equal_budget).sort((a, b) => a.budget - b.budget);
    rs.forEach(r => { r.seeds.forEach(s => el('circle', { cx: f.sx(ix(r.budget)) + (j ? 10 : -10), cy: f.sy(s), r: 5, fill: c, opacity: .45 }, svg)); el('line', { x1: f.sx(ix(r.budget)) + (j ? 10 : -10), x2: f.sx(ix(r.budget)) + (j ? 10 : -10), y1: f.sy(r.mean - r.sd), y2: f.sy(r.mean + r.sd), stroke: c, 'stroke-width': 3 }, svg); });
    line(svg, rs.map(r => [f.sx(ix(r.budget)) + (j ? 10 : -10), f.sy(r.mean)]), { stroke: c, 'stroke-width': 5 });
    rs.forEach(r => { const off = !!(k && r.k_eff && r.k_eff.some(v => v === 0)); el('circle', { cx: f.sx(ix(r.budget)) + (j ? 10 : -10), cy: f.sy(r.mean), r: 10, fill: off ? '#04121f' : c, stroke: c, 'stroke-width': 3 }, svg);
      if (off) txt(svg, f.sx(ix(r.budget)), f.sy(r.mean) + 56, `gates off ${r.k_eff.filter(v => v === 0).length}/${r.k_eff.length}`, { fill: c, 'font-size': 18, 'text-anchor': 'middle' }); });
    label(svg, f.l + 20, f.t + 30 + 32 * j, n, c);
  });
  E.filter(r => r.equal_budget).forEach(r => {
    const X = f.sx(ix(r.budget)) + 30, Y = f.sy(r.mean);
    el('rect', { x: X - 9, y: Y - 9, width: 18, height: 18, fill: COL.cold, transform: `rotate(45 ${X} ${Y})` }, svg);
    label(svg, X - 20, Y - 22, `k = 5, equal update budget: ${fmt(r.mean)}`, COL.cold, { 'text-anchor': 'end', 'font-size': 21 });
  });
};


C.story = svg => {   // full held-out episode (T3 or T4): grade, SOC, u per policy, cumulative Wh gap
  const TR = window.TESTREPLAY, key = svg.dataset.case, rp = TR && TR[key];
  if (!rp) return pend(svg, 'test_replay.js: full ' + key + ' episode at 1 Hz (agent seed 0, B1, B3)');
  svg.classList.add('draw');
  const W = svg.viewBox.baseVal.width, H = svg.viewBox.baseVal.height, t0 = rp.t[0], t1 = rp.t[rp.t.length - 1];
  const pols = [['B1', COL.chalk, .5, 3], ['B3', COL.cold, .8, 3], ['agent', COL.volt, 1, 4.5]].concat(rp.E_agent_s1 ? [['agent_s1', COL.volt, .9, 3]] : []);
  const dash = k => k === 'agent_s1' ? { 'stroke-dasharray': '8 6' } : {};
  const has = k => Array.isArray(rp[k]) && rp[k].length === rp.t.length;
  const bands = [];
  bands.push(['speed km/h · brake', 0, Math.max(...rp.v_kmh) * 1.1, (g, f) => {
    const mx = Math.max(...rp.T_req) || 1;
    rp.t.forEach((t, i) => { if (rp.T_req[i] > 0) el('rect', { x: f.sx(t), y: f.sy(0) - rp.T_req[i] / mx * (f.sy(0) - f.t) * .55, width: Math.max(1, f.sx(rp.t[1]) - f.sx(rp.t[0])), height: rp.T_req[i] / mx * (f.sy(0) - f.t) * .55, fill: COL.heat, opacity: .25 }, g); });
    line(g, rp.t.map((t, i) => [f.sx(t), f.sy(rp.v_kmh[i])]), { stroke: COL.chalk, 'stroke-width': 2.5 });
    if (has('grade')) { const gm = Math.max(...rp.grade.map(Math.abs)) || 1; line(g, rp.t.map((t, i) => [f.sx(t), f.sy(0) - (f.sy(0) - f.t) * (.5 + rp.grade[i] / gm * .45)]), { stroke: COL.mute, 'stroke-width': 2, 'stroke-dasharray': '6 6' }); }
  }]);
  if (pols.every(p => has('soc_' + p[0]))) bands.push(['SOC', Math.min(...rp.soc_B1, ...rp.soc_agent) - .01, Math.max(...rp.soc_B1, ...rp.soc_agent, .91) + .01, (g, f) => {
    el('line', { x1: f.sx(t0), x2: f.sx(t1), y1: f.sy(.9), y2: f.sy(.9), stroke: COL.heat, 'stroke-dasharray': '6 6' }, g);
    label(g, f.sx(t0) + 8, f.sy(.9) - 8, 'f_SOC knee 0.90', COL.heat, { 'font-size': 18 });
    pols.forEach(([k, c, a, w]) => line(g, rp.t.map((t, i) => [f.sx(t), f.sy(rp['soc_' + k][i])]), { stroke: c, 'stroke-width': w, opacity: a, ...dash(k) }));
  }]);
  bands.push(['regen share u', 0, 1.1, (g, f) => pols.forEach(([k, c, a, w]) => has('u_' + k) && line(g, rp.t.map((t, i) => [f.sx(t), f.sy(rp['u_' + k][i])]), { stroke: c, 'stroke-width': w - 1, opacity: a, ...dash(k) }))]);
  bands.push(['recovered Wh', 0, Math.max(...rp.E_B1, ...rp.E_agent) * 1.08, (g, f) => pols.forEach(([k, c, a, w], j) => {
    line(g, rp.t.map((t, i) => [f.sx(t), f.sy(rp['E_' + k][i])]), { stroke: c, 'stroke-width': w, opacity: a, ...dash(k) });
    const e = rp['E_' + k][rp.t.length - 1], nm = { agent: 'agent s0', agent_s1: 'agent s1' }[k] || k;
    label(g, f.sx(t0) + 10 + 230 * (j % 2), f.t + 26 + 24 * Math.floor(j / 2), `${nm} ${fmt(e, 0)} Wh`, c, { 'font-size': 19 });
  })]);
  const bh = H / bands.length;
  bands.forEach(([yl, y0, y1, build], i) => {
    const last = i === bands.length - 1, g = el('svg', { x: 0, y: i * bh, width: W, height: bh, viewBox: `0 0 ${W} ${bh}` }, svg);
    const span = y1 - y0, yf = v => span < 2 ? v.toFixed(2) : Math.round(v).toLocaleString();
    const f = frame(g, { x0: t0, x1: t1, y0, y1, yt: [y0, (y0 + y1) / 2, y1], yf, xt: last ? rng(t0, t1, 6).map(Math.round) : [], xf: v => Math.round((v - t0) / 60) + ' min', t: 34, b: last ? 56 : 12, l: 120 });
    txt(g, f.l + 6, 20, yl, { fill: COL.mute, 'font-size': 19, 'font-weight': 500 });
    build(g, f);
  });
};

function pend(svg, what) {
  const W = svg.viewBox.baseVal.width, H = svg.viewBox.baseVal.height;
  el('rect', { x: 2, y: 2, width: W - 4, height: H - 4, rx: 16, fill: 'url(#hatch)', stroke: COL.line2, 'stroke-width': 2, 'stroke-dasharray': '10 8' }, svg);
  txt(svg, W / 2, H / 2 - 8, 'PENDING', { 'text-anchor': 'middle', 'font-family': 'Ubuntu Mono', 'font-weight': 700, 'font-size': 28, fill: COL.ink2, 'letter-spacing': 4 });
  txt(svg, W / 2, H / 2 + 30, 'awaiting ' + what, { 'text-anchor': 'middle', fill: COL.mute, 'font-size': 22 });
}

// ------------------------------------------------------------- data-bound text / tables
const B = {};
const get = (set, pol, k) => set && set[pol] && set[pol][k] ? set[pol][k].mean : null;
B.dev = (e) => { const [pol, k, d, mul] = e.dataset.bind.split('|').slice(1); const v = get(F.dev, pol === 'AGENT' ? agentLabel() : pol, k); e.textContent = v == null ? '–' : fmt(v * (+mul || 1), +d || 0); };
B.test = (e) => { const [pol, k, d, mul] = e.dataset.bind.split('|').slice(1); const v = get(F.test, pol === 'AGENT' ? agentLabel() : pol, k); e.textContent = v == null ? '–' : fmt(v * (+mul || 1), +d || 0); };
B.built = e => { e.textContent = F.built_utc || '–'; };

function metricTable(e, set, scope) {
  if (!set) { e.outerHTML = `<div class="pending"><b>PENDING</b>awaiting ${scope}</div>`; return; }
  const cols = [['return', 'return', 1, 1], ['eta_rec', 'η_rec', 1, 100, '%'], ['E_rec_Wh', 'E_rec Wh', 0, 1], ['degradation_D', 'D proxy', 1, 1], ['peak_c_chg', 'peak C', 2, 1], ['max_T_b', 'max T_b °C', 1, 1], ['deficit_gt5_share', 'deficit>5 %', 1, 100, '%'], ['max_deficit', 'max deficit', 1, 100, '%'], ['mean_du', 'mean |Δu|', 3, 1]];
  let h = '<table class="t dense"><tr><th>controller</th>' + cols.map(c => `<th class="n"${/[ηΔ]/.test(c[1]) ? ' style="text-transform:none"' : ''}>${c[1]}</th>`).join('') + '</tr>';
  POL.forEach(([k, name]) => { const m = set[k]; if (!m) return; h += `<tr class="${k === agentLabel() ? 'me' : ''}"><td>${name}</td>` + cols.map(([c, , d, mul, u]) => `<td class="n">${m[c] ? fmt(m[c].mean * mul, d) + (u || '') : '–'}</td>`).join('') + '</tr>'; });
  e.innerHTML = h + '</table>';
}

// Test-set table: one row per T, return per controller (from by_scenario keys)
function testGrid(e) {
  if (!F.test) { e.innerHTML = '<div class="pending"><b>PENDING</b>awaiting T1–T5 Simulink run (frozen policy + B0–B3, run once)</div>'; return; }
  const ts = Object.keys(F.test[POL.find(p => F.test[p[0]])[0]].by_scenario);
  let h = '<table class="t"><tr><th>test</th>' + POL.filter(p => F.test[p[0]]).map(p => `<th class="n">${shortName(p[0], p[1])}</th>`).join('') + '</tr>';
  ts.forEach(t => { const best = Math.max(...POL.filter(p => F.test[p[0]]).map(p => F.test[p[0]].by_scenario[t])); h += `<tr><td>${t}</td>` + POL.filter(p => F.test[p[0]]).map(p => { const v = F.test[p[0]].by_scenario[t]; return `<td class="n" style="${v === best ? 'color:var(--volt);font-weight:700' : ''}">${fmt(v, 1)}</td>`; }).join('') + '</tr>'; });
  e.innerHTML = h + '</table>';
}

// Hypothesis verdicts: computed from data with the PRD's stated thresholds; pending when data is absent.
function verdicts() {
  const A = agentLabel(), T = F.test, out = {};
  const E = F.e2_test || F.e2, on = F.e2_test ? 'test' : 'dev (test pending)';
  if (E) {
    const at = (b, k) => (E.find(r => r.budget === b && r.k === k && !r.equal_budget) || {}).mean;
    const offNote = () => [20, 40].map(b => { const r = E.find(r => r.budget === b && r.k === 5 && !r.equal_budget); const n = r && r.k_eff ? r.k_eff.filter(v => v === 0).length : 0; return n ? ` · at ${b} eps the world-model gates switched planning off in ${n}/${r.k_eff.length} seeds` : ''; }).join('');
    const gain = [20, 40].map(b => at(b, 5) != null && at(b, 0) ? (at(b, 5) - at(b, 0)) / Math.abs(at(b, 0)) : null);
    out.H1 = gain.some(g => g == null) ? ['pend', 'needs budgets 20 and 40'] : (gain.every(g => g >= .10) ? ['pass', `on ${on}: +${(gain[0] * 100).toFixed(0)} % / +${(gain[1] * 100).toFixed(0)} % at 20 / 40 eps`] : ['miss', `on ${on}: k=5 vs k=0 ${gain[0] >= 0 ? '+' : ''}${(gain[0] * 100).toFixed(1)} % at 20 eps, ${gain[1] >= 0 ? '+' : ''}${(gain[1] * 100).toFixed(1)} % at 40 eps (need ≥ +10 %)` + offNote()]);
    if (!F.e2_test && out.H1[0] !== 'pend') out.H1[0] = 'pend';
  } else out.H1 = ['pend', 'E2 grid running'];
  if (T && T[A] && T['B3 myopic']) {
    const a = T[A], b3 = T['B3 myopic'], tk = Object.keys(a.by_scenario), t3 = tk.find(k => /T3/.test(k)), t4 = tk.find(k => /T4/.test(k));
    const overall = a.return.mean >= b3.return.mean, s3 = t3 && a.by_scenario[t3] > b3.by_scenario[t3], s4 = t4 && a.by_scenario[t4] > b3.by_scenario[t4];
    out.H2 = [overall && s3 && s4 ? 'pass' : 'miss', `overall ${fmt(a.return.mean)} vs ${fmt(b3.return.mean)} · T3 ${s3 ? '>' : '≤'} B3 · T4 ${s4 ? '>' : '≤'} B3`];
    const b1 = T['B1 max-regen'];
    if (b1) { const dD = 1 - a.degradation_D.mean / b1.degradation_D.mean, dEta = (b1.eta_rec.mean - a.eta_rec.mean) * 100; out.H3 = [dD >= .15 && dEta <= 5 ? 'pass' : 'miss', `D ${dD >= 0 ? '−' : '+'}${Math.abs(dD * 100).toFixed(1)} % vs B1 (need −15 %) · η_rec −${dEta.toFixed(1)} pp (need ≤ 5)`]; }
    out.H4 = [a.deficit_gt5_share.mean < .005 && a.max_deficit.mean < .15 ? 'pass' : 'miss', `deficit > 5 % on ${(a.deficit_gt5_share.mean * 100).toFixed(1)} % of braking steps (need < 0.5 %) · worst case ${(a.max_deficit.mean * 100).toFixed(1)} % (need < 15 %) · B0 friction-only: ${T['B0 friction'] ? (T['B0 friction'].deficit_gt5_share.mean * 100).toFixed(1) + ' %' : '–'}`];
  }
  ['H2', 'H3', 'H4'].forEach(h => out[h] = out[h] || ['pend', 'held-out T1–T5 run']);
  return out;
}

// ------------------------------------------------------------- mount
function mount() {
  document.querySelectorAll('svg[data-chart]').forEach(svg => {
    const defs = el('defs', {}, svg), p = el('pattern', { id: 'hatch', width: 14, height: 14, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
    el('line', { x1: 0, y1: 0, x2: 0, y2: 14, stroke: COL.line2, 'stroke-width': 3 }, p);
    try { C[svg.dataset.chart](svg); } catch (err) { console.error('chart', svg.dataset.chart, err); pend(svg, 'chart error: ' + err.message); }
  });
  document.querySelectorAll('[data-bind]').forEach(e => { const k = e.dataset.bind.split('|')[0]; B[k] && B[k](e); });
  document.querySelectorAll('[data-table="dev"]').forEach(e => metricTable(e, F.dev, 'dev_metrics.csv'));
  document.querySelectorAll('[data-table="test"]').forEach(e => metricTable(e, F.test, 'T1–T5 run'));
  document.querySelectorAll('[data-table="testgrid"]').forEach(testGrid);
  const V = verdicts();
  document.querySelectorAll('[data-verdict]').forEach(e => {
    const [s, why] = V[e.dataset.verdict];
    e.querySelector('.badge').className = 'badge b-' + s; e.querySelector('.badge').textContent = { pass: 'MET', miss: 'MISSED', pend: 'PENDING' }[s];
    e.querySelector('.why').textContent = why;
  });
  // restart chart draw animations whenever a slide is entered
  if (window.Reveal) Reveal.on('slidechanged', ev => ev.currentSlide.querySelectorAll('svg.draw, svg.grow rect.bar').forEach(n => { n.style.animation = 'none'; void n.getBBox(); n.style.animation = ''; }));
}
window.RD = { mount, limitParts, stress, gT };
})();
