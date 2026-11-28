// RegenDyna deck: drawing helpers. Every physical number comes from window.DECK (deck_data.js,
// generated from config/ and reports/ by build_data.py). Charts are drawn from the same equations
// as python/regen/limits.py and reward.py, so the slides can't drift from the model.
(() => {
const D = window.DECK, V = D.vehicle.vehicle, M = D.vehicle.motor, B = D.vehicle.battery, L = D.limits, R = D.reward;
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
};
const txt = (parent, x, y, s, cls = '', extra = {}) => { const t = el('text', { x, y, class: cls, ...extra }, parent); t.textContent = s; return t; };
const fmt = (x, d = 0) => x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const interp = (xs, ys, x) => {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
  return ys[ys.length - 1];
};

// ---------- physics, straight from config ----------
const kmh = v => v / 3.6;
const Tmax = w => Math.min(M.peak_torque_Nm, M.peak_power_W / Math.max(w, 1e-9));
const Ichg = L.i_chg_max_C * L.q_nom_Ah;
const regen = (vkmh, soc = 0.5, T = 25) => {           // eq. 6, wheel-side N·m
  const v = kmh(vkmh), ww = v / V.wheel_radius_m, wm = ww * V.gear_ratio;
  const motor = Tmax(wm) * V.gear_ratio * V.driveline_eff;
  const I = Ichg * interp(L.f_soc.x, L.f_soc.y, soc) * interp(L.f_temp.x, L.f_temp.y, T);
  const batt = L.v_nom * I / (Math.max(ww, 1e-9) * L.eta_regen_limit);
  return { motor, batt, lim: interp(L.f_speed_kmh.x, L.f_speed_kmh.y, vkmh) * Math.min(motor, batt) };
};
const gT = T => 1 + Math.max(0, (R.g_cold_ref_C - T) / R.g_cold_span) + Math.max(0, (T - R.g_hot_ref_C) / R.g_hot_span);
const v60 = kmh(60), m = V.curb_mass_kg, g = V.g_m_s2;
const ghat = { km: 12, grade: 0.07 };
const dh = ghat.km * 1000 * ghat.grade;
const C = {
  drag60: 0.5 * V.air_density_kg_m3 * V.cd * V.frontal_area_m2 * v60 ** 2,
  roll: V.crr * m * g,
  grade7: m * g * Math.sin(Math.atan(ghat.grade)),
  weight: m * g / 1000,
  ke60: 0.5 * m * v60 ** 2 / 3600,
  dh, ghatKWh: m * g * dh / 3.6e6,
  packKWh: B.v_nom * B.q_nom_Ah / 1000,
  wheelT: M.peak_torque_Nm * V.gear_ratio * V.driveline_eff,
  ww60: v60 / V.wheel_radius_m, wm60: v60 / V.wheel_radius_m * V.gear_ratio,
  baseW: M.peak_power_W / M.peak_torque_Nm,
  Ichg, Pchg: L.v_nom * Ichg / 1000,
  batt50: regen(50).batt,
  tau: B.R1_ohm * B.C1_F,
  heat1C: B.q_nom_Ah ** 2 * B.R0_25C_ohm,
};
C.baseKmh = C.baseW / V.gear_ratio * V.wheel_radius_m * 3.6;
C.decel50 = Math.min(regen(50).motor, C.batt50) / V.wheel_radius_m / m / g;
C.packShare = C.ghatKWh / C.packKWh * 100;
C.stops = C.ghatKWh * 1000 / C.ke60;
C.dTmin = C.heat1C / B.C_th_J_per_K * 60;
C.dTss = C.heat1C / B.hA_W_per_K;
const dev = D.dev, AG = dev['DQN k=0 + AL'];
const CALC = {
  drag60: fmt(C.drag60) + ' N', roll: fmt(C.roll) + ' N', grade7: fmt(C.grade7) + ' N', weight: fmt(C.weight, 1) + ' kN',
  ke60: fmt(C.ke60) + ' Wh', dh: fmt(C.dh) + ' m', ghatKWh: fmt(C.ghatKWh, 1) + ' kWh', packKWh: fmt(C.packKWh) + ' kWh',
  packShare: fmt(C.packShare) + ' %', stops: fmt(C.stops), wheelT: fmt(C.wheelT) + ' N·m', ww60: fmt(C.ww60) + ' rad/s',
  wm60: fmt(C.wm60) + ' rad/s', baseKmh: fmt(C.baseKmh) + ' km/h', Ichg: fmt(C.Ichg) + ' A', Pchg: fmt(C.Pchg) + ' kW',
  batt50: fmt(C.batt50) + ' N·m', decel50: fmt(C.decel50, 2) + ' g', tau: fmt(C.tau) + ' s', heat1C: fmt(C.heat1C / 1000, 1) + ' kW',
  dTmin: fmt(C.dTmin, 1) + ' °C/min', dTss: fmt(C.dTss) + ' K', mass: fmt(m) + ' kg', R0: B.R0_25C_ohm + ' Ω',
  R1: B.R1_ohm + ' Ω', C1: fmt(B.C1_F) + ' F', cells: B.cells_series, vnom: fmt(B.v_nom) + ' V', qnom: fmt(B.q_nom_Ah) + ' Ah',
  Cth: fmt(B.C_th_J_per_K / 1000) + ' kJ/K', hA: B.hA_W_per_K + ' W/K', G: V.gear_ratio, eta: V.driveline_eff,
  Tpk: M.peak_torque_Nm + ' N·m', Ppk: fmt(M.peak_power_W / 1000) + ' kW', fricLag: D.vehicle.friction_brake.lag_s + ' s',
  motLag: M.torque_lag_s + ' s', agent: fmt(AG.return, 1), eta_ag: fmt(AG.eta_rec * 100) + ' %',
  b1: fmt(dev['B1 max-regen'].return, 1), b2: fmt(dev['B2 rule-based'].return, 1), b3: fmt(dev['B3 myopic'].return, 1),
  k5: fmt(dev['Dyna k=5 + AL'].return, 1),
};

// ---------- drawing primitives ----------
function gearPath(n, r, holes = 0, hole = 0) {
  const p = 2 * Math.PI / n, a = Math.max(6, r * p * 0.3), ro = r + a, rr = r - a * 1.15;
  const P = (rad, t) => `${(rad * Math.cos(t)).toFixed(2)},${(rad * Math.sin(t)).toFixed(2)}`;
  let d = `M${P(rr, -0.27 * p)}`;
  for (let i = 0; i < n; i++) {
    const t = i * p;
    d += `L${P(ro, t - 0.13 * p)}L${P(ro, t + 0.13 * p)}L${P(rr, t + 0.27 * p)}A${rr},${rr} 0 0 1 ${P(rr, t + 0.73 * p)}`;
  }
  d += 'Z';
  const circ = (cx, cy, rad) => `M${(cx + rad).toFixed(2)},${cy.toFixed(2)}a${rad},${rad} 0 1 0 ${-2 * rad},0a${rad},${rad} 0 1 0 ${2 * rad},0Z`;
  if (hole) d += circ(0, 0, hole);
  for (let i = 0; i < holes; i++) { const t = i * 2 * Math.PI / holes, rm = (rr + hole) / 2; d += circ(rm * Math.cos(t), rm * Math.sin(t), (rr - hole) * 0.26); }
  return d;
}
// <path data-gear="teeth,r,holes,hole">
function gears(root) {
  root.querySelectorAll('[data-gear]').forEach(e => {
    const [n, r, h, hole] = e.dataset.gear.split(',').map(Number);
    e.setAttribute('d', gearPath(n, r, h || 0, hole || 0));
    e.setAttribute('fill-rule', 'evenodd');
  });
}
// <g data-ring="count,radius,dotR"> — bolt circles, drilled holes
function rings(root) {
  root.querySelectorAll('[data-ring]').forEach(g => {
    const [n, rad, r] = g.dataset.ring.split(',').map(Number);
    for (let i = 0; i < n; i++) { const t = i * 2 * Math.PI / n - Math.PI / 2; el('circle', { cx: rad * Math.cos(t), cy: rad * Math.sin(t), r, class: g.dataset.cls || 'ln-thin fill-ground' }, g); }
  });
}

// Simple x/y frame. Returns scale functions.
function axes(svg, o) {
  const { x0, y0, w, h, xr, yr } = o;
  const X = v => x0 + (v - xr[0]) / (xr[1] - xr[0]) * w, Y = v => y0 + h - (v - yr[0]) / (yr[1] - yr[0]) * h;
  const g = el('g', {}, svg);
  (o.yt || []).forEach(v => { el('line', { x1: x0, x2: x0 + w, y1: Y(v), y2: Y(v), class: 'ln-dim' }, g); txt(g, x0 - 14, Y(v) + 8, o.yf ? o.yf(v) : fmt(v), 'end'); });
  (o.xt || []).forEach(v => { el('line', { x1: X(v), x2: X(v), y1: y0 + h, y2: y0 + h + 10, class: 'ln' }, g); txt(g, X(v), y0 + h + 40, o.xf ? o.xf(v) : fmt(v), 'mid'); });
  el('path', { d: `M${x0},${y0 - 10}V${y0 + h}H${x0 + w + 10}`, class: 'ln d' }, g);
  if (o.xl) txt(g, x0 + w, y0 + h + 82, o.xl, 'end');
  if (o.yl) txt(g, x0, y0 - 30, o.yl);
  return { X, Y };
}
const line = (svg, pts, cls) => el('path', { d: 'M' + pts.map(p => p.map(v => v.toFixed(1)).join(',')).join('L'), class: cls }, svg);
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

// ---------- charts ----------
const CHARTS = {
  motor(svg) {   // motor torque–speed envelope
    const wmax = M.max_speed_rpm * 2 * Math.PI / 60;
    const { X, Y } = axes(svg, { x0: 110, y0: 60, w: 1180, h: 440, xr: [0, wmax], yr: [0, 300], xt: [0, 200, 400, 600, 800, 1000, 1200], yt: [0, 100, 200, 300], xl: 'motor speed ω  [rad/s]', yl: 'max torque  [N·m]' });
    el('rect', { x: X(0), y: Y(300), width: X(C.baseW) - X(0), height: Y(0) - Y(300), class: 'fill-hatch-brass', opacity: .5 }, svg);
    line(svg, range(0, wmax, 240).map(w => [X(w), Y(Tmax(w))]), 'ln-brass d');
    el('line', { x1: X(C.baseW), x2: X(C.baseW), y1: Y(0), y2: Y(300), class: 'ln-dash' }, svg);
    txt(svg, X(C.baseW) + 14, Y(282), `base speed ${fmt(C.baseW)} rad/s ≈ ${CALC.baseKmh}`, 't-ink');
    txt(svg, X(C.baseW / 2), Y(140), 'TORQUE-LIMITED', 'mid t-brass');
    txt(svg, X(C.baseW / 2), Y(140) + 32, `flat ${CALC.Tpk}`, 'mid');
    txt(svg, X(820), Y(175), 'POWER-LIMITED', 'mid t-brass');
    txt(svg, X(820), Y(175) + 32, `${CALC.Ppk} = T·ω, T falls as 1/ω`, 'mid');
  },
  limits(svg) {  // the regen limit vs speed: four limits, the min wins
    const vs = range(0, 160, 320);
    const { X, Y } = axes(svg, { x0: 120, y0: 50, w: 1100, h: 470, xr: [0, 160], yr: [0, 2600], xt: [0, 20, 40, 60, 80, 100, 120, 140, 160], yt: [0, 500, 1000, 1500, 2000, 2500], xl: 'vehicle speed  [km/h]', yl: 'wheel torque  [N·m]' });
    const clip = y => Math.min(y, 2600);
    el('rect', { x: X(0), y: Y(2600), width: X(15) - X(0), height: Y(0) - Y(2600), class: 'fill-hatch', opacity: .55 }, svg);
    line(svg, vs.map(v => [X(v), Y(clip(regen(v).motor))]), 'ln d');
    line(svg, vs.filter(v => v > 18).map(v => [X(v), Y(clip(regen(v).batt))]), 'ln-volt d');
    line(svg, vs.map(v => [X(v), Y(regen(v).lim)]), 'ln-brass d glow-brass');
    el('path', { d: vs.map((v, i) => (i ? 'L' : 'M') + X(v).toFixed(1) + ',' + Y(regen(v).lim).toFixed(1)).join('') + `L${X(160)},${Y(0)}L${X(0)},${Y(0)}Z`, class: 'fill-brass', opacity: .08 }, svg);
    const lab = (x, y, a, b, cls) => { const g = el('g', { class: 'fx', style: '--dl:1.4s' }, svg); txt(g, x, y, a, cls); txt(g, x, y + 30, b); };
    lab(X(125), Y(clip(regen(125).motor)) - 50, '① MOTOR', 'torque, then power', 't-ink');
    lab(X(48), Y(2450), '② BATTERY CURRENT', `≤ ${CALC.Ichg} of charge`, 't-volt');
    lab(X(1), Y(2520), '④ LOW SPEED', 'fade-out', 't-ink');
    lab(X(62), Y(300), 'what you get = min(①, ②) × fades', '', 't-brass');
    const p = [X(50), Y(regen(50).lim)];
    el('circle', { cx: p[0], cy: p[1], r: 10, class: 'fill-brass' }, svg);
    txt(svg, p[0] + 22, p[1] - 18, `50 km/h → ${fmt(regen(50).lim)} N·m ≈ ${CALC.decel50}`, 't-ink fx', { style: '--dl:1.8s' });
  },
  derate(svg) {  // ③ SOC and temperature derating
    const a = axes(svg, { x0: 90, y0: 60, w: 560, h: 300, xr: [0, 1], yr: [0, 1.1], xt: [0, .25, .5, .75, 1], yt: [0, 1], xf: v => fmt(v * 100) + '%', xl: 'state of charge', yl: 'f_SOC' });
    line(svg, range(0, 1, 200).map(s => [a.X(s), a.Y(interp(L.f_soc.x, L.f_soc.y, s))]), 'ln-brass d');
    el('rect', { x: a.X(.9), y: a.Y(1.1), width: a.X(1) - a.X(.9), height: a.Y(0) - a.Y(1.1), class: 'fill-hatch-ember', opacity: .6 }, svg);
    txt(svg, a.X(.89), a.Y(.55), 'full → no room', 'end t-ember');
    const b = axes(svg, { x0: 860, y0: 60, w: 620, h: 300, xr: [-20, 60], yr: [0, 1.1], xt: [-20, 0, 15, 40, 50, 60], yt: [0, 1], xf: v => v + '°', xl: 'battery temperature  [°C]', yl: 'f_T' });
    line(svg, range(-20, 60, 320).map(t => [b.X(t), b.Y(interp(L.f_temp.x, L.f_temp.y, t))]), 'ln-brass d');
    el('rect', { x: b.X(-20), y: b.Y(1.1), width: b.X(15) - b.X(-20), height: b.Y(0) - b.Y(1.1), class: 'fill-hatch-volt', opacity: .5 }, svg);
    el('rect', { x: b.X(40), y: b.Y(1.1), width: b.X(60) - b.X(40), height: b.Y(0) - b.Y(1.1), class: 'fill-hatch-ember', opacity: .5 }, svg);
    txt(svg, b.X(-3), b.Y(.75), 'cold: plating', 'mid t-volt');
    txt(svg, b.X(50), b.Y(.75), 'hot: ageing', 'mid t-ember');
  },
  stress(svg) {  // reward stress term vs C-rate at three temperatures
    const { X, Y } = axes(svg, { x0: 120, y0: 50, w: 1100, h: 460, xr: [0, 1.6], yr: [0, 2.6], xt: [0, .5, 1, 1.5], yt: [0, 1, 2], xf: v => v + ' C', xl: 'charging C-rate  c̄', yl: 'penalty per second' });
    const cs = range(0, 1.6, 160);
    [[5, 'ln-volt', '5 °C'], [25, 'ln-brass', '25 °C'], [45, 'ln-ember', '45 °C']].forEach(([T, cls, lab], i) => {
      const f = c => R.stress_weight * gT(T) * Math.max(0, c - R.stress_c0) ** 2;
      line(svg, cs.map(c => [X(c), Y(f(c))]), cls + ' d');
      txt(svg, X(1.6) + 16, Y(f(1.6)) + 8, `${lab}  ×${fmt(gT(T), 2)}`, 't-' + cls.split('-')[1]);
    });
    el('line', { x1: X(R.stress_c0), x2: X(R.stress_c0), y1: Y(0), y2: Y(2.6), class: 'ln-dash' }, svg);
    txt(svg, X(R.stress_c0) + 14, Y(2.4), `free below ${R.stress_c0} C`, 't-ink');
  },
  blend(svg) {   // illustration: one braking event, simulated with the config lags
    const dt = 0.005, Tf = D.vehicle.friction_brake.lag_s, Tm = M.torque_lag_s, N = 1400;
    let reg = 0, fr = 0; const rows = [];
    for (let i = 0; i <= N; i++) {
      const t = i * dt;
      const req = t < .4 ? 0 : t < 1 ? (t - .4) / .6 : t < 5.6 ? 1 : t < 6.2 ? (6.2 - t) / .6 : 0;
      const lim = t < 3.2 ? .75 : t < 3.35 ? .75 * (3.35 - t) / .15 : 0;   // regen cut (speed fade / full battery)
      const cmd = Math.min(req, lim);
      reg += (cmd - reg) * dt / Tm;
      fr += (Math.max(0, req - reg) - fr) * dt / Tf;
      rows.push([t, req, reg, fr]);
    }
    const { X, Y } = axes(svg, { x0: 90, y0: 40, w: 1050, h: 440, xr: [0, 7], yr: [0, 1.15], xt: [0, 1, 2, 3, 4, 5, 6, 7], yt: [], xl: 'time  [s]', yl: 'brake torque (share of request)' });
    const area = (f, cls, op) => el('path', { d: 'M' + rows.map(r => `${X(r[0]).toFixed(1)},${Y(f(r)).toFixed(1)}`).join('L') + 'L' + rows.slice().reverse().map(r => `${X(r[0]).toFixed(1)},${Y(0)}`).join('L') + 'Z', class: cls, opacity: op }, svg);
    area(r => r[2] + r[3], 'fill-hatch-ember', 1);
    area(r => r[2], 'fill-brass', .55);
    line(svg, rows.map(r => [X(r[0]), Y(r[1])]), 'ln-ink d');
    line(svg, rows.map(r => [X(r[0]), Y(r[2] + r[3])]), 'ln-ember');
    txt(svg, X(1.9), Y(.33), 'REGEN → battery', 'mid t-ink');
    txt(svg, X(2.2), Y(.88), 'FRICTION → heat', 'mid t-ember');
    txt(svg, X(4.6), Y(1.06), 'driver request  T_req', 'mid t-ink');
    const lens = [X(3.42), Y(.86)];
    el('circle', { cx: lens[0], cy: lens[1], r: 64, class: 'ln-ink pulse' }, svg);
    el('path', { d: `M${lens[0] + 50},${lens[1] + 40}C${X(5)},${Y(.5)} ${X(6.5)},${Y(.45)} 1190,${Y(.45)}`, class: 'ln-thin' }, svg);
    [['DEFICIT', 't-ember t-head'], [`friction needs ${CALC.fricLag}`, ''], ['to catch up', ''], [`motor: ${CALC.motLag}`, '']]
      .forEach(([s, c], i) => txt(svg, 1200, Y(.45) + 8 + i * 32, s, c, i ? {} : { style: 'font-size:30px' }));
  },
  matrix(svg) {  // literature: 13 scored sources × K1–K7
    const rows = { B1: 'NNNSYNN', B2: 'NNNSYNN', B3: 'NNNSYNN', B4: 'NNNSYNN', B5: 'NNPSYNN', B6: 'NNNSYNN', B7: 'NNNSYNN',
      C1: 'NYPNNNY', C2: 'NNNNNNY', C3: 'NNNNNNN', C4: 'NNNSNNN', C5: 'PNNSYNN', C6: 'NNNNNNN' };
    const cw = 120, ch = 40, x0 = 120, y0 = 70, gaps = [3, 1, 2, 4, 5, 6, 7];
    ['K1', 'K2', 'K3', 'K4', 'K5', 'K6', 'K7'].forEach((k, j) => txt(svg, x0 + j * cw + cw / 2, y0 - 22, k, 'mid t-ink'));
    Object.entries(rows).forEach(([id, s], i) => {
      const y = y0 + i * ch + (id[0] === 'C' ? 18 : 0);
      txt(svg, x0 - 22, y + 28, id, 'end');
      [...s].forEach((c, j) => {
        const x = x0 + j * cw;
        const cls = { Y: 'fill-brass', P: 'fill-hatch-brass', N: 'fill-g2', S: 'fill-hatch' }[c];
        el('rect', { x: x + 6, y: y + 5, width: cw - 12, height: ch - 10, class: cls, stroke: 'var(--line-dim)', 'stroke-width': 2, style: `animation-delay:${(i * 7 + j) * 12}ms` }, svg).classList.add('cell');
      });
    });
    const yb = y0 + 13 * ch + 18 + 30;
    [0, 1, 0, 0, 8, 0, 2].forEach((n, j) => {
      const zero = n === 0 && j !== 1;
      txt(svg, x0 + j * cw + cw / 2, yb + 26, n + ' yes', 'mid ' + (zero ? 't-ember' : ''));
      if ([0, 2, 3, 5].includes(j)) el('rect', { x: x0 + j * cw + 2, y: y0 - 50, width: cw - 4, height: yb - y0 + 96, class: 'ln-ember', 'stroke-width': 3, fill: 'none', opacity: .9 }, svg);
    });
    const lg = el('g', { transform: `translate(${x0 + 7 * cw + 60},${y0 + 10})` }, svg);
    [['fill-brass', 'yes'], ['fill-hatch-brass', 'partial'], ['fill-g2', 'no'], ['fill-hatch', 'not stated']].forEach(([c, l], i) => {
      el('rect', { x: 0, y: i * 54, width: 60, height: 30, class: c, stroke: 'var(--line-dim)', 'stroke-width': 2 }, lg);
      txt(lg, 80, i * 54 + 24, l);
    });
  },
  board(svg) {   // leaderboard: dev return, 20 unseen scenarios
    const rows = [['B1 max-regen', 'B1  always max regen'], ['B3 myopic', 'B3  best-this-second'], ['DQN k=0 + AL', 'OUR AGENT'],
      ['Dyna k=5 + AL', 'agent + imagined practice'], ['B2 rule-based', 'B2  production-style rule'], ['B0 friction', 'B0  friction only']];
    const x0 = 560, w = 900, X = v => x0 + (v + 10) / 110 * w, rh = 92;
    el('line', { x1: X(0), x2: X(0), y1: 0, y2: rows.length * rh, class: 'ln' }, svg);
    rows.forEach(([k, lab], i) => {
      const v = dev[k].return, y = i * rh + 18, ours = k === 'DQN k=0 + AL';
      txt(svg, x0 - 30, y + 38, lab, 'end ' + (ours ? 't-brass' : 't-ink'));
      const x1 = Math.min(X(0), X(v)), bw = Math.abs(X(v) - X(0));
      const r = el('rect', { x: x1, y, width: bw, height: 54, class: ours ? 'fill-brass' : 'fill-hatch', stroke: ours ? 'none' : 'var(--line)', 'stroke-width': 2 }, svg);
      r.classList.add('bar'); r.style.animationDelay = i * 90 + 'ms';
      txt(svg, X(Math.max(v, 0)) + 18, y + 40, fmt(v, 1), ours ? 't-brass t-head' : 't-ink', { style: 'font-size:34px' });
    });
    txt(svg, X(0), rows.length * rh + 40, '0', 'mid');
    txt(svg, X(100), rows.length * rh + 40, 'mean return →', 'end');
  },
  planning(svg) { // number line: where planning's gap comes from
    const X = v => 100 + (v - 79) / 9 * 1300, y = 280;
    el('line', { x1: X(79), x2: X(88), y1: y, y2: y, class: 'ln' }, svg);
    for (let v = 79; v <= 88; v++) { el('line', { x1: X(v), x2: X(v), y1: y - 10, y2: y + 10, class: 'ln' }, svg); txt(svg, X(v), y + 46, v, 'mid'); }
    el('rect', { x: X(80.1), y: y - 34, width: X(83.8) - X(80.1), height: 68, class: 'fill-hatch', opacity: .7 }, svg);
    const pts = [[dev['DQN k=0 + AL'].return, 'k = 0 · 100k updates', 'fill-brass', -1], [82.9, 'k = 0 · 600k updates', 'fill-ink', -1], [dev['Dyna k=5 + AL'].return, 'k = 5 · 100k real + 500k imagined', 'fill-ember', 1]];
    pts.forEach(([v, lab, cls, s]) => {
      el('circle', { cx: X(v), cy: y, r: 16, class: cls }, svg);
      const vy = s < 0 ? y - 110 : y + 120;
      el('line', { x1: X(v), x2: X(v), y1: y + s * 24, y2: s < 0 ? vy + 50 : vy - 40, class: 'ln-thin' }, svg);
      txt(svg, X(v), vy, fmt(v, 1), 'mid t-head', { style: 'font-size:34px' });
      txt(svg, X(v), vy + 34, lab, 'mid');
    });
    txt(svg, X(80.1), y - 46, 'k = 5 seeds', '');
    const br = (a, b, yy, lab, cls, up) => { el('path', { d: `M${X(a)},${yy + (up ? 12 : -12)}V${yy}H${X(b)}V${yy + (up ? 12 : -12)}`, class: 'ln-' + cls }, svg); txt(svg, (X(a) + X(b)) / 2, yy + (up ? -16 : 38), lab, 'mid t-' + cls); };
    br(82.9, dev['DQN k=0 + AL'].return, 70, '−2.7 just from more updates', 'ink', true);
    br(dev['Dyna k=5 + AL'].return, 82.9, 510, '−1.0 from imagined data, inside seed noise', 'brass', false);
  },
};

function qnet(svg) {     // 11 → 256 → 256 → 11, hidden layers sampled
  const ins = ['speed', 'brake request', 'braking?', 'grade', 'grade ahead', 'SOC', 'battery temp', 'air temp', 'regen available', 'last u', 'last current'];
  const col = (x, n, y0 = 40, y1 = 600) => Array.from({ length: n }, (_, i) => [x, y0 + (y1 - y0) * i / (n - 1)]);
  const L0 = col(360, 11), L1 = col(700, 13, 20, 620), L2 = col(1020, 13, 20, 620), L3 = col(1340, 11);
  const eg = el('g', { opacity: .22 }, svg);
  [[L0, L1], [L1, L2], [L2, L3]].forEach(([a, b]) => a.forEach(p => b.forEach(q => el('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1], class: 'ln-thin' }, eg))));
  [L0, L1, L2, L3].forEach((Lr, li) => Lr.forEach(([x, y], i) => el('circle', { cx: x, cy: y, r: li % 3 ? 8 : 11, class: (li === 3 && i === 7) ? 'fill-brass' : 'fill-g3', stroke: (li === 3 && i === 7) ? 'var(--brass)' : 'var(--line)', 'stroke-width': 2.5 }, svg)));
  L0.forEach(([x, y], i) => txt(svg, x - 28, y + 8, ins[i], 'end'));
  L3.forEach(([x, y], i) => txt(svg, x + 30, y + 8, 'u = ' + (i / 10).toFixed(1), i === 7 ? 't-brass' : ''));
  txt(svg, 700, 680, '256', 'mid t-ink'); txt(svg, 1020, 680, '256', 'mid t-ink');
  el('path', { d: 'M1500,436 h60', class: 'ln-brass', 'marker-end': 'url(#ar-brass)' }, svg);
  txt(svg, 1580, 444, 'pick the largest', 't-brass');
}

function dial(svg) {     // rotary selector, 11 detents
  const cx = 400, cy = 400, a0 = -225, a1 = 45;
  for (let i = 0; i <= 10; i++) {
    const a = (a0 + (a1 - a0) * i / 10) * Math.PI / 180;
    const p = r => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    const [x1, y1] = p(250), [x2, y2] = p(i % 5 ? 285 : 300), [tx, ty] = p(345);
    el('line', { x1, y1, x2, y2, class: i === 7 ? 'ln-brass' : 'ln' }, svg);
    txt(svg, tx, ty + 9, (i / 10).toFixed(1), 'mid ' + (i === 7 ? 't-brass' : 't-ink'), { style: 'font-size:28px' });
  }
  const knob = el('g', { transform: `translate(${cx},${cy})` }, svg);
  el('path', { d: gearPath(48, 190), class: 'ln fill-g2', 'fill-rule': 'evenodd' }, knob);
  el('circle', { r: 150, class: 'ln-thin fill-g3' }, knob);
  const a = (a0 + (a1 - a0) * .7) * Math.PI / 180;
  el('line', { x1: cx, y1: cy, x2: cx + 230 * Math.cos(a), y2: cy + 230 * Math.sin(a), class: 'ln-brass', 'stroke-width': 10 }, svg);
  el('circle', { cx, cy, r: 26, class: 'fill-brass' }, svg);
}

function stacks(svg) {   // literature: four families as stacked plates
  [['A', 5, 'reviews'], ['B', 8, 'classical · MPC'], ['C', 6, 'learning-based'], ['D', 7, 'industry · battery']].forEach(([k, n, lab], j) => {
    const g = el('g', { transform: `translate(${120 + j * 390},120)` }, svg);
    for (let i = 0; i < n; i++) {
      const y = 360 - i * 34;
      el('path', { d: `M0,${y}l60,-40h200l-60,40z`, class: (k === 'C' ? 'fill-g3 ln-brass' : 'fill-g2 ln'), style: 'stroke-width:2.5' }, g).classList.add('plate');
      el('path', { d: `M0,${y}v14h200v-14M200,${y + 14}l60,-40v-14`, class: k === 'C' ? 'ln-brass' : 'ln', style: 'stroke-width:2.5' }, g);
    }
    txt(g, 0, 470, k, 't-big', { style: 'font-size:84px' });
    txt(g, 80, 440, n + ' sources', 't-ink', { style: 'font-size:28px' });
    txt(g, 80, 474, lab, '', { style: 'font-size:26px' });
  });
}

function caliperScale(svg) { // vernier main scale 0..30 on the caliper slide
  const g = svg.querySelector('#scale'); if (!g) return;
  for (let v = 0; v <= 30; v++) {
    const x = 200 + v * 40;
    el('line', { x1: x, x2: x, y1: 0, y2: v % 5 ? 18 : 34, class: 'ln' }, g);
    if (v % 5 === 0) txt(g, x, 64, v, 'mid t-ink');
  }
}

// ---------- sheet frame, title block, sources ----------
function frames() {
  const slides = Reveal.getSlides();
  let act = 'Front matter', n = 0;
  slides.forEach((s, i) => {
    if (s.dataset.actname) { act = s.dataset.actname; n = 0; }
    n++;
    const f = document.createElement('div'); f.className = 'frame'; f.innerHTML = '<i></i><i></i><i></i><i></i>'; s.prepend(f);
    const tb = document.createElement('div'); tb.className = 'tblock';
    tb.innerHTML = `<span class="act">${act}</span><span>RD-${String(i + 1).padStart(2, '0')}</span><span>Sheet ${i + 1} / ${slides.length}</span>`;
    s.appendChild(tb);
    if (s.dataset.src) { const d = document.createElement('div'); d.className = 'src'; d.textContent = s.dataset.src; s.appendChild(d); }
  });
}

// ---------- ink-in: strokes draw themselves when a sheet appears ----------
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
function ink(slide) {
  if (still || !slide) return;
  slide.querySelectorAll('.d').forEach((e, i) => {
    let len; try { len = e.getTotalLength(); } catch { return; }
    if (!len) return;
    e.style.transition = 'none'; e.style.strokeDasharray = len; e.style.strokeDashoffset = len;
    e.getBoundingClientRect();
    e.style.transition = `stroke-dashoffset ${Math.min(2.2, .6 + len / 1600)}s cubic-bezier(.6,0,.3,1) ${Math.min(1.2, .15 + i * .06)}s`;
    e.style.strokeDashoffset = 0;
  });
}

document.querySelectorAll('[data-calc]').forEach(e => { e.textContent = CALC[e.dataset.calc] ?? '??'; });
document.querySelectorAll('svg[data-chart]').forEach(s => CHARTS[s.dataset.chart](s));
document.querySelectorAll('svg[data-qnet]').forEach(qnet);
document.querySelectorAll('svg[data-dial]').forEach(dial);
document.querySelectorAll('svg[data-stacks]').forEach(stacks);
document.querySelectorAll('svg').forEach(caliperScale);
// gears and bolt rings: after DOMContentLoaded, so shapes built by per-slide scripts are included
addEventListener('DOMContentLoaded', () => document.querySelectorAll('svg').forEach(s => { gears(s); rings(s); }));

window.RD = { frames, ink, CALC, C };
})();
