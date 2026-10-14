// Plates: cover, title, act cards, I Hook, II Literature, III Physics.
// Each plate is (t, section) => draws one frame. t = seconds since the slide appeared.
(() => {
const { W, H, C, x, E, cl, lerp, seg, hash, fmt, font, sty, poly, line, arcPts, circle, rect, rectPts, bez, gear, gearPts, arrow, hatch, flow, at, dim, text, inked, para, head, num, PLATES } = MO;

// ------------------------------------------------------------------ physics, from config (deck_data.js)
const D = window.DECK, V = D.vehicle.vehicle, M = D.vehicle.motor, B = D.vehicle.battery, L = D.limits, R = D.reward;
const interp = (xs, ys, v) => { if (v <= xs[0]) return ys[0]; for (let i = 1; i < xs.length; i++) if (v <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (v - xs[i - 1]) / (xs[i] - xs[i - 1]); return ys[ys.length - 1]; };
const Tmax = w => Math.min(M.peak_torque_Nm, M.peak_power_W / Math.max(w, 1e-9));
const Ichg = L.i_chg_max_C * L.q_nom_Ah;
const regen = (vk, soc = .5, T = 25) => {
  const v = vk / 3.6, ww = v / V.wheel_radius_m, wm = ww * V.gear_ratio;
  const motor = Tmax(wm) * V.gear_ratio * V.driveline_eff;
  const I = Ichg * interp(L.f_soc.x, L.f_soc.y, soc) * interp(L.f_temp.x, L.f_temp.y, T);
  const batt = L.v_nom * I / (Math.max(ww, 1e-9) * L.eta_regen_limit);
  return { motor, batt, lim: interp(L.f_speed_kmh.x, L.f_speed_kmh.y, vk) * Math.min(motor, batt) };
};
const gT = T => 1 + Math.max(0, (R.g_cold_ref_C - T) / R.g_cold_span) + Math.max(0, (T - R.g_hot_ref_C) / R.g_hot_span);
const m = V.curb_mass_kg, g = V.g_m_s2, v60 = 60 / 3.6, dh = 12000 * .07;
const P = {
  drag60: .5 * V.air_density_kg_m3 * V.cd * V.frontal_area_m2 * v60 ** 2, roll: V.crr * m * g, grade7: m * g * Math.sin(Math.atan(.07)),
  ke60: .5 * m * v60 ** 2 / 3600, ghatKWh: m * g * dh / 3.6e6, packKWh: B.v_nom * B.q_nom_Ah / 1000, dh,
  wheelT: M.peak_torque_Nm * V.gear_ratio * V.driveline_eff, ww60: v60 / V.wheel_radius_m, wm60: v60 / V.wheel_radius_m * V.gear_ratio,
  baseW: M.peak_power_W / M.peak_torque_Nm, Ichg, heat1C: B.q_nom_Ah ** 2 * B.R0_25C_ohm, tau: B.R1_ohm * B.C1_F,
};
P.baseKmh = P.baseW / V.gear_ratio * V.wheel_radius_m * 3.6;
P.stops = P.ghatKWh * 1000 / P.ke60;
P.share = P.ghatKWh / P.packKWh;
P.decel50 = regen(50).lim / V.wheel_radius_m / m / g;
MO.P = P; MO.phys = { regen, gT, interp, Tmax };

// ------------------------------------------------------------------ shared drawings
// car side view, ground contact at (0,0), length ~800 units, drawn with scale k
const CAR = [[-385, -58], [-385, -132], [-372, -160], [-335, -168], [-205, -182], [-140, -246], [-40, -258], [105, -258], [185, -252], [262, -186], [362, -168], [402, -150], [408, -118], [408, -58], [-385, -58]];
const GLASS = [[-178, -184], [-118, -232], [-36, -238], [95, -238], [150, -234], [212, -186], [-178, -184]];
function car(cx, cy, k, ang, p = 1, s = {}, spin = 0) {
  x.save(); x.translate(cx, cy); x.rotate(ang); x.scale(k, k);
  const w = (s.w ?? 2.5) / k;
  poly(CAR, p, { c: s.c || C.chalk, w, fill: p >= 1 ? '#051a30' : null, tip: false });
  poly(GLASS, seg(p, .4, 1), { c: C.steel, w: w * .7, tip: false });
  for (const wx of [-248, 248]) {
    circle(wx, -48, 48, seg(p, .5, 1), { c: s.c || C.chalk, w, fill: '#04101e', tip: false });
    if (p >= 1) for (let i = 0; i < 5; i++) { const a = spin + i * 1.2566; line(wx, -48, wx + 30 * Math.cos(a), -48 + 30 * Math.sin(a), 1, { c: C.steel, w: w * .7, tip: false }); }
  }
  x.restore();
}
function pack(px, py, fill, p = 1, s = {}) {   // battery icon 150x80 with terminal
  rect(px, py, 150, 80, p, { c: s.c || C.chalk, w: 3, tip: false });
  if (p >= 1) { x.fillStyle = s.c || C.chalk; x.fillRect(px + 150, py + 24, 12, 32);
    x.fillStyle = s.fc || C.volt; x.fillRect(px + 8, py + 8, 134 * cl(fill), 64); }
}
function heatWaves(hx, hy, t, n = 3, a = 1) {
  for (let i = 0; i < n; i++) {
    const pts = Array.from({ length: 30 }, (_, j) => [hx + i * 34 + 10 * Math.sin(j * .45 - t * 5 + i), hy - j * 4]);
    poly(pts, 1, { c: C.heat, w: 3, a: a * (.6 + .4 * Math.sin(t * 3 + i)), tip: false });
  }
}
// axes with ticks drawn in by p; returns scales
function axes(o, p = 1) {
  const { x0, y0, w, h, xr, yr } = o;
  const X = v => x0 + (v - xr[0]) / (xr[1] - xr[0]) * w, Y = v => y0 + h - (v - yr[0]) / (yr[1] - yr[0]) * h;
  (o.yt || []).forEach((v, i) => { const q = seg(p, .2 + i * .05, .7 + i * .05); line(x0, Y(v), x0 + w, Y(v), q, { c: C.dim, w: 1.5, tip: false }); text(o.yf ? o.yf(v) : fmt(v), x0 - 16, Y(v) + 8, { f: 'm', size: 22, c: C.mute, align: 'right', p: q }); });
  (o.xt || []).forEach((v, i) => { const q = seg(p, .2 + i * .04, .6 + i * .04); line(X(v), y0 + h, X(v), y0 + h + 10, q, { c: C.steel, w: 2, tip: false }); text(o.xf ? o.xf(v) : fmt(v), X(v), y0 + h + 40, { f: 'm', size: 22, c: C.mute, align: 'center', p: q }); });
  poly([[x0, y0 - 10], [x0, y0 + h], [x0 + w + 10, y0 + h]], p, { c: C.steel, w: 2.5 });
  if (o.xl) text(o.xl, x0 + w, y0 + h + 80, { f: 'm', size: 22, c: C.steel, align: 'right', p: seg(p, .6, 1) });
  if (o.yl) text(o.yl, x0, y0 - 30, { f: 'm', size: 22, c: C.steel, p: seg(p, .6, 1) });
  return { X, Y };
}
const curve = (f, a, b, n, X, Y) => Array.from({ length: n + 1 }, (_, i) => { const v = a + (b - a) * i / n; return [X(v), Y(f(v))]; });
MO.kit = { car, pack, heatWaves, axes, curve };

// ================================================================== FRONT
const TEAM = [['Anjney Lawaniya', '2402CS11'], ['Sanskar Agrawal', '2401CS11'], ['Mohd Minhaj Uddin', '2401CS39'],
  ['Manda Saad', '2401AI28'], ['Krish Kumar', '2401CS83'], ['Ravi Kumar', '2401AI51']];
PLATES.cover = t => {
  // drive train in the corner: pinion drives the big wheel, energy rides the rim
  const b = seg(t, .2, 2.4, E.io), rot = t * .18;
  const gx = 1640, gy = 250, pa = 2.09, px = gx + 335 * Math.cos(pa), py = gy + 335 * Math.sin(pa);
  gear(gx, gy, 36, 240, rot, b, { c: C.dim, w: 2.5, hub: 60, holes: 6 });
  gear(px, py, 13, 87, -rot * 36 / 13 + .2, seg(t, .8, 2.6, E.io), { c: C.steel, w: 2.5, hub: 24 });
  if (t > 2.4) flow(arcPts(gx, gy, 290, -1.2, 1.9, 80), t, { c: C.volt, n: 10, speed: .25, r: 4, a: seg(t, 2.4, 3.2) });
  inked('RegenDyna', 120, 360, { size: 200, p: seg(t, .2, 2.4, E.lin), len: 2200, w: 2.5 });
  line(124, 410, 124 + 980 * seg(t, 1.6, 2.6, E.io), 410, 1, { c: C.volt, w: 6, tip: false });
  text('ME3106 · Automotive Technology', 120, 480, { f: 'bm', size: 44, p: seg(t, 1.9, 2.9) });
  text('Indian Institute of Technology Patna · 2026', 120, 532, { f: 'bl', size: 32, c: C.mute, p: seg(t, 2.1, 3.1) });
  // parts list: the team as the drawing's bill of materials
  const t0 = 2.4, cols = [[120, 900], [1020, 1800]];
  text('PARTS LIST', 120, 640, { f: 'mb', size: 22, c: C.volt, p: seg(t, t0, t0 + .6) });
  cols.forEach(([a, bq], c) => {
    const q = seg(t, t0 + c * .2, t0 + .9 + c * .2, E.io);
    line(a, 662, bq, 662, q, { c: C.steel, w: 2.5 });
    text('ITEM', a, 700, { f: 'm', size: 20, c: C.mute, p: q }); text('NAME', a + 110, 700, { f: 'm', size: 20, c: C.mute, p: q }); text('ROLL NO.', bq, 700, { f: 'm', size: 20, c: C.mute, align: 'right', p: q });
    line(a, 718, bq, 718, q, { c: C.dim, w: 1.5, tip: false });
    for (let r = 0; r < 3; r++) {
      const i = c * 3 + r, [nm, roll] = TEAM[i], y = 778 + r * 70, k = seg(t, t0 + .5 + i * .22, t0 + 1.4 + i * .22);
      text(String(i + 1).padStart(2, '0'), a, y, { f: 'mb', size: 30, c: C.volt, p: k });
      text(nm, a + 110, y, { f: 'bm', size: 38, p: k });
      text(roll, bq, y, { f: 'm', size: 32, c: C.chalk, align: 'right', mode: 'scramble', t, p: seg(t, t0 + .8 + i * .22, t0 + 1.9 + i * .22, E.lin) });
      line(a, y + 24, bq, y + 24, k, { c: C.dim, w: 1.5, tip: false });
    }
  });
};

PLATES.title = t => {
  const cx = 1420, cy = 500, spin = t > 3 ? (t - 3) * .5 : 0;
  // rotor
  circle(cx, cy, 340, seg(t, .2, 1.3, E.io), { c: C.chalk, w: 3 });
  circle(cx, cy, 325, seg(t, .5, 1.5, E.io), { c: C.dim, w: 1.5, tip: false });
  circle(cx, cy, 236, seg(t, .6, 1.6, E.io), { c: C.steel, w: 2.5 });
  for (let i = 0; i < 30; i++) {
    const q = seg(t, 1 + i * .02, 1.3 + i * .02, E.back); if (q <= 0) continue;
    const a = spin + i * Math.PI / 15, r1 = 286, r2 = 306;
    circle(cx + r1 * Math.cos(a), cy + r1 * Math.sin(a), 8 * q, 1, { c: C.steel, w: 2, tip: false });
    circle(cx + r2 * Math.cos(a + .1), cy + r2 * Math.sin(a + .1), 5 * q, 1, { c: C.dim, w: 2, tip: false });
  }
  // stator + magnets + hub
  gear(cx, cy, 24, 190, -spin * .5, seg(t, 1.3, 2.4, E.io), { c: C.steel, w: 2.5 });
  hatch(arcPts(cx, cy, 160, 0, 6.3, 60), seg(t, 2, 2.8), { c: C.dim, gap: 14 });
  for (let i = 0; i < 12; i++) { const q = seg(t, 2.1 + i * .04, 2.4 + i * .04, E.back), a = spin * 1.6 + i * Math.PI / 6; if (q > 0) { x.fillStyle = C.volt; x.beginPath(); x.arc(cx + 120 * Math.cos(a), cy + 120 * Math.sin(a), 13 * q, 0, 7); x.fill(); } }
  circle(cx, cy, 86, seg(t, 2.3, 2.9), { c: C.chalk, w: 3, fill: '#061a30' });
  for (let i = 0; i < 5; i++) { const a = spin + i * 1.2566 - 1.57; circle(cx + 52 * Math.cos(a), cy + 52 * Math.sin(a), 10, seg(t, 2.6 + i * .05, 2.9 + i * .05), { c: C.chalk, w: 2.5, tip: false }); }
  circle(cx, cy, 22, seg(t, 2.7, 3), { c: C.steel, w: 2.5, tip: false });
  line(cx - 440, cy, cx + 440, cy, seg(t, 0, 1.2, E.io), { c: C.steel, w: 1.5, dash: [30, 8, 4, 8], tip: false, a: .7 });
  line(cx, cy - 440, cx, cy + 440, seg(t, 0, 1.2, E.io), { c: C.steel, w: 1.5, dash: [30, 8, 4, 8], tip: false, a: .7 });
  // caliper slides in and clamps the rim
  const cq = seg(t, 2.6, 3.4, E.back), ca = -.66;
  x.save(); x.translate(cx, cy); x.rotate(ca); x.translate(lerp(700, 0, cq), 0);
  const cal = [[250, -74], [400, -74], [412, -62], [412, 62], [400, 74], [250, 74], [238, 62], [238, -62], [250, -74]];
  poly(cal, cq > 0 ? 1 : 0, { c: C.heat, w: 3, tip: false, fill: '#140a12' }); hatch(cal, cq, { c: C.heat, gap: 12, a: .7 });
  if (t > 3.4) { x.globalAlpha = .35 + .3 * Math.sin(t * 4); x.fillStyle = C.heat; x.fillRect(290, -60, 80, 120); x.globalAlpha = 1; }
  x.restore();
  if (t > 3.5) heatWaves(cx + 300, cy - 330, t, 3, seg(t, 3.5, 4.2));
  // energy out of the motor into the pack
  const path = bez([cx + 90, cy + 150], [cx + 200, cy + 300], [cx + 260, cy + 420], [cx + 300, cy + 450]);
  if (t > 3.6) { poly(path, seg(t, 3.6, 4.3), { c: C.volt, w: 2, a: .4, tip: false }); flow(path, t, { c: C.volt, n: 9, speed: .5, r: 5 }); }
  pack(cx + 310, cy + 410, cl((t - 4) / 8) * .9, seg(t, 3.8, 4.4));
  // words
  text('RegenDyna · ME3106', 120, 250, { f: 'm', size: 26, c: C.mute, p: seg(t, .2, 1) });
  [['Energy', 370], ['management for', 460], ['regenerative braking', 550]].forEach(([s, y], i) => text(s, 120, y, { f: 'h', size: 76, p: seg(t, .5 + i * .25, 1.6 + i * .25) }));
  line(124, 600, 124 + 140 * seg(t, 1.6, 2.2), 600, 1, { c: C.volt, w: 6, tip: false });
  para('A reinforcement-learning controller decides, every second, how much of the braking the motor does, and how much it leaves to the pads.', 120, 680, 720, { size: 34, c: C.steel, p: seg(t, 2, 4, E.lin) });
};

// ------------------------------------------------------------------ act cards: numeral + a mechanism per act
const MECH = {
  road(t, cx, cy) {   // a car keeps rolling down the hill; energy streams off it
    const pts = Array.from({ length: 121 }, (_, i) => { const u = i / 120, h = u * u * (3 - 2 * u); return [cx - 420 + 840 * u, cy - 220 + 420 * h]; });
    poly(pts, seg(t, .2, 1.6, E.io), { c: C.chalk, w: 3.5 });
    hatch([...pts, [cx + 420, cy + 300], [cx - 420, cy + 300]], seg(t, .8, 2), { c: C.dim, gap: 16 });
    if (t > 1.4) { const u = ((t - 1.4) / 6) % 1, [px, py, a] = at(pts, u); car(px, py - 2, .2, a, 1, {}, -t * 6);
      flow(pts.slice(0, Math.max(2, Math.floor(u * 120))), t, { c: C.volt, n: 8, speed: .8, r: 4 }); }
  },
  fan(t, cx, cy) {    // 26 sheets fan out from a stack
    const grp = i => i < 5 ? C.steel : i < 13 ? C.steel : i < 19 ? C.volt : C.cold;
    for (let i = 0; i < 26; i++) {
      const q = seg(t, .3 + i * .04, 1.4 + i * .04, E.o5), a = (-60 + i * 4.8) * Math.PI / 180 * q;
      x.save(); x.translate(cx, cy + 300); x.rotate(a);
      poly(rectPts(-70, -460, 140, 190), q > 0 ? 1 : 0, { c: grp(i), w: 2.5, fill: '#05182c', tip: false });
      if (q > .5) for (let k = 0; k < 4; k++) line(-50, -430 + k * 26, 30 - (k % 2) * 30, -430 + k * 26, 1, { c: C.dim, w: 2, tip: false });
      x.restore();
    }
  },
  planet(t, cx, cy) { // planetary set: ring 40, planets 12, sun 16, ring fixed
    const wc = t * .25, pr = seg(t, .1, 1.8, E.io), mm = 16, zs = 16, zp = 12, zr = 40;
    const rs = mm * zs / 2, rp = mm * zp / 2, rr = mm * zr / 2, d = rs + rp;
    // ring gear with inward teeth
    const ring = []; const pp = 2 * Math.PI / zr, a = rr * pp * .3;
    for (let i = 0; i < zr; i++) for (const [rad, k] of [[rr + a * 1.15, -.27], [rr - a, -.13], [rr - a, .13], [rr + a * 1.15, .27]]) ring.push([cx + rad * Math.cos(i * pp + k * pp), cy + rad * Math.sin(i * pp + k * pp)]);
    ring.push(ring[0]); poly(ring, pr, { c: C.steel, w: 2.5 }); circle(cx, cy, rr + 60, pr, { c: C.dim, w: 2.5 });
    gear(cx, cy, zs, rs, wc * (1 + zr / zs) + Math.PI / zs, seg(t, .6, 2, E.io), { c: C.volt, w: 3, hub: 26 });
    for (let i = 0; i < 3; i++) {
      const ang = wc + i * 2 * Math.PI / 3, px = cx + d * Math.cos(ang), py = cy + d * Math.sin(ang);
      gear(px, py, zp, rp, wc * (1 - zr / zp) + ang * (zr / zp), seg(t, .9 + i * .15, 2.2 + i * .15, E.io), { c: C.chalk, w: 2.5, hub: 14 });
    }
    if (t > 2) { const c3 = [0, 1, 2].map(i => [cx + d * Math.cos(wc + i * 2.094), cy + d * Math.sin(wc + i * 2.094)]); poly([...c3, c3[0]], 1, { c: C.dim, w: 6, tip: false, a: .7 }); }
  },
  net(t, cx, cy) {    // signals ripple through a network
    const Ls = [7, 9, 9, 6], X0 = cx - 360;
    const nodes = Ls.map((n, l) => Array.from({ length: n }, (_, i) => [X0 + l * 240, cy - (n - 1) * 40 + i * 80]));
    for (let l = 0; l < 3; l++) nodes[l].forEach(a => nodes[l + 1].forEach(b => line(a[0], a[1], b[0], b[1], seg(t, .3 + l * .3, 1 + l * .3), { c: C.dim, w: 1.2, tip: false })));
    const wave = ((t - 1) * .9) % 1;
    for (let l = 0; l < 3; l++) nodes[l].forEach((a, i) => { const b = nodes[l + 1][(i * 3 + l) % nodes[l + 1].length]; const k = (wave * 3 - l); if (t > 1 && k > 0 && k < 1) { x.fillStyle = C.volt; x.beginPath(); x.arc(lerp(a[0], b[0], k), lerp(a[1], b[1], k), 5, 0, 7); x.fill(); } });
    nodes.forEach((ns, l) => ns.forEach(([px, py], i) => circle(px, py, 13, seg(t, .1 + l * .2 + i * .02, .5 + l * .2 + i * .02), { c: l === 3 && i === 4 ? C.volt : C.chalk, w: 2.5, fill: '#061a30', tip: false })));
  },
  scope(t, cx, cy) {  // an oscilloscope: the trace blows up, then a clamp tames it
    rect(cx - 400, cy - 260, 800, 520, seg(t, .1, 1.2, E.io), { c: C.steel, w: 3 });
    for (let i = 1; i < 8; i++) line(cx - 400 + i * 100, cy - 260, cx - 400 + i * 100, cy + 260, seg(t, .5, 1.3), { c: C.dim, w: 1, tip: false });
    for (let i = 1; i < 6; i++) line(cx - 400, cy - 260 + i * 86.7, cx + 400, cy - 260 + i * 86.7, seg(t, .5, 1.3), { c: C.dim, w: 1, tip: false });
    const k = seg(t, 1, 4, E.lin), pts = [];
    for (let i = 0; i <= 200; i++) { const u = i / 200, grow = Math.exp(4 * u) / Math.exp(4), tame = u < .62 ? 1 : Math.exp(-(u - .62) * 22);
      pts.push([cx - 400 + 800 * u, cy - 240 * grow * tame * Math.sin(u * 46 + t * 2) - 6 * Math.sin(u * 30)]); }
    x.save(); x.beginPath(); x.rect(cx - 400, cy - 260, 800, 520); x.clip();
    poly(pts, k, { c: k < .62 ? C.heat : C.cold, w: 3.5 }); x.restore();
  },
  gauge(t, cx, cy) {  // dial: the agent's needle settles at its dev return, max regen marked
    const a0 = Math.PI * .8, a1 = Math.PI * 2.2, A = v => a0 + (a1 - a0) * v / 100;
    poly(arcPts(cx, cy + 60, 340, a0, a1, 120), seg(t, .1, 1.2, E.io), { c: C.chalk, w: 4 });
    for (let v = 0; v <= 100; v += 5) { const q = seg(t, .4 + v / 300, .8 + v / 300), a = A(v), r0 = v % 25 ? 310 : 290; line(cx + r0 * Math.cos(a), cy + 60 + r0 * Math.sin(a), cx + 340 * Math.cos(a), cy + 60 + 340 * Math.sin(a), q, { c: C.steel, w: v % 25 ? 2 : 3.5, tip: false });
      if (v % 25 === 0) text(v, cx + 250 * Math.cos(a), cy + 68 + 250 * Math.sin(a), { f: 'm', size: 24, c: C.mute, align: 'center', p: q }); }
    const b1 = D.dev['B1 max-regen'].return, ag = D.dev['DQN k=0 + AL'].return;
    const ab = A(b1); line(cx + 300 * Math.cos(ab), cy + 60 + 300 * Math.sin(ab), cx + 370 * Math.cos(ab), cy + 60 + 370 * Math.sin(ab), seg(t, 1.2, 1.6), { c: C.cold, w: 5, tip: false });
    const v = ag * E.el(cl((t - 1.2) / 2.4)), an = A(v);
    line(cx, cy + 60, cx + 300 * Math.cos(an), cy + 60 + 300 * Math.sin(an), t > 1.2 ? 1 : 0, { c: C.volt, w: 7, tip: false });
    circle(cx, cy + 60, 22, 1, { c: C.volt, w: 3, fill: C.volt, tip: false });
    text(fmt(Math.max(0, v), 1), cx, cy + 190, { f: 'h', size: 70, c: C.volt, align: 'center', p: seg(t, 1.2, 1.6) });
  },
  fly(t, cx, cy) {    // motor spins a flywheel; sparks off the pad
    const rot = t * 3;
    rect(cx - 420, cy - 90, 260, 180, seg(t, .1, 1, E.io), { c: C.chalk, w: 3 });
    for (let i = 1; i < 6; i++) line(cx - 420 + i * 43, cy - 90, cx - 420 + i * 43, cy + 90, seg(t, .6, 1.2), { c: C.dim, w: 2, tip: false });
    line(cx - 160, cy, cx + 40, cy, seg(t, .8, 1.3), { c: C.chalk, w: 10, tip: false });
    circle(cx + 160, cy, 230, seg(t, .6, 1.8, E.io), { c: C.chalk, w: 4 });
    circle(cx + 160, cy, 60, seg(t, 1, 1.8), { c: C.steel, w: 3 });
    for (let i = 0; i < 6; i++) { const a = rot + i * 1.047; line(cx + 160 + 60 * Math.cos(a), cy + 60 * Math.sin(a), cx + 160 + 220 * Math.cos(a), cy + 220 * Math.sin(a), seg(t, 1.4, 2), { c: C.steel, w: 3, tip: false }); }
    if (t > 2) for (let i = 0; i < 16; i++) { const k = ((t * 1.5 + i / 16) % 1), a = -1.2 + hash(i) * .5; x.globalAlpha = 1 - k; x.fillStyle = i % 3 ? C.volt : C.heat; x.beginPath(); x.arc(cx + 160 + (232 + k * 160) * Math.cos(a), cy + (232 + k * 160) * Math.sin(a) + k * k * 80, 4, 0, 7); x.fill(); }
    x.globalAlpha = 1;
  },
};
PLATES.act = (t, s) => {
  const d = s.dataset;
  inked(d.n, 110, 480, { size: 400, p: seg(t, .1, 2.2, E.lin), c: C.steel, fill: C.steel, fillA: .12, len: 3000, w: 3 });
  text(d.title, 120, 760, { f: 'h', size: 120, p: seg(t, .5, 1.5) });
  line(124, 800, 124 + 160 * seg(t, 1.1, 1.7), 800, 1, { c: C.volt, w: 6, tip: false });
  text(d.sub, 120, 870, { f: 'bl', size: 34, c: C.mute, p: seg(t, 1, 2.2) });
  MECH[d.mech](t, 1360, 500);
};

// ================================================================== I · HOOK
PLATES.ghat = t => {
  head(t, 'Coming down a ghat, gravity hands the car energy.');
  const y0 = 360, y1 = 860, x0 = 120, x1 = 1580;
  const pts = Array.from({ length: 161 }, (_, i) => { const u = i / 160, h = u * u * (3 - 2 * u); return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * h]; });
  poly(pts, seg(t, .3, 1.6, E.io), { c: C.chalk, w: 4 });
  hatch([...pts, [x1, y1 + 60], [x0, y1 + 60]], seg(t, .9, 2.2), { c: C.dim, gap: 16 });
  dim(1680, y0, 1680, y1, null, seg(t, 1.2, 2));
  text('Δh = ' + fmt(P.dh) + ' m', 1700, (y0 + y1) / 2, { f: 'm', size: 28, p: seg(t, 1.6, 2.2) });
  dim(x0, y1 + 100, x1, y1 + 100, '12 km at −7 %', seg(t, 1.4, 2.2));
  // the car descends; energy released so far is m·g·Δh of the drop
  const u = seg(t, 2, 9, E.io), [px, py, a] = at(pts, u), fr = (py - y0) / (y1 - y0);
  car(px, py - 3, .3, a, seg(t, 1.6, 2.4), {}, -u * 60);
  if (t > 2) flow(pts.slice(0, Math.max(2, Math.floor(u * 160))), t, { c: C.volt, n: 14, speed: .6, r: 4 });
  const e = P.ghatKWh * fr;
  text(fmt(e, 2), 980, 440, { f: 'h', size: 150, c: C.volt, align: 'right', p: seg(t, 1.8, 2.3) });
  text('kWh', 1000, 440, { f: 'h7', size: 64, c: C.volt, p: seg(t, 1.8, 2.3) });
  text('released so far · m·g·Δh, m = ' + fmt(m) + ' kg', 700, 490, { f: 'm', size: 24, c: C.steel, p: seg(t, 2, 2.6) });
  pack(1010, 520, P.share * fr / .9 * .9, seg(t, 2.2, 2.8));
  text(fmt(P.share * fr * 100, 1) + ' % of a ' + fmt(P.packKWh) + ' kWh pack', 1190, 572, { f: 'm', size: 26, p: seg(t, 2.4, 3) });
};

PLATES.fork = t => {
  head(t, 'Every stop chooses: heat, or charge.');
  const cx = 960, cy = 610, sp = t * 2.4;
  circle(cx, cy, 190, seg(t, .3, 1.2, E.io), { c: C.chalk, w: 3.5 });
  circle(cx, cy, 140, seg(t, .5, 1.3, E.io), { c: C.steel, w: 2 });
  for (let i = 0; i < 16; i++) { const a = sp + i * .3927; circle(cx + 165 * Math.cos(a), cy + 165 * Math.sin(a), 7, seg(t, .9 + i * .02, 1.2 + i * .02), { c: C.steel, w: 2, tip: false }); }
  gear(cx, cy, 18, 92, sp * 1.3, seg(t, .9, 1.8, E.io), { c: C.steel, w: 2.5, hub: 24 });
  // heat
  const lp = bez([cx - 200, cy], [cx - 380, cy], [cx - 440, cy - 80], [cx - 560, cy - 80]);
  poly(lp, seg(t, 1.4, 2.1), { c: C.heat, w: 2, a: .5, tip: false }); if (t > 2) flow(lp, t, { c: C.heat, n: 10, speed: .6, r: 5 });
  const cal = rectPts(cx - 760, cy - 160, 180, 150);
  poly(cal, seg(t, 1.8, 2.4), { c: C.heat, w: 3, tip: false }); hatch(cal, seg(t, 2, 2.8), { c: C.heat, gap: 12, a: .8 });
  if (t > 2.6) { heatWaves(cx - 720, cy - 190, t, 3); x.globalAlpha = .25 + .2 * Math.sin(t * 5); x.fillStyle = C.heat; x.fillRect(cx - 760, cy - 160, 180, 150); x.globalAlpha = 1; }
  text('Friction', cx - 760, cy + 60, { f: 'h', size: 56, c: C.heat, p: seg(t, 2.2, 3) });
  para('Pads squeeze the disc. The energy leaves as heat and is gone.', cx - 760, cy + 110, 420, { size: 30, c: C.steel, p: seg(t, 2.5, 3.6, E.lin) });
  // charge
  const rp = bez([cx + 200, cy], [cx + 380, cy], [cx + 440, cy + 60], [cx + 560, cy + 60]);
  poly(rp, seg(t, 1.4, 2.1), { c: C.volt, w: 2, a: .5, tip: false }); if (t > 2) flow(rp, t, { c: C.volt, n: 10, speed: .6, r: 5 });
  pack(cx + 580, cy + 20, cl((t - 2.4) / 7), seg(t, 1.8, 2.4));
  text('Regen', cx + 500, cy + 180, { f: 'h', size: 56, c: C.volt, p: seg(t, 2.2, 3) });
  para('The motor runs as a generator and pushes the energy back into the pack.', cx + 500, cy + 230, 380, { size: 30, c: C.steel, p: seg(t, 2.5, 3.6, E.lin) });
};

PLATES.stops = t => {
  head(t, 'City stops are small. Hills are not.');
  text('One stop from 60 km/h', 120, 380, { f: 'b', size: 34, p: seg(t, .5, 1.2) });
  x.fillStyle = C.volt; if (t > 1) { x.globalAlpha = seg(t, 1, 1.3); x.fillRect(620, 346, 20, 44); x.globalAlpha = 1; }
  text(fmt(P.ke60) + ' Wh', 664, 384, { f: 'h7', size: 44, p: seg(t, 1, 1.5) });
  text('One 12 km ghat descent', 120, 520, { f: 'b', size: 34, p: seg(t, 1.4, 2) });
  const n = Math.round(P.stops), shown = Math.floor(n * seg(t, 1.8, 4.4, E.io));
  for (let i = 0; i < shown; i++) { x.fillStyle = C.volt; x.globalAlpha = i === shown - 1 && shown < n ? 1 : .55 + .45 * (i % 2); x.fillRect(620 + (i % 30) * 38, 486 + Math.floor(i / 30) * 64, 22, 46); }
  x.globalAlpha = 1;
  text(String(shown), 120, 800, { f: 'h', size: 220, c: C.volt, p: seg(t, 1.8, 2.1) });
  text('city stops of energy in one descent.', 560, 740, { f: 'h7', size: 52, p: seg(t, 4.3, 5) });
  para('That is where the split matters most, and where the battery can fill up halfway down.', 560, 806, 1100, { size: 32, c: C.steel, p: seg(t, 4.8, 6, E.lin) });
};

// ================================================================== II · LITERATURE
PLATES.sources = t => {
  head(t, '26 sources, four families.', 'Group C is the one we build on: learning-based controllers.');
  [['A', 5, 'reviews'], ['B', 8, 'classical · MPC'], ['C', 6, 'learning-based'], ['D', 7, 'industry · battery']].forEach(([k, n, lab], j) => {
    const bx = 160 + j * 430, by = 820, col = k === 'C' ? C.volt : C.steel;
    for (let i = 0; i < n; i++) {
      const q = seg(t, .6 + j * .3 + i * .08, 1.1 + j * .3 + i * .08, E.back); if (q <= 0) continue;
      const y = by - 60 - i * 36 - (1 - q) * 300;
      const top = [[bx, y], [bx + 70, y - 44], [bx + 300, y - 44], [bx + 230, y], [bx, y]];
      poly(top, 1, { c: col, w: 2.5, fill: '#071c33', tip: false });
      poly([[bx, y], [bx, y + 14], [bx + 230, y + 14], [bx + 230, y], [bx + 300, y - 44], [bx + 300, y - 30], [bx + 230, y + 14]], 1, { c: col, w: 2.5, tip: false });
    }
    const q = seg(t, 1 + j * .3, 1.8 + j * .3);
    text(k, bx, by + 70, { f: 'h', size: 96, c: k === 'C' ? C.volt : C.chalk, p: q });
    text(String(Math.round(n * q)) + ' sources', bx + 90, by + 30, { f: 'bm', size: 30, p: q });
    text(lab, bx + 90, by + 68, { f: 'bl', size: 28, c: C.mute, p: q });
  });
};

// what each family says, with the papers that say it (Literature review §2, §5)
const FAM = [
  ['A', 'Reviews', [['A1 · A4', 'Deep RL is data-hungry and compute-heavy.'], ['A3', 'Safety and the sim-to-real gap are still open.'], ['A2 · A5', 'Battery stress is left out of the objective.']]],
  ['B', 'Classical · MPC', [['B1', 'The industry rule: regen to the limit, friction does the rest.'], ['B2 · B4', 'Fuzzy and game-theory splits are tuned per braking event.'], ['B5', 'MPC looks only a short horizon ahead and needs heavy online compute.']]],
  ['C', 'Learning-based', [['C1', 'SAC penalises battery ageing: the closest work to ours.'], ['C2 · C3', 'TD3 and DDPG see only speed and SOC.'], ['C1–C6', 'No battery temperature, no data cost, no unseen tests.']]],
  ['D', 'Industry · battery', [['D1', 'Tesla limits regen when the battery is cold or full.'], ['D2', 'Bosch guarantees the driver’s braking first.'], ['D5 · D6', 'Regen pulses heat the pack and plate lithium.']]],
];
PLATES.families = t => {
  head(t, 'What the 26 sources taught us.', 'Rules are safe but blind to the battery. Learning adapts, but is data-hungry and often drops the safety guarantee.');
  FAM.forEach(([k, lab, items], j) => {
    const cx = 120 + j * 440, col = k === 'C' ? C.volt : C.chalk, q = seg(t, 1 + j * .4, 1.6 + j * .4, E.io);
    text(k, cx, 440, { f: 'h', size: 88, c: col, p: q });
    text(lab, cx + 80, 432, { f: 'bm', size: 30, c: col, p: q });
    line(cx, 466, cx + 390, 466, q, { c: k === 'C' ? C.volt : C.steel, w: 2.5, tip: false });
    items.forEach(([ref, s], i) => {
      const y = 520 + i * 150, iq = seg(t, 1.5 + j * .4 + i * .25, 2.6 + j * .4 + i * .25, E.lin);
      text(ref, cx, y, { f: 'mb', size: 22, c: k === 'C' ? C.volt : C.cold, p: iq });
      para(s, cx, y + 40, 380, { size: 28, c: C.steel, p: iq });
    });
  });
};

function icon(k, ix, iy, p, t) {   // K1–K7 pictograms in a 140 box
  const S = { c: C.chalk, w: 3.5 };
  switch (k) {
    case 0: poly([[ix + 56, iy + 120], [ix + 56, iy + 20], [ix + 70, iy + 8], [ix + 84, iy + 20], [ix + 84, iy + 120]], p, S); circle(ix + 70, iy + 136, 26, p, S);
      if (p >= 1) { x.fillStyle = C.heat; x.beginPath(); x.arc(ix + 70, iy + 136, 16, 0, 7); x.fill(); line(ix + 70, iy + 130, ix + 70, iy + 130 - 70 * (.6 + .4 * Math.sin(t * 2)), 1, { c: C.heat, w: 8, tip: false }); } break;
    case 1: rect(ix + 15, iy + 40, 110, 100, p, S); line(ix + 45, iy + 30, ix + 95, iy + 30, p, { ...S, w: 8 }); poly([[ix + 80, iy + 54], [ix + 56, iy + 92], [ix + 84, iy + 92], [ix + 62, iy + 128]], seg(p, .5, 1), { c: C.volt, w: 4 }); break;
    case 2: poly(bez([ix, iy + 140], [ix + 50, iy + 140], [ix + 50, iy + 60], [ix + 120, iy + 60]), p, S); poly([[ix + 120, iy + 100], [ix + 120, iy + 10], [ix + 150, iy + 22], [ix + 120, iy + 34]], seg(p, .5, 1), { c: C.volt, w: 4 }); break;
    case 3: for (let i = 0; i < 4; i++) { poly(arcPts(ix + 70, iy + 130 - i * 26, 55, 0, 6.3, 40).map(([a, b]) => [a, iy + 130 - i * 26 + (b - (iy + 130 - i * 26)) * .26]), seg(p, i * .2, .4 + i * .2), i === 3 ? { c: C.volt, w: 3.5 } : S); } break;
    case 4: poly([[ix + 70, iy + 6], [ix + 128, iy + 28], [ix + 128, iy + 80], [ix + 70, iy + 150], [ix + 12, iy + 80], [ix + 12, iy + 28], [ix + 70, iy + 6]], p, S); circle(ix + 70, iy + 70, 28, seg(p, .5, 1), { c: C.heat, w: 4 }); break;
    case 5: line(ix + 20, iy + 150, ix + 60, iy + 10, p, S); line(ix + 120, iy + 150, ix + 80, iy + 10, p, S); for (let i = 0; i < 3; i++) line(ix + 70, iy + 140 - i * 46, ix + 70, iy + 116 - i * 46, seg(p, .4 + i * .2, .6 + i * .2), { c: C.volt, w: 4, tip: false }); text('?', ix + 112, iy + 50, { f: 'h', size: 52, c: C.volt, p: seg(p, .8, 1) }); break;
    case 6: poly([[ix, iy + 140], [ix + 40, iy + 140], [ix + 40, iy + 100], [ix + 80, iy + 100], [ix + 80, iy + 60], [ix + 120, iy + 60], [ix + 120, iy + 20]], p, S); hatch(rectPts(ix, iy + 100, 40, 40), seg(p, .5, 1), { c: C.volt, gap: 10 }); break;
  }
}
const KS = [['battery temp', 'as an input'], ['battery stress', 'in the goal'], ['looks ahead', 'whole drive'], ['data cost', 'reported'], ['braking always', 'delivered'], ['tested on', 'unseen driving'], ['beats a', 'one-step rival']];
PLATES.criteria = t => {
  head(t, 'Seven things a good regen controller must do.', 'Each of the 13 controller papers was scored Yes, Partial or No on all seven.');
  KS.forEach(([a, b], i) => {
    const ix = 150 + i * 240, q = seg(t, .8 + i * .22, 1.8 + i * .22, E.io);
    icon(i, ix, 400, q, t);
    text('K' + (i + 1), ix + 70, 640, { f: 'h', size: 52, align: 'center', p: seg(t, 1.2 + i * .22, 1.8 + i * .22) });
    text(a, ix + 70, 690, { f: 'b', size: 26, c: C.steel, align: 'center', p: seg(t, 1.4 + i * .22, 2 + i * .22) });
    text(b, ix + 70, 724, { f: 'b', size: 26, c: C.steel, align: 'center', p: seg(t, 1.4 + i * .22, 2 + i * .22) });
  });
};

const ROWS = { B1: 'NNNSYNN', B2: 'NNNSYNN', B3: 'NNNSYNN', B4: 'NNNSYNN', B5: 'NNPSYNN', B6: 'NNNSYNN', B7: 'NNNSYNN', C1: 'NYPNNNY', C2: 'NNNNNNY', C3: 'NNNNNNN', C4: 'NNNSNNN', C5: 'PNNSYNN', C6: 'NNNNNNN' };
PLATES.matrix = t => {
  head(t, 'Four columns stay empty.');
  const cw = 118, ch = 44, x0 = 260, y0 = 330;
  ['K1', 'K2', 'K3', 'K4', 'K5', 'K6', 'K7'].forEach((k, j) => text(k, x0 + j * cw + cw / 2, y0 - 20, { f: 'h7', size: 28, align: 'center', p: seg(t, .4 + j * .05, .9 + j * .05) }));
  Object.entries(ROWS).forEach(([id, s], i) => {
    const y = y0 + i * ch + (id[0] === 'C' ? 16 : 0);
    text(id, x0 - 24, y + 31, { f: 'm', size: 24, c: C.mute, align: 'right', p: seg(t, .5 + i * .06, .9 + i * .06) });
    [...s].forEach((c, j) => {
      const q = seg(t, .7 + i * .06 + j * .03, 1 + i * .06 + j * .03); if (q <= 0) return;
      const cx = x0 + j * cw + 6, cy = y + 6, cwid = cw - 12, chh = ch - 12;
      x.globalAlpha = q;
      if (c === 'Y') { x.fillStyle = C.volt; x.fillRect(cx, cy, cwid, chh); }
      else if (c === 'P') hatch(rectPts(cx, cy, cwid, chh), 1, { c: C.volt, gap: 9, a: q });
      else if (c === 'S') hatch(rectPts(cx, cy, cwid, chh), 1, { c: C.dim, gap: 9, a: q });
      x.globalAlpha = q; sty({ c: C.dim, w: 1.5, a: q }); x.strokeRect(cx, cy, cwid, chh); x.globalAlpha = 1;
    });
  });
  const yb = y0 + 13 * ch + 16;
  [0, 1, 0, 0, 8, 0, 2].forEach((n, j) => {
    const empty = [0, 2, 3, 5].includes(j), q = seg(t, 2.2 + (empty ? .25 * [0, 2, 3, 5].indexOf(j) : 0), 2.8 + (empty ? .25 * [0, 2, 3, 5].indexOf(j) : 0));
    text(n + ' yes', x0 + j * cw + cw / 2, yb + 44, { f: 'mb', size: 24, c: empty ? C.heat : C.mute, align: 'center', p: q });
    if (empty) rect(x0 + j * cw + 1, y0 - 56, cw - 2, yb - y0 + 116, q, { c: C.heat, w: 3 });
  });
  const lx = x0 + 7 * cw + 80;
  [['yes', 'Y'], ['partial', 'P'], ['no', 'N'], ['not stated', 'S']].forEach(([l, c], i) => {
    const q = seg(t, 1.6 + i * .1, 2 + i * .1), ly = y0 + i * 56;
    x.globalAlpha = q; if (c === 'Y') { x.fillStyle = C.volt; x.fillRect(lx, ly, 56, 30); } else if (c !== 'N') hatch(rectPts(lx, ly, 56, 30), 1, { c: c === 'P' ? C.volt : C.dim, gap: 9 });
    sty({ c: C.dim, w: 1.5, a: q }); x.strokeRect(lx, ly, 56, 30); x.globalAlpha = 1;
    text(l, lx + 76, ly + 24, { f: 'm', size: 24, c: C.steel, p: q });
  });
  para('Nobody feeds battery temperature in, nobody looks ahead, nobody reports the data cost, and nobody tests on unseen driving.', lx, y0 + 320, 560, { size: 34, c: C.chalk, p: seg(t, 3, 5, E.lin) });
};

PLATES.gap = t => {
  const s1 = 'No published controller meets', q = seg(t, .2, 1.6, E.lin);
  text(s1, 120, 420, { f: 'h', size: 104, p: q, mode: 'type' });
  const ks = ['K1', 'K3', 'K4', 'K6'];
  let gx = 120;
  ks.forEach((k, i) => {
    const kq = seg(t, 1.8 + i * .3, 2.2 + i * .3, E.back);
    if (kq > 0) { x.save(); x.translate(gx + 90, 560); x.scale(kq, kq); text(k, 0, 0, { f: 'h', size: 120, c: C.heat, align: 'center' }); x.restore(); }
    gx += 260;
  });
  [['battery temperature', 0], ['look-ahead', 1], ['data cost', 2], ['unseen driving', 3]].forEach(([s, i]) => text(s, 210 + i * 260, 640, { f: 'm', size: 24, c: C.steel, align: 'center', p: seg(t, 2.2 + i * .3, 2.8 + i * .3) }));
  para('These four gaps are the problem we chose.', 120, 820, 1200, { size: 40, c: C.steel, p: seg(t, 3.4, 4.4, E.lin) });
};

PLATES.reqs = t => {
  head(t, 'Gaps become five requirements.');
  const K = [['K1', 0], ['K3', 0], ['K2', 1], ['K5', 2], ['K4', 3], ['K6', 4], ['K7', 4]];
  const RS = [['R1', 'Use battery temperature and charge; plan for later limits'], ['R2', 'Trade recovered energy against battery stress'], ['R3', 'Never under-deliver the requested braking'], ['R4', 'Learn from a small simulation budget'], ['R5', 'Prove it on unseen driving against a one-step rival']];
  K.forEach(([k, r], i) => {
    const ky = 330 + i * 84, ry = 350 + r * 126;
    text(k, 140, ky + 10, { f: 'h7', size: 36, p: seg(t, .3 + i * .08, .8 + i * .08) });
    const pts = bez([220, ky], [560, ky], [560, ry], [860, ry]);
    poly(pts, seg(t, 1 + i * .12, 2 + i * .12, E.io), { c: C.volt, w: 2.5 });
    if (t > 2.4) flow(pts, t + i * .3, { c: C.volt, n: 3, speed: .35, r: 3.5, a: .8 });
  });
  RS.forEach(([r, s], i) => {
    const ry = 350 + i * 126, q = seg(t, 1.8 + i * .15, 2.6 + i * .15);
    circle(872, ry, 11, q, { c: C.volt, w: 3, fill: C.volt, tip: false });
    text(r, 910, ry + 14, { f: 'h', size: 44, c: C.volt, p: q });
    text(s, 1010, ry + 12, { f: 'b', size: 34, p: q });
  });
};

PLATES.ps = t => {
  text('The problem statement', 120, 200, { f: 'h7', size: 40, c: C.mute, p: seg(t, .1, .8) });
  const parts = [['Design a reinforcement-learning controller for regenerative braking that splits braking between motor and friction while', null],
    ['accounting for battery thermal and charge state over the whole drive,', 'R1'], ['limiting high-current battery stress', 'R2'], ['and', null],
    ['never compromising the requested deceleration,', 'R3'], ['learned from a limited budget of simulator episodes.', 'R4']];
  const fs = 54, lh = 98, maxW = 1660; x.font = font('hi', fs);
  const sp = x.measureText(' ').width, words = [];
  let lx = 0, ly = 0;
  parts.forEach(([s, r]) => s.split(' ').forEach((w, j) => { x.font = font(r ? 'h7' : 'hi', fs); const ww = x.measureText(w).width; if (lx + ww > maxW) { lx = 0; ly += lh; } words.push({ w, lx, ly, ww, r, first: j === 0 }); lx += ww + sp; }));
  const n = words.length;
  words.forEach((o, i) => {
    const q = E.o3(cl(seg(t, .6, 6, E.lin) * (n + 4) / 4 - i / 4)); if (q <= 0) return;
    x.font = font(o.r ? 'h7' : 'hi', fs); x.fillStyle = o.r ? C.chalk : C.steel; x.globalAlpha = q;
    x.fillText(o.w, 120 + o.lx, 340 + o.ly + (1 - q) * 16); x.globalAlpha = 1;
    if (o.r) {
      const uq = seg(t, .6 + (i + 4) / (n + 4) * 5.4, 1.2 + (i + 4) / (n + 4) * 5.4);
      line(120 + o.lx - 6, 340 + o.ly + 16, 120 + o.lx + o.ww + 10, 340 + o.ly + 16, uq, { c: C.volt, w: 4, tip: false });
      if (o.first) text(o.r, 120 + o.lx, 340 + o.ly - 54, { f: 'mb', size: 24, c: C.volt, p: uq });
    }
  });
  text('R5 → the evaluation: unseen drive cycles, against a one-step baseline.', 120, 940, { f: 'm', size: 26, c: C.mute, p: seg(t, 5.5, 6.5) });
};

// ================================================================== III · PHYSICS
PLATES.fbd = t => {
  head(t, 'Five forces on a braking car.');
  const sl = .07, x0 = 60, y0 = 640, x1 = 1860, y1 = y0 + (x1 - x0) * sl, a = Math.atan(sl);
  line(x0, y0, x1, y1, seg(t, .3, 1.3, E.io), { c: C.chalk, w: 4 });
  hatch([[x0, y0], [x1, y1], [x1, 1000], [x0, 1000]], seg(t, .8, 1.8), { c: C.dim, gap: 16 });
  const cx = 1000, cy = y0 + (cx - x0) * sl;
  car(cx, cy - 2, .72, a, seg(t, .9, 2), {}, -t * 3);
  const loc = (lx, ly) => [cx + (lx * Math.cos(a) - ly * Math.sin(a)) * .72, cy + (lx * Math.sin(a) + ly * Math.cos(a)) * .72];
  const F = [ // [from local, to local, colour, width, label, value, label at, delay]
    [[-420, -200], [-760, -200], C.chalk, 4, 'F_drag  ½ρC_dAv²', fmt(P.drag60) + ' N', [-760, -300]],
    [[-420, -110], [-1140, -110], C.heat, 8, 'F_brake', 'whatever stops the car', [-1140, -72]],
    [[-300, -10], [-520, -10], C.chalk, 4, 'F_roll  C_rr·m·g', fmt(P.roll) + ' N', [-640, 70]],
    [[430, -110], [800, -110], C.cold, 6, 'm·g·sin θ, pushes downhill', fmt(P.grade7) + ' N', [470, -190]],
  ];
  F.forEach(([f, to, c, w, l1, l2, lp], i) => {
    const q = seg(t, 2 + i * .45, 2.7 + i * .45, E.o5), [ax, ay] = loc(...f), [bx, by] = loc(...to);
    arrow(ax, ay, bx, by, q, { c, w });
    const [lx, ly] = loc(...lp);
    text(l1, lx, ly, { f: 'm', size: 24, c, p: seg(t, 2.4 + i * .45, 3 + i * .45) });
    text(l2, lx, ly + 34, { f: 'h7', size: 30, p: seg(t, 2.5 + i * .45, 3.1 + i * .45) });
  });
  const [wx, wy] = loc(0, -150);
  arrow(wx, wy, wx, wy + 230, seg(t, 3.9, 4.5, E.o5), { c: C.chalk, w: 4 });
  text('m·g  ' + fmt(m * g / 1000, 1) + ' kN', wx + 20, wy + 220, { f: 'm', size: 24, p: seg(t, 4.2, 4.8) });
  text('m·dv/dt = F_traction − F_brake − F_drag − F_roll − m·g·sin θ', 120, 940, { f: 'm', size: 32, mode: 'type', p: seg(t, 4.6, 6.4, E.lin) });
  text('values at 60 km/h · slope drawn at the true 7 %', 1800, 270, { f: 'm', size: 22, c: C.mute, align: 'right', p: seg(t, 1, 1.6) });
};

PLATES.gears = t => {
  // two 3:1 stages; the hidden stage is dashed, as on a drawing
  const ox = 380, oy = 400, spd = t * 1.6, b = seg(t, .2, 1.8, E.io);
  gear(ox, oy, 12, 66, spd, b, { c: C.volt, w: 3, hub: 18 });
  gear(ox + 264, oy, 36, 198, -spd / 3 + .09, b, { c: C.steel, w: 2.5, dash: [10, 8], tip: false });
  gear(ox + 264, oy, 12, 66, -spd / 3, b, { c: C.chalk, w: 3, hub: 18 });
  const g2x = ox + 264 + 264 * Math.cos(.87), g2y = oy + 264 * Math.sin(.87);
  gear(g2x, g2y, 36, 198, spd / 9 + .05, b, { c: C.chalk, w: 3, hub: 40, holes: 6 });
  line(ox - 120, oy, ox + 520, oy, b, { c: C.steel, w: 1.5, dash: [30, 8, 4, 8], tip: false, a: .7 });
  // torque counter riding along the train
  const tq = seg(t, 2, 4.4, E.io), val = lerp(M.peak_torque_Nm, P.wheelT, tq);
  text('motor', ox, oy - 120, { f: 'm', size: 24, c: C.volt, align: 'center', p: seg(t, 1.2, 1.8) });
  text(fmt(M.peak_torque_Nm) + ' N·m', ox, oy - 90, { f: 'h7', size: 32, c: C.volt, align: 'center', p: seg(t, 1.2, 1.8) });
  text('wheel', 330, 850, { f: 'm', size: 24, c: C.mute, align: 'center', p: seg(t, 2, 2.6) });
  text(fmt(val) + ' N·m', 330, 910, { f: 'h', size: 56, c: C.volt, align: 'center', p: seg(t, 2, 2.6) });
  text('× 3', ox + 132, oy + 120, { f: 'm', size: 28, align: 'center', p: seg(t, 1.6, 2) });
  text('× 3', ox + 400, oy + 190, { f: 'm', size: 28, align: 'center', p: seg(t, 1.8, 2.2) });
  head(t, 'Nine motor turns, one wheel turn.', null, { x: 1080, y: 330, size: 60, maxW: 740 });
  text('T_wheel = T_motor × G × η', 1080, 470, { f: 'm', size: 34, p: seg(t, 1, 1.6) });
  text('= 250 × 9 × 0.97 = ' + fmt(P.wheelT) + ' N·m', 1080, 520, { f: 'm', size: 34, c: C.volt, p: seg(t, 1.4, 2) });
  para(`At 60 km/h the wheel turns at ${fmt(P.ww60)} rad/s and the motor at ${fmt(P.wm60)} rad/s. Every torque in this deck is measured at the wheel.`, 1080, 600, 700, { size: 32, c: C.steel, p: seg(t, 2, 3.4, E.lin) });
};

PLATES.motor = t => {
  head(t, 'Flat torque, then flat power.', 'The same machine drives and brakes. Above base speed it runs out of power, not torque.');
  const wmax = M.max_speed_rpm * 2 * Math.PI / 60;
  const { X, Y } = axes({ x0: 220, y0: 360, w: 1450, h: 460, xr: [0, wmax], yr: [0, 300], xt: [0, 200, 400, 600, 800, 1000, 1200], yt: [0, 100, 200, 300], xl: 'motor speed ω  [rad/s]', yl: 'max torque  [N·m]' }, seg(t, .3, 1.6, E.lin));
  hatch([[X(0), Y(0)], [X(0), Y(300)], [X(P.baseW), Y(300)], [X(P.baseW), Y(0)]], seg(t, 2.4, 3.2), { c: C.volt, gap: 14, a: .35 });
  const pts = curve(Tmax, 0, wmax, 240, X, Y), k = seg(t, 1.4, 3.6, E.io);
  poly(pts, k, { c: C.volt, w: 5 });
  line(X(P.baseW), Y(0), X(P.baseW), Y(300), seg(t, 2.6, 3.2), { c: C.steel, w: 2, dash: [8, 8], tip: false });
  text(`base speed ${fmt(P.baseW)} rad/s ≈ ${fmt(P.baseKmh)} km/h`, X(P.baseW) + 16, Y(285), { f: 'm', size: 24, p: seg(t, 3, 3.6) });
  text('TORQUE-LIMITED', X(P.baseW / 2), Y(140), { f: 'mb', size: 26, c: C.volt, align: 'center', p: seg(t, 3.2, 3.8) });
  text('POWER-LIMITED · 110 kW', X(830), Y(190), { f: 'mb', size: 26, c: C.volt, align: 'center', p: seg(t, 3.5, 4.1) });
  if (t > 3.6) { const u = ((t - 3.6) / 5) % 1, [px, py] = at(pts, u); circle(px, py, 10, 1, { c: C.chalk, w: 3, fill: C.chalk, tip: false }); }
};

PLATES.limits = t => {
  head(t, 'Four limits. The smallest one wins.');
  const { X, Y } = axes({ x0: 220, y0: 300, w: 1300, h: 540, xr: [0, 160], yr: [0, 2600], xt: [0, 20, 40, 60, 80, 100, 120, 140, 160], yt: [0, 500, 1000, 1500, 2000, 2500], xl: 'vehicle speed  [km/h]', yl: 'wheel torque  [N·m]' }, seg(t, .2, 1.4, E.lin));
  const vs = 320, clip = y => Math.min(y, 2600);
  hatch([[X(0), Y(0)], [X(0), Y(2600)], [X(15), Y(2600)], [X(15), Y(0)]], seg(t, 3.6, 4.2), { c: C.dim, gap: 12 });
  poly(curve(v => clip(regen(v).motor), 0, 160, vs, X, Y), seg(t, 1.2, 2.6, E.io), { c: C.chalk, w: 3 });
  poly(curve(v => clip(regen(v).batt), 18.5, 160, vs, X, Y), seg(t, 2.4, 3.6, E.io), { c: C.cold, w: 3 });
  const env = curve(v => regen(v).lim, 0, 160, vs, X, Y);
  if (t > 4.2) { x.globalAlpha = .1 * seg(t, 4.2, 5); x.fillStyle = C.volt; x.beginPath(); env.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.lineTo(X(160), Y(0)); x.lineTo(X(0), Y(0)); x.fill(); x.globalAlpha = 1; }
  poly(env, seg(t, 4.2, 5.8, E.io), { c: C.volt, w: 6 });
  const L1 = (s1, s2, lx, ly, c, a0) => { text(s1, lx, ly, { f: 'mb', size: 24, c, p: seg(t, a0, a0 + .6) }); text(s2, lx, ly + 30, { f: 'm', size: 22, c: C.steel, p: seg(t, a0 + .1, a0 + .7) }); };
  L1('① MOTOR', 'torque, then power', X(122), Y(regen(122).motor) - 60, C.chalk, 2.2);
  L1('② BATTERY CURRENT', `≤ ${fmt(Ichg)} A of charge`, X(50), Y(2500), C.cold, 3.2);
  L1('③ SOC, TEMPERATURE', 'next sheet', X(122), Y(2350), C.steel, 3.4);
  L1('④ LOW SPEED', 'fades out', X(1), Y(2500) - 0, C.chalk, 4);
  text('what you get = min(①, ②) × fades', X(62), Y(260), { f: 'mb', size: 26, c: C.volt, p: seg(t, 5.4, 6) });
  const q = seg(t, 5.8, 6.4, E.back), px = X(50), py = Y(regen(50).lim);
  if (q > 0) { circle(px, py, 12 * q, 1, { c: C.volt, w: 3, fill: C.volt, tip: false });
    text(`50 km/h → ${fmt(regen(50).lim)} N·m ≈ ${fmt(P.decel50, 2)} g`, px + 26, py - 22, { f: 'm', size: 26, p: q }); }
  text('25 °C, SOC 50 %', 1520, 270, { f: 'm', size: 22, c: C.mute, align: 'right', p: seg(t, 1, 1.6) });
};

PLATES.derate = t => {
  head(t, 'A full, cold or hot battery refuses charge.');
  const a = axes({ x0: 200, y0: 360, w: 640, h: 340, xr: [0, 1], yr: [0, 1.1], xt: [0, .25, .5, .75, 1], yt: [0, 1], xf: v => fmt(v * 100) + '%', xl: 'state of charge', yl: 'f_SOC' }, seg(t, .2, 1.3, E.lin));
  const sp = curve(s => interp(L.f_soc.x, L.f_soc.y, s), 0, 1, 200, a.X, a.Y);
  poly(sp, seg(t, 1.2, 2.4, E.io), { c: C.volt, w: 5 });
  hatch([[a.X(.9), a.Y(0)], [a.X(.9), a.Y(1.1)], [a.X(1), a.Y(1.1)], [a.X(1), a.Y(0)]], seg(t, 2.2, 2.8), { c: C.heat, gap: 10, a: .7 });
  text('full → no room', a.X(.88), a.Y(.5), { f: 'm', size: 24, c: C.heat, align: 'right', p: seg(t, 2.6, 3.2) });
  const b = axes({ x0: 1040, y0: 360, w: 700, h: 340, xr: [-20, 60], yr: [0, 1.1], xt: [-20, 0, 15, 40, 50, 60], yt: [0, 1], xf: v => v + '°', xl: 'battery temperature  [°C]', yl: 'f_T' }, seg(t, .6, 1.7, E.lin));
  const tp = curve(T => interp(L.f_temp.x, L.f_temp.y, T), -20, 60, 320, b.X, b.Y);
  poly(tp, seg(t, 1.6, 2.8, E.io), { c: C.volt, w: 5 });
  hatch([[b.X(-20), b.Y(0)], [b.X(-20), b.Y(1.1)], [b.X(15), b.Y(1.1)], [b.X(15), b.Y(0)]], seg(t, 2.6, 3.2), { c: C.cold, gap: 10, a: .5 });
  hatch([[b.X(40), b.Y(0)], [b.X(40), b.Y(1.1)], [b.X(60), b.Y(1.1)], [b.X(60), b.Y(0)]], seg(t, 2.8, 3.4), { c: C.heat, gap: 10, a: .5 });
  text('cold: lithium plating', b.X(-2), b.Y(.78), { f: 'm', size: 22, c: C.cold, align: 'center', p: seg(t, 3, 3.6) });
  text('hot: ageing', b.X(50), b.Y(.78), { f: 'm', size: 22, c: C.heat, align: 'center', p: seg(t, 3.2, 3.8) });
  // a probe sweeps both curves
  if (t > 3.6) { const u = (Math.sin((t - 3.6) * .7 - 1.57) + 1) / 2;
    const [p1x, p1y] = at(sp, u), [p2x, p2y] = at(tp, u);
    circle(p1x, p1y, 10, 1, { c: C.chalk, fill: C.chalk, tip: false }); circle(p2x, p2y, 10, 1, { c: C.chalk, fill: C.chalk, tip: false }); }
  para('Regen fades from 90 % SOC to none at 98 %. Full charging current only between 15 and 40 °C.', 200, 880, 1500, { size: 34, c: C.steel, p: seg(t, 3.4, 4.6, E.lin) });
};

// one braking event simulated with the config lags, played back in real time
const BL = (() => {
  const dt = .005, Tf = D.vehicle.friction_brake.lag_s, Tm = M.torque_lag_s; let reg = 0, fr = 0; const rows = [];
  for (let i = 0; i <= 1400; i++) { const tt = i * dt;
    const req = tt < .4 ? 0 : tt < 1 ? (tt - .4) / .6 : tt < 5.6 ? 1 : tt < 6.2 ? (6.2 - tt) / .6 : 0;
    const lim = tt < 3.2 ? .75 : tt < 3.35 ? .75 * (3.35 - tt) / .15 : 0, cmd = Math.min(req, lim);
    reg += (cmd - reg) * dt / Tm; fr += (Math.max(0, req - reg) - fr) * dt / Tf; rows.push([tt, req, reg, fr]); }
  return rows;
})();
PLATES.blend = t => {
  head(t, 'Friction fills whatever regen leaves.');
  const { X, Y } = axes({ x0: 200, y0: 320, w: 1150, h: 480, xr: [0, 7], yr: [0, 1.15], xt: [0, 1, 2, 3, 4, 5, 6, 7], yt: [], xl: 'time  [s]', yl: 'brake torque, share of the request' }, seg(t, .2, 1.2, E.lin));
  const now = cl((t - 1.2) * 1.0, 0, 7), rows = BL.filter(r => r[0] <= now);
  if (rows.length > 1) {
    const area = (f, fill, a) => { x.globalAlpha = a; x.fillStyle = fill; x.beginPath(); x.moveTo(X(0), Y(0)); rows.forEach(r => x.lineTo(X(r[0]), Y(f(r)))); x.lineTo(X(rows[rows.length - 1][0]), Y(0)); x.fill(); x.globalAlpha = 1; };
    x.save(); x.beginPath(); x.moveTo(X(0), Y(0)); rows.forEach(r => x.lineTo(X(r[0]), Y(r[2] + r[3]))); x.lineTo(X(rows[rows.length - 1][0]), Y(0)); x.clip();
    hatch([[X(0), Y(0)], [X(0), Y(1.15)], [X(7), Y(1.15)], [X(7), Y(0)]], 1, { c: C.heat, gap: 12, a: .8 }); x.restore();
    area(r => r[2], C.volt, .6);
    poly(rows.map(r => [X(r[0]), Y(r[1])]), 1, { c: C.chalk, w: 3, tip: false });
    poly(rows.map(r => [X(r[0]), Y(r[2] + r[3])]), 1, { c: C.heat, w: 3, tip: false });
    line(X(now), Y(0), X(now), Y(1.15), now < 7 ? 1 : 0, { c: C.cold, w: 2, a: .8, tip: false });
  }
  text('REGEN → battery', X(1.9), Y(.33), { f: 'mb', size: 26, align: 'center', p: seg(t, 2.6, 3.2) });
  text('FRICTION → heat', X(2.2), Y(.88), { f: 'mb', size: 26, c: C.heat, align: 'center', p: seg(t, 2.8, 3.4) });
  text('driver request T_req', X(4.6), Y(1.08), { f: 'm', size: 24, align: 'center', p: seg(t, 2, 2.6) });
  const q = seg(t, 4.8, 5.4, E.back);
  if (q > 0) { const lx = X(3.42), ly = Y(.86); circle(lx, ly, 66 * q, 1, { c: C.chalk, w: 3, tip: false });
    poly(bez([lx + 50, ly + 40], [X(5), Y(.5)], [X(6.5), Y(.45)], [1400, Y(.45)]), seg(t, 5.2, 5.8), { c: C.steel, w: 1.5 });
    text('DEFICIT', 1410, Y(.45) + 10, { f: 'h', size: 40, c: C.heat, p: seg(t, 5.6, 6.2) });
    para(`Regen drops out; friction needs ${D.vehicle.friction_brake.lag_s} s to catch up (the motor reacts in ${M.torque_lag_s} s).`, 1410, Y(.45) + 54, 400, { size: 26, c: C.steel, p: seg(t, 5.8, 7, E.lin) }); }
  text('illustration simulated from the config lags, not a logged episode', 1350, 270, { f: 'm', size: 20, c: C.mute, align: 'right', p: seg(t, 1, 1.6) });
};

PLATES.safety = t => {
  head(t, 'Every policy stops the car the same way.', 'The policy only moves energy between battery and pads. Deceleration is never its job.');
  const q = k => seg(t, .4 + k * .25, 1.1 + k * .25, E.io);
  rect(120, 520, 240, 130, q(0), { c: C.chalk, w: 3 }); text('DRIVER', 240, 580, { f: 'mb', size: 30, align: 'center', p: q(0) }); text('T_req', 240, 620, { f: 'm', size: 24, c: C.steel, align: 'center', p: q(0) });
  arrow(360, 585, 470, 585, q(1), { c: C.chalk, w: 3 });
  // the knob: u keeps changing
  const u = Math.round(((Math.sin(t * .8) + 1) / 2) * 10) / 10;
  circle(540, 585, 66, q(1), { c: C.volt, w: 3.5 });
  text('u = ' + u.toFixed(1), 540, 596, { f: 'h7', size: 30, c: C.volt, align: 'center', p: q(1) });
  const top = bez([606, 560], [700, 440], [760, 420], [880, 420]), bot = bez([606, 610], [700, 730], [760, 750], [880, 750]);
  poly(top, q(2), { c: C.volt, w: 3 }); poly(bot, q(2), { c: C.heat, w: 3 });
  rect(890, 360, 280, 120, q(3), { c: C.volt, w: 3 }); text('MOTOR', 1030, 415, { f: 'mb', size: 28, align: 'center', p: q(3) }); text('min(u·T_req, T_rg_max)', 1030, 452, { f: 'm', size: 20, c: C.steel, align: 'center', p: q(3) });
  rect(890, 690, 280, 120, q(3), { c: C.heat, w: 3 }); text('CALIPER', 1030, 745, { f: 'mb', size: 28, align: 'center', p: q(3) }); text('T_req − measured regen', 1030, 782, { f: 'm', size: 20, c: C.steel, align: 'center', p: q(3) });
  line(1030, 480, 1030, 690, q(4), { c: C.steel, w: 2, dash: [8, 8], tip: false });
  if (t > 2) { flow(top, t, { c: C.volt, n: 6, speed: .3 * (u + .2), r: 4 }); flow(bot, t, { c: C.heat, n: 6, speed: .3 * (1.2 - u), r: 4 }); }
  // stacked bar: the split moves, the total does not
  const bx = 1380, by = 380, bh = 430, bw = 150, rg = u * bh, k = q(5);
  if (k > 0) {
    x.globalAlpha = k; x.fillStyle = C.volt; x.fillRect(bx, by + bh - rg, bw, rg);
    hatch(rectPts(bx, by, bw, bh - rg), 1, { c: C.heat, gap: 12 }); x.globalAlpha = 1;
    rect(bx, by, bw, bh, 1, { c: C.chalk, w: 3, tip: false });
    line(bx - 30, by, bx + bw + 30, by, 1, { c: C.chalk, w: 3, tip: false });
    text('total = T_req', bx + bw + 40, by + 8, { f: 'mb', size: 24, p: k });
    text('regen', bx + bw + 40, by + bh - 10, { f: 'm', size: 24, c: C.volt, p: k });
    text('friction', bx + bw + 40, by + 60, { f: 'm', size: 24, c: C.heat, p: k });
  }
};

PLATES.circuit = t => {
  head(t, 'A voltage source, a resistor, and a slow lag.', null, { x: 1180, y: 300, size: 56, maxW: 660 });
  text('V = OCV(SOC) − I·R0(T) − V1', 1180, 530, { f: 'm', size: 32, p: seg(t, 1, 1.6) });
  para(`${B.cells_series} cells · ${fmt(B.v_nom)} V · ${fmt(B.q_nom_Ah)} Ah. 1 C = ${fmt(B.q_nom_Ah)} A, a full charge in an hour.`, 1180, 610, 620, { size: 32, c: C.steel, p: seg(t, 1.6, 2.8, E.lin) });
  const S = { c: C.chalk, w: 3.5 }, o = [150, 330];
  const P2 = pts => pts.map(([a, b]) => [a + o[0], b + o[1]]);
  const zig = (x0, y0, n, w) => Array.from({ length: n * 2 + 1 }, (_, i) => [x0 + i * w / (n * 2), y0 + (i % 2 ? (i % 4 === 1 ? -22 : 22) : 0)]);
  const loop = P2([[60, 420], [60, 330]]), top = P2([[60, 270], [60, 140], [180, 140]]);
  poly(loop, seg(t, .3, .6), S); poly(top, seg(t, .5, .9), S);
  [[30, 330, 90], [45, 300, 75], [30, 270, 90]].forEach(([a, y, b], i) => line(o[0] + a, o[1] + y, o[0] + b, o[1] + y, seg(t, .4, .7), { ...S, w: i === 1 ? 3 : 6 }));
  poly(P2([[180, 140], ...zig(180, 140, 3, 150), [380, 140]]), seg(t, .8, 1.4), S);
  poly(P2([[380, 140], [380, 60], [460, 60]]), seg(t, 1.3, 1.6), S); poly(P2([[380, 140], [380, 220], [460, 220]]), seg(t, 1.3, 1.6), S);
  poly(P2([[460, 60], ...zig(460, 60, 2, 140), [640, 60]]), seg(t, 1.5, 2), S);
  poly(P2([[460, 220], [535, 220]]), seg(t, 1.5, 1.8), S); line(o[0] + 535, o[1] + 190, o[0] + 535, o[1] + 250, seg(t, 1.7, 1.9), S); line(o[0] + 560, o[1] + 190, o[0] + 560, o[1] + 250, seg(t, 1.7, 1.9), S); poly(P2([[560, 220], [640, 220]]), seg(t, 1.8, 2), S);
  poly(P2([[640, 60], [640, 220]]), seg(t, 1.9, 2.1), S); poly(P2([[640, 140], [820, 140]]), seg(t, 2, 2.3), S);
  poly(P2([[60, 420], [820, 420]]), seg(t, 2.1, 2.6), S);
  circle(o[0] + 830, o[1] + 140, 10, seg(t, 2.3, 2.5), { ...S, fill: '#031020', tip: false }); circle(o[0] + 830, o[1] + 420, 10, seg(t, 2.6, 2.8), { ...S, fill: '#031020', tip: false });
  text('+', o[0] + 860, o[1] + 152, { f: 'h7', size: 40, p: seg(t, 2.4, 2.8) }); text('−', o[0] + 860, o[1] + 432, { f: 'h7', size: 40, p: seg(t, 2.6, 3) });
  const L2 = (s, a, b, c, d0, al) => text(s, o[0] + a, o[1] + b, { f: 'm', size: 24, c: c || C.chalk, align: al || 'center', p: seg(t, d0, d0 + .6) });
  L2('R0 ' + B.R0_25C_ohm + ' Ω', 280, 200, null, 2.8); L2('×2 at 0 °C', 280, 230, C.steel, 2.9);
  L2('R1 ' + B.R1_ohm + ' Ω', 550, 20, null, 3); L2('C1 ' + fmt(B.C1_F) + ' F', 548, 290, null, 3.1); L2('τ = R1·C1 = ' + fmt(P.tau) + ' s', 548, 322, C.cold, 3.2);
  L2('OCV(SOC)', 90, 380, null, 3.3, 'left'); L2('3.0–4.18 V/cell', 90, 410, C.steel, 3.4, 'left');
  // charging current flows into the + terminal and round the loop
  const path = P2([[820, 140], [640, 140], [640, 60], [460, 60], [380, 60], [380, 140], [180, 140], [60, 140], [60, 270], [60, 330], [60, 420], [820, 420]]);
  if (t > 3.4) flow(path, t, { c: C.cold, n: 18, speed: .12, r: 5 });
  text('charging current', o[0] + 820, o[1] + 470, { f: 'm', size: 22, c: C.cold, align: 'right', p: seg(t, 3.6, 4.2) });
};

PLATES.heat = t => {
  head(t, 'Heat goes in fast and leaves slowly.');
  // time-lapse at 1 C: 1 s on screen = 2 min of driving
  const tau = B.C_th_J_per_K / B.hA_W_per_K, sim = cl(t - 2, 0, 9) * 120, dT = P.heat1C / B.hA_W_per_K * (1 - Math.exp(-sim / tau));
  const px = 640, py = 380, cw = 70, chh = 66;
  rect(px, py, 640, 340, seg(t, .3, 1.2, E.io), { c: C.chalk, w: 3 });
  for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) {
    const q = seg(t, .8 + (r * 8 + c) * .015, 1.1 + (r * 8 + c) * .015); if (q <= 0) continue;
    const k = cl(dT / 12 - r * .08 + hash(r * 8 + c) * .1);
    x.globalAlpha = q * (.25 + .6 * k); x.fillStyle = k > .5 ? C.heat : C.cold; x.fillRect(px + 22 + c * 76, py + 22 + r * 78, cw, chh); x.globalAlpha = 1;
    rect(px + 22 + c * 76, py + 22 + r * 78, cw, chh, q, { c: C.steel, w: 1.5, tip: false });
  }
  const inn = [[140, 550], [620, 550]], out = [[1300, 550], [1600, 550]];
  line(140, 550, 620, 550, seg(t, 1.2, 1.8), { c: C.heat, w: 2, a: .4, tip: false }); if (t > 2) flow(inn, t, { c: C.heat, n: 12, speed: .9, r: 6 });
  arrow(1300, 550, 1600, 550, seg(t, 1.6, 2.2), { c: C.cold, w: 3 }); if (t > 2) flow(out, t, { c: C.cold, n: 3, speed: .12, r: 4 });
  text('I²·R0', 140, 500, { f: 'h', size: 52, c: C.heat, p: seg(t, 1.2, 1.8) });
  text(fmt(P.heat1C / 1000, 1) + ' kW at 1 C', 140, 610, { f: 'm', size: 26, p: seg(t, 1.4, 2) });
  text('hA·ΔT', 1320, 500, { f: 'h', size: 52, c: C.cold, p: seg(t, 1.6, 2.2) });
  text('only ' + B.hA_W_per_K + ' W/K', 1320, 610, { f: 'm', size: 26, p: seg(t, 1.8, 2.4) });
  text('pack · C_th = ' + fmt(B.C_th_J_per_K / 1000) + ' kJ/K', 960, 770, { f: 'm', size: 24, c: C.steel, align: 'center', p: seg(t, 1, 1.6) });
  // readout
  text('+' + fmt(dT, 1) + ' °C', 960, 900, { f: 'h', size: 90, c: dT > 5 ? C.heat : C.chalk, align: 'right', p: seg(t, 2, 2.4) });
  text(`after ${fmt(sim / 60)} min of steady 1 C charging · would settle ${fmt(P.heat1C / B.hA_W_per_K)} K above the air`, 990, 892, { f: 'm', size: 24, c: C.steel, p: seg(t, 2.2, 2.8) });
};

PLATES.stress = t => {
  head(t, 'Hard, cold or hot charging costs quadratically.');
  const { X, Y } = axes({ x0: 220, y0: 300, w: 1250, h: 540, xr: [0, 1.6], yr: [0, 2.6], xt: [0, .5, 1, 1.5], yt: [0, 1, 2], xf: v => v + ' C', xl: 'charging C-rate  c̄', yl: 'penalty per second' }, seg(t, .2, 1.3, E.lin));
  line(X(R.stress_c0), Y(0), X(R.stress_c0), Y(2.6), seg(t, 1, 1.6), { c: C.steel, w: 2, dash: [8, 8], tip: false });
  text(`free below ${R.stress_c0} C`, X(R.stress_c0) + 16, Y(2.45), { f: 'm', size: 24, p: seg(t, 1.3, 1.9) });
  [[5, C.cold], [25, C.volt], [45, C.heat]].forEach(([T, c], i) => {
    const f = v => R.stress_weight * gT(T) * Math.max(0, v - R.stress_c0) ** 2, pts = curve(f, 0, 1.6, 160, X, Y);
    poly(pts, seg(t, 1.6 + i * .5, 3 + i * .5, E.io), { c, w: 4.5 });
    text(`${T} °C   ×${fmt(gT(T), 2)}`, X(1.6) + 20, Y(f(1.6)) + 8, { f: 'mb', size: 26, c, p: seg(t, 2.8 + i * .5, 3.4 + i * .5) });
    if (t > 4.4) { const u = ((t - 4.4) * .18 + i * .05) % 1, [px, py] = at(pts, u); circle(px, py, 8, 1, { c, fill: c, tip: false }); }
  });
};
})();
