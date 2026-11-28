// RegenDyna v6 · Clean Static Data-Driven SVG Diagrams & Charts (Zero Animation, Zero Jargon)
// Every chart is drawn once at load time from window.DECK, window.FINAL, and window.TESTREPLAY.
(() => {
const D = window.DECK || {}, F = window.FINAL || {}, TR = window.TESTREPLAY || {};
const dev = F.dev || {}, test = F.test || {}, e2 = F.e2 || [], e2t = F.e2_test || [];
const V = D.vehicle.vehicle, M = D.vehicle.motor, B = D.vehicle.battery, L = D.limits, R = D.reward;

const COL = {
  ink: '#141413', ink2: '#3d3b37', mute: '#757168', line: '#dcd6c8', bg: '#f6f4ef', surf: '#ffffff',
  green: '#0b6e4f', greenBg: '#e6f3ee',
  red: '#c83e1d', redBg: '#faeae5',
  blue: '#185a8a', blueBg: '#e7eff6',
  amber: '#b36b00', amberBg: '#f9f1e1'
};

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, at = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in at) e.setAttribute(k, at[k]);
  if (parent) parent.appendChild(e);
  return e;
};
const txt = (p, x, y, s, at = {}) => {
  const t = el('text', { x, y, fill: COL.ink2, 'font-family': 'Ubuntu, sans-serif', 'font-size': 22, ...at }, p);
  t.textContent = s;
  return t;
};
const fmt = (v, d = 1) => (v == null || isNaN(v)) ? '–' : Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const interp = (x, xs, ys) => {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
  return ys[ys.length - 1];
};
const rng = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
const pathD = pts => pts.filter(p => isFinite(p[1])).map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('');

// Across-seed std helper
function seedSd(set, pol) {
  if (!set || !set[pol] || !set[pol].by_seed) return 0;
  const vs = Object.values(set[pol].by_seed);
  if (vs.length < 2) return 0;
  const m = vs.reduce((a, b) => a + b, 0) / vs.length;
  return Math.sqrt(vs.reduce((a, v) => a + (v - m) ** 2, 0) / (vs.length - 1));
}

// Physics helpers from config
const f_soc = s => interp(s, L.f_soc.x, L.f_soc.y);
const f_T = T => interp(T, L.f_temp.x, L.f_temp.y);
const f_v = k => interp(k, L.f_speed_kmh.x, L.f_speed_kmh.y);
const TmaxMotor = w => Math.min(M.peak_torque_Nm, M.peak_power_W / Math.max(w, 1e-9));
function limitParts(v_kmh, soc = 0.5, Tb = 25) {
  const v = v_kmh / 3.6, ww = v / V.wheel_radius_m, wm = ww * V.gear_ratio;
  const motor = TmaxMotor(wm) * V.gear_ratio * V.driveline_eff;
  const I = L.i_chg_max_C * L.q_nom_Ah * f_soc(soc) * f_T(Tb);
  const batt = ww > 0 ? L.v_nom * I / (ww * L.eta_regen_limit) : Infinity;
  return { motor, batt, total: f_v(v_kmh) * Math.min(motor, batt) };
}

function axes(svg, { x0, x1, y0, y1, l = 110, r = 40, t = 30, b = 75, xt, yt, xl, yl, xf = v => v, yf = v => v }) {
  const W = svg.viewBox.baseVal.width, H = svg.viewBox.baseVal.height;
  const sx = v => l + (v - x0) / (x1 - x0) * (W - l - r);
  const sy = v => H - b - (v - y0) / (y1 - y0) * (H - t - b);
  const g = el('g', {}, svg);
  (yt || []).forEach(v => {
    el('line', { x1: l, x2: W - r, y1: sy(v), y2: sy(v), stroke: COL.line, 'stroke-width': 1.5 }, g);
    txt(g, l - 14, sy(v) + 7, yf(v), { 'text-anchor': 'end', 'font-family': 'Ubuntu Mono, monospace', 'font-size': 20, fill: COL.mute });
  });
  (xt || []).forEach(v => {
    el('line', { x1: sx(v), x2: sx(v), y1: H - b, y2: H - b + 10, stroke: COL.ink2, 'stroke-width': 1.5 }, g);
    txt(g, sx(v), H - b + 36, xf(v), { 'text-anchor': 'middle', 'font-family': 'Ubuntu Mono, monospace', 'font-size': 20, fill: COL.mute });
  });
  el('line', { x1: l, x2: W - r, y1: H - b, y2: H - b, stroke: COL.ink, 'stroke-width': 2 }, g);
  el('line', { x1: l, x2: l, y1: t, y2: H - b, stroke: COL.ink, 'stroke-width': 2 }, g);
  if (xl) txt(g, (l + W - r) / 2, H - 10, xl, { 'text-anchor': 'middle', fill: COL.ink2, 'font-size': 22, 'font-weight': 700 });
  if (yl) txt(g, l, t - 12, yl, { fill: COL.ink2, 'font-size': 21, 'font-weight': 700 });
  return { sx, sy, W, H, l, r, t, b };
}

const CHARTS = {};

// 1. Literature matrix (13 papers × 7 criteria)
CHARTS.matrix = svg => {
  const ROWS = {
    B1: 'NNNSYNN', B2: 'NNNSYNN', B3: 'NNNSYNN', B4: 'NNNSYNN', B5: 'NNPSYNN', B6: 'NNNSYNN', B7: 'NNNSYNN',
    C1: 'NYPNNNY', C2: 'NNNNNNY', C3: 'NNNNNNN', C4: 'NNNSNNN', C5: 'PNNSYNN', C6: 'NNNNNNN'
  };
  const KLAB = ['K1 Temp', 'K2 Stress', 'K3 Ahead', 'K4 Budget', 'K5 Safe', 'K6 Unseen', 'K7 vs 1-Step'];
  const x0 = 110, y0 = 60, cw = 128, ch = 36;
  KLAB.forEach((k, j) => {
    const empty = [0, 2, 3, 5].includes(j);
    txt(svg, x0 + j * cw + cw / 2, y0 - 16, k, { 'text-anchor': 'middle', 'font-weight': 700, 'font-size': 19, fill: empty ? COL.red : COL.ink });
  });
  Object.entries(ROWS).forEach(([id, s], i) => {
    const y = y0 + i * ch + (id[0] === 'C' ? 12 : 0);
    txt(svg, x0 - 16, y + 25, id, { 'text-anchor': 'end', 'font-family': 'Ubuntu Mono, monospace', 'font-weight': 700, 'font-size': 20, fill: id[0] === 'C' ? COL.green : COL.mute });
    [...s].forEach((c, j) => {
      const cx = x0 + j * cw + 6, cy = y + 4, w = cw - 12, h = ch - 8;
      const fill = c === 'Y' ? COL.green : (c === 'P' ? COL.amberBg : (c === 'S' ? '#ece8de' : '#faf8f3'));
      const stroke = c === 'Y' ? COL.green : (c === 'P' ? COL.amber : COL.line);
      el('rect', { x: cx, y: cy, width: w, height: h, rx: 4, fill, stroke, 'stroke-width': 1.5 }, svg);
      const lab = c === 'Y' ? 'YES' : (c === 'P' ? 'PART' : (c === 'S' ? '—' : 'NO'));
      const tcol = c === 'Y' ? '#ffffff' : (c === 'P' ? COL.amber : COL.mute);
      txt(svg, cx + w / 2, cy + 21, lab, { 'text-anchor': 'middle', 'font-family': 'Ubuntu Mono, monospace', 'font-size': 15, 'font-weight': 700, fill: tcol });
    });
  });
  const yb = y0 + 13 * ch + 18;
  [0, 1, 0, 0, 8, 0, 2].forEach((n, j) => {
    const empty = [0, 2, 3, 5].includes(j);
    if (empty) el('rect', { x: x0 + j * cw + 2, y: y0 - 42, width: cw - 4, height: yb - y0 + 82, rx: 6, fill: 'none', stroke: COL.red, 'stroke-width': 3 }, svg);
    txt(svg, x0 + j * cw + cw / 2, yb + 26, `${n} / 13 Yes`, { 'text-anchor': 'middle', 'font-family': 'Ubuntu Mono, monospace', 'font-size': 18, 'font-weight': 700, fill: empty ? COL.red : COL.ink2 });
  });
};

// 2. Physical Regen Limits (Speed vs Wheel Torque)
CHARTS.limits = svg => {
  const f = axes(svg, {
    x0: 0, x1: 160, y0: 0, y1: 2600,
    xt: [0, 20, 40, 60, 80, 100, 120, 140, 160],
    yt: [0, 500, 1000, 1500, 2000, 2500],
    xl: 'Car Speed (km/h)', yl: 'Braking Torque at the Wheel (N·m)',
    yf: v => v.toLocaleString()
  });
  const vs = rng(0.5, 160, 320);
  const P = vs.map(v => [v, limitParts(v)]);
  const area = [[f.sx(0), f.sy(0)], ...P.map(([v, p]) => [f.sx(v), f.sy(p.total)]), [f.sx(160), f.sy(0)]];
  el('path', { d: pathD(area) + 'Z', fill: COL.greenBg }, svg);
  el('path', { d: pathD(P.map(([v, p]) => [f.sx(v), f.sy(Math.min(p.motor, 2600))])), fill: 'none', stroke: COL.ink2, 'stroke-width': 3, 'stroke-dasharray': '8 6' }, svg);
  el('path', { d: pathD(P.filter(([, p]) => p.batt < 2600).map(([v, p]) => [f.sx(v), f.sy(p.batt)])), fill: 'none', stroke: COL.blue, 'stroke-width': 3.5, 'stroke-dasharray': '4 4' }, svg);
  el('path', { d: pathD(P.map(([v, p]) => [f.sx(v), f.sy(p.total)])), fill: 'none', stroke: COL.green, 'stroke-width': 6 }, svg);

  const p50 = limitParts(50).total;
  el('circle', { cx: f.sx(50), cy: f.sy(p50), r: 9, fill: COL.green }, svg);
  txt(svg, f.sx(52), f.sy(p50) - 16, `At 50 km/h: 1,580 N·m (0.32 g gentle stop)`, { fill: COL.green, 'font-weight': 700, 'font-size': 22 });
  txt(svg, f.sx(95), f.sy(limitParts(95).motor) - 16, '① Motor limit (2,183 N·m flat, then 110 kW)', { fill: COL.ink2, 'font-weight': 700, 'font-size': 20 });
  txt(svg, f.sx(85), f.sy(limitParts(85).batt) + 38, '② Battery current limit (max 170 A charge)', { fill: COL.blue, 'font-weight': 700, 'font-size': 20 });
  txt(svg, f.sx(60), f.sy(420), 'GREEN REGION = What electric braking can handle', { fill: COL.green, 'font-weight': 700, 'font-size': 22 });
};

// 3. Derating curves (Full, Cold, Hot battery)
CHARTS.derate = svg => {
  const W = svg.viewBox.baseVal.width, H = svg.viewBox.baseVal.height;
  const g1 = el('svg', { x: 0, y: 0, width: W / 2 - 15, height: H, viewBox: `0 0 ${W / 2 - 15} ${H}` }, svg);
  const f1 = axes(g1, { x0: 0, x1: 100, y0: 0, y1: 110, xt: [0, 25, 50, 75, 90, 100], yt: [0, 50, 100], xf: v => v + '%', yf: v => v + '%', xl: 'Battery Charge Level (SOC)', yl: 'Allowed Electric Braking (%)', l: 90 });
  el('rect', { x: f1.sx(90), y: f1.t, width: f1.sx(100) - f1.sx(90), height: f1.sy(0) - f1.t, fill: COL.redBg }, g1);
  el('path', { d: pathD(rng(0, 100, 200).map(s => [f1.sx(s), f1.sy(f_soc(s / 100) * 100)])), fill: 'none', stroke: COL.green, 'stroke-width': 5.5 }, g1);
  txt(g1, f1.sx(88), f1.sy(45), 'Above 90% full → shuts off by 98%', { 'text-anchor': 'end', fill: COL.red, 'font-weight': 700, 'font-size': 21 });

  const g2 = el('svg', { x: W / 2 + 15, y: 0, width: W / 2 - 15, height: H, viewBox: `0 0 ${W / 2 - 15} ${H}` }, svg);
  const f2 = axes(g2, { x0: -10, x1: 60, y0: 0, y1: 110, xt: [-10, 0, 15, 25, 40, 50, 60], yt: [0, 50, 100], xf: v => v + '°C', yf: v => v + '%', xl: 'Battery Temperature (°C)', yl: 'Allowed Electric Braking (%)', l: 90 });
  el('rect', { x: f2.sx(-10), y: f2.t, width: f2.sx(15) - f2.sx(-10), height: f2.sy(0) - f2.t, fill: COL.blueBg }, g2);
  el('rect', { x: f2.sx(40), y: f2.t, width: f2.sx(60) - f2.sx(40), height: f2.sy(0) - f2.t, fill: COL.redBg }, g2);
  el('path', { d: pathD(rng(-10, 60, 240).map(T => [f2.sx(T), f2.sy(f_T(T) * 100)])), fill: 'none', stroke: COL.green, 'stroke-width': 5.5 }, g2);
  txt(g2, f2.sx(2), f2.sy(85), 'Too Cold (<15°C)', { fill: COL.blue, 'font-weight': 700, 'font-size': 20 });
  txt(g2, f2.sx(58), f2.sy(85), 'Too Hot (>40°C)', { 'text-anchor': 'end', fill: COL.red, 'font-weight': 700, 'font-size': 20 });
};

// 4. Horizontal Bar Leaderboard (Dev or Test)
function drawLeaderboard(svg, isTest) {
  const set = isTest ? test : dev;
  const e2Eq = e2.find(r => r.budget === 120 && r.k === 5 && r.equal_budget) || { mean: 85.08, sd: 0.83 };
  const rows = [
    ['B1 max-regen', 'B1 · Always 100% Motor (Ideal Reference)', COL.ink2, false],
    ['B3 myopic', 'B3 · Best Choice for This Second Only', COL.ink2, false],
    ['Dyna k=5 eq + AL', 'Our AI + Equal-Practice Budget (100k steps)', COL.blue, true],
    ['DQN k=0 + AL', 'Our Frozen AI Controller (100k steps)', COL.green, true],
    ['Dyna k=5 + AL', 'Our AI + Over-Trained Schedule (600k steps)', COL.amber, false],
    ['B2 rule-based', 'B2 · Standard Production Car Rule', COL.red, false],
    ['B0 friction', 'B0 · Mechanical Friction Pads Only', COL.mute, false]
  ];
  const W = svg.viewBox.baseVal.width, H = svg.viewBox.baseVal.height;
  const l = 470, r = 340, rowH = (H - 30) / rows.length, maxV = 105;
  const sx = v => l + Math.max(0, v) / maxV * (W - l - r);

  el('line', { x1: l, x2: l, y1: 10, y2: H - 20, stroke: COL.ink, 'stroke-width': 2 }, svg);
  rows.forEach(([k, label, col, bold], i) => {
    const y = 14 + i * rowH, bh = rowH * 0.62;
    let v = 0, sd = 0, eta = 0;
    if (!isTest && k === 'Dyna k=5 eq + AL') {
      v = e2Eq.mean; sd = e2Eq.sd; eta = 84.8;
    } else if (set[k]) {
      v = set[k].return.mean;
      sd = seedSd(set, k);
      eta = (set[k].eta_rec ? set[k].eta_rec.mean * 100 : 0);
    }
    txt(svg, l - 18, y + bh / 2 + 8, label, { 'text-anchor': 'end', fill: bold ? col : COL.ink2, 'font-size': 21, 'font-weight': bold ? 700 : 500 });
    const bw = Math.max(4, sx(v) - l);
    el('rect', { x: l, y, width: bw, height: bh, rx: 6, fill: col, opacity: bold ? 1 : 0.25, stroke: col, 'stroke-width': 2 }, svg);
    const valStr = `${fmt(v, 1)}${sd > 0.05 ? ' ± ' + fmt(sd, 1) : ''}  (${fmt(eta, 1)}% saved)`;
    txt(svg, l + bw + 14, y + bh / 2 + 8, valStr, { fill: bold ? col : COL.ink, 'font-family': 'Ubuntu Mono, monospace', 'font-size': 20, 'font-weight': 700 });
  });
}
CHARTS.devbars = svg => drawLeaderboard(svg, false);
CHARTS.testbars = svg => drawLeaderboard(svg, true);

// 5. Replay Chart (T3 Ghat Descent or T4 Hot Pack, 3 clean bands)
function drawCleanReplay(svg, key) {
  const rp = TR[key];
  if (!rp) return;
  const W = svg.viewBox.baseVal.width, H = svg.viewBox.baseVal.height;
  const t0 = rp.t[0], t1 = rp.t[rp.t.length - 1], bh = H / 3;

  // Band 1: Battery State (SOC for T3, Temperature for T4)
  const g1 = el('svg', { x: 0, y: 0, width: W, height: bh, viewBox: `0 0 ${W} ${bh}` }, svg);
  if (key === 'T3') {
    const f1 = axes(g1, { x0: t0, x1: t1, y0: 84, y1: 92, xt: [], yt: [85, 88, 90, 92], yf: v => v + '%', yl: '1. Battery Charge Level (crosses 90% limit at minute 12)', l: 100, t: 36, b: 20 });
    el('line', { x1: f1.sx(t0), x2: f1.sx(t1), y1: f1.sy(90), y2: f1.sy(90), stroke: COL.red, 'stroke-width': 2.5, 'stroke-dasharray': '8 6' }, g1);
    txt(g1, f1.sx(t1) - 10, f1.sy(90) - 8, '90% Full-Battery Cut-back Line', { 'text-anchor': 'end', fill: COL.red, 'font-size': 18, 'font-weight': 700 });
    el('path', { d: pathD(rp.t.map((t, i) => [f1.sx(t), f1.sy(rp.soc_agent[i] * 100)])), fill: 'none', stroke: COL.green, 'stroke-width': 4.5 }, g1);
    if (rp.soc_agent_s1) el('path', { d: pathD(rp.t.map((t, i) => [f1.sx(t), f1.sy(rp.soc_agent_s1[i] * 100)])), fill: 'none', stroke: COL.amber, 'stroke-width': 3, 'stroke-dasharray': '8 6' }, g1);
  } else {
    const tbAg = rp.Tb_agent || rp.T_b_agent;
    const f1 = axes(g1, { x0: t0, x1: t1, y0: 43.8, y1: 46.0, xt: [], yt: [44, 45, 46], yf: v => v + '°C', yl: '1. Battery Temperature (crosses 45°C heat limit at minute 3)', l: 100, t: 36, b: 20 });
    el('line', { x1: f1.sx(t0), x2: f1.sx(t1), y1: f1.sy(45), y2: f1.sy(45), stroke: COL.red, 'stroke-width': 2.5, 'stroke-dasharray': '8 6' }, g1);
    txt(g1, f1.sx(t0) + 14, f1.sy(45) - 10, '45°C Over-Temperature Penalty Line', { 'text-anchor': 'start', fill: COL.red, 'font-size': 18, 'font-weight': 700 });
    el('path', { d: pathD(rp.t.map((t, i) => [f1.sx(t), f1.sy(tbAg[i])])), fill: 'none', stroke: COL.red, 'stroke-width': 4.5 }, g1);
  }

  // Band 2: Motor Share Knob u
  const g2 = el('svg', { x: 0, y: bh, width: W, height: bh, viewBox: `0 0 ${W} ${bh}` }, svg);
  const f2 = axes(g2, { x0: t0, x1: t1, y0: 0, y1: 1.1, xt: [], yt: [0, 0.5, 1.0], yf: v => Math.round(v * 100) + '%', yl: '2. Motor Share Chosen by Our Controller (Knob u)', l: 100, t: 36, b: 20 });
  if (rp.u_dyna_eq) el('path', { d: pathD(rp.t.map((t, i) => [f2.sx(t), f2.sy(rp.u_dyna_eq[i])])), fill: 'none', stroke: COL.blue, 'stroke-width': 3 }, g2);
  if (rp.u_agent_s1 && key === 'T3') el('path', { d: pathD(rp.t.map((t, i) => [f2.sx(t), f2.sy(rp.u_agent_s1[i])])), fill: 'none', stroke: COL.amber, 'stroke-width': 2.5, 'stroke-dasharray': '7 5' }, g2);
  el('path', { d: pathD(rp.t.map((t, i) => [f2.sx(t), f2.sy(rp.u_agent[i])])), fill: 'none', stroke: COL.green, 'stroke-width': 3.5 }, g2);

  // Band 3: Cumulative Saved Energy (Wh)
  const g3 = el('svg', { x: 0, y: 2 * bh, width: W, height: bh, viewBox: `0 0 ${W} ${bh}` }, svg);
  const emax = Math.max(...rp.E_B1) * 1.12;
  const f3 = axes(g3, { x0: t0, x1: t1, y0: 0, y1: emax, xt: rng(t0, t1, 6).map(Math.round), xf: v => Math.round(v / 60) + ' min', yt: [0, Math.round(emax / 2 / 100) * 100, Math.round(emax / 100) * 100], yf: v => v + ' Wh', xl: 'Drive Time (minutes)', yl: '3. Total Braking Energy Saved in Battery (Wh)', l: 100, t: 36, b: 64 });
  el('path', { d: pathD(rp.t.map((t, i) => [f3.sx(t), f3.sy(rp.E_B3[i])])), fill: 'none', stroke: COL.ink2, 'stroke-width': 2.5, 'stroke-dasharray': '6 5' }, g3);
  if (rp.E_dyna_eq) el('path', { d: pathD(rp.t.map((t, i) => [f3.sx(t), f3.sy(rp.E_dyna_eq[i])])), fill: 'none', stroke: COL.blue, 'stroke-width': 3.5 }, g3);
  if (rp.E_agent_s1 && key === 'T3') el('path', { d: pathD(rp.t.map((t, i) => [f3.sx(t), f3.sy(rp.E_agent_s1[i])])), fill: 'none', stroke: COL.amber, 'stroke-width': 2.5, 'stroke-dasharray': '7 5' }, g3);
  el('path', { d: pathD(rp.t.map((t, i) => [f3.sx(t), f3.sy(rp.E_agent[i])])), fill: 'none', stroke: COL.green, 'stroke-width': 4.5 }, g3);
}
CHARTS.t3 = svg => drawCleanReplay(svg, 'T3');
CHARTS.t4 = svg => drawCleanReplay(svg, 'T4');

// 6. E2 Data-Budget Curve (20, 40, 80, 120 real drives)
CHARTS.e2 = svg => {
  const f = axes(svg, {
    x0: 10, x1: 130, y0: 65, y1: 100,
    xt: [20, 40, 80, 120],
    yt: [65, 70, 75, 80, 85, 90, 95, 100],
    xf: v => v + ' drives',
    xl: 'Number of Real Recorded Drives Used for Training',
    yl: 'Final Test Score (Average across T1–T5)'
  });
  el('line', { x1: f.sx(10), x2: f.sx(130), y1: f.sy(98.06), y2: f.sy(98.06), stroke: COL.ink2, 'stroke-width': 2, 'stroke-dasharray': '8 6' }, svg);
  txt(svg, f.sx(128), f.sy(98.06) - 10, 'B3 One-Second Ideal Reference (98.1)', { 'text-anchor': 'end', fill: COL.ink2, 'font-size': 19, 'font-weight': 700 });
  el('line', { x1: f.sx(10), x2: f.sx(130), y1: f.sy(78.61), y2: f.sy(78.61), stroke: COL.red, 'stroke-width': 2, 'stroke-dasharray': '8 6' }, svg);
  txt(svg, f.sx(128), f.sy(78.61) + 24, 'B2 Standard Production Rule (78.6)', { 'text-anchor': 'end', fill: COL.red, 'font-size': 19, 'font-weight': 700 });

  const k0 = e2t.filter(r => r.k === 0 && !r.equal_budget).sort((a, b) => a.budget - b.budget);
  const k5 = e2t.filter(r => r.k === 5 && !r.equal_budget).sort((a, b) => a.budget - b.budget);
  const eq = e2t.find(r => r.equal_budget);

  // Over-trained k=5 curve
  el('path', { d: pathD(k5.map(r => [f.sx(r.budget), f.sy(r.mean)])), fill: 'none', stroke: COL.amber, 'stroke-width': 3.5, 'stroke-dasharray': '8 6' }, svg);
  k5.forEach(r => {
    const gated = r.k_eff && r.k_eff.every(v => v === 0);
    el('circle', { cx: f.sx(r.budget), cy: f.sy(r.mean), r: 10, fill: gated ? '#ffffff' : COL.amber, stroke: gated ? COL.red : COL.amber, 'stroke-width': 3.5 }, svg);
    txt(svg, f.sx(r.budget) + 14, f.sy(r.mean) + 24, fmt(r.mean, 1), { fill: gated ? COL.red : COL.amber, 'font-weight': 700, 'font-size': 21 });
    if (gated) txt(svg, f.sx(r.budget), f.sy(r.mean) + 50, 'Safety Gate Shut Off Practice', { 'text-anchor': 'middle', fill: COL.red, 'font-size': 18, 'font-weight': 700 });
  });

  // Real-drives-only k=0 curve
  el('path', { d: pathD(k0.map(r => [f.sx(r.budget), f.sy(r.mean)])), fill: 'none', stroke: COL.green, 'stroke-width': 5.5 }, svg);
  k0.forEach(r => {
    el('circle', { cx: f.sx(r.budget), cy: f.sy(r.mean), r: 10, fill: COL.green }, svg);
    txt(svg, f.sx(r.budget) - 14, f.sy(r.mean) - 16, fmt(r.mean, 1), { 'text-anchor': 'end', fill: COL.green, 'font-weight': 700, 'font-size': 22 });
  });

  // Equal-budget diamond at 120 drives
  if (eq) {
    const X = f.sx(120), Y = f.sy(eq.mean);
    el('polygon', { points: `${X},${Y - 14} ${X + 14},${Y} ${X},${Y + 14} ${X - 14},${Y}`, fill: COL.blue }, svg);
    txt(svg, X - 20, Y - 8, `★ Fair-Budget Imagined Practice: ${fmt(eq.mean, 1)} ± ${fmt(eq.sd, 1)}`, { 'text-anchor': 'end', fill: COL.blue, 'font-weight': 700, 'font-size': 23 });
  }
};

function mount() {
  document.querySelectorAll('svg[data-chart]').forEach(svg => {
    const fn = CHARTS[svg.dataset.chart];
    if (fn) fn(svg);
  });
  const slides = document.querySelectorAll('.slides > section');
  slides.forEach((s, i) => {
    const pg = s.querySelector('.foot .pg');
    if (pg) pg.textContent = `${s.dataset.part ? s.dataset.part + '  ·  ' : ''}${i + 1} / ${slides.length}`;
  });
}

window.V6 = { mount };
})();
