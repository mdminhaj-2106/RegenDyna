// Plates: IV Method, V Building it, VI Results, VII Prototype, thank you.
(() => {
const { W, H, C, x, E, cl, lerp, seg, hash, fmt, font, sty, poly, line, arcPts, circle, rect, rectPts, bez, gear, gearPts, arrow, hatch, flow, at, dim, text, inked, para, head, PLATES } = MO;
const { car, pack, heatWaves, axes, curve } = MO.kit;
const D = window.DECK, dev = D.dev, R = D.reward;
const AG = dev['DQN k=0 + AL'].return, K5 = dev['Dyna k=5 + AL'].return, B1 = dev['B1 max-regen'].return, B3 = dev['B3 myopic'].return, B2 = dev['B2 rule-based'].return, B0 = dev['B0 friction'].return;
const STATUS = { k0_600k: 82.9, plain: 71.5, qblow: 1194, qtrue: 7 };   // docs/STATUS.md and CLARIFICATION_NOTE.md, 6 Oct

// ================================================================== IV · METHOD
PLATES.dial = t => {
  const cx = 560, cy = 560, a0 = -225, a1 = 45, A = i => (a0 + (a1 - a0) * i / 10) * Math.PI / 180;
  for (let i = 0; i <= 10; i++) {
    const a = A(i), q = seg(t, .3 + i * .06, .7 + i * .06);
    line(cx + 270 * Math.cos(a), cy + 270 * Math.sin(a), cx + (i % 5 ? 300 : 316) * Math.cos(a), cy + (i % 5 ? 300 : 316) * Math.sin(a), q, { c: C.steel, w: 3, tip: false });
    text((i / 10).toFixed(1), cx + 366 * Math.cos(a), cy + 10 + 366 * Math.sin(a), { f: 'm', size: 30, c: C.chalk, align: 'center', p: q });
  }
  // the knob clicks through positions, then settles
  const seq = [0, 3, 8, 5, 10, 7], step = cl(Math.floor((t - 1.4) / .55), 0, seq.length - 1), ph = cl(((t - 1.4) / .55) - step);
  const from = seq[Math.max(0, step - 1)], to = seq[step], pos = t < 1.4 ? 0 : lerp(from, to, E.back(cl(ph * 1.6)));
  const rot = A(pos);
  gear(cx, cy, 48, 200, rot * .3, seg(t, .1, 1.2, E.io), { c: C.steel, w: 2.5 });
  circle(cx, cy, 160, seg(t, .4, 1.3, E.io), { c: C.dim, w: 2, fill: '#061a30' });
  if (t > 1) { line(cx, cy, cx + 245 * Math.cos(rot), cy + 245 * Math.sin(rot), 1, { c: C.volt, w: 12, tip: false }); circle(cx, cy, 28, 1, { c: C.volt, fill: C.volt, tip: false }); }
  const val = Math.round(pos * 10) / 100 * 10;
  text('u = ' + (Math.round(pos) / 10).toFixed(1), cx, cy + 420, { f: 'h', size: 64, c: C.volt, align: 'center', p: seg(t, 1, 1.4) });
  head(t, 'One knob, eleven clicks, once a second.', null, { x: 1080, y: 330, size: 60, maxW: 740 });
  para('u is the share of braking the motor does. Friction always does the rest.', 1080, 500, 700, { size: 36, c: C.steel, p: seg(t, 1, 2.4, E.lin) });
  text('u ∈ {0, 0.1, …, 1.0}  ·  1 Hz while braking', 1080, 660, { f: 'm', size: 28, c: C.chalk, p: seg(t, 2.2, 2.8) });
};

PLATES.reward = t => {
  head(t, 'One gain, four costs, every second.');
  const fx = 820, fy = 380, costs = [['stress', R.stress_weight, 'charge rate above ' + R.stress_c0 + ' C'], ['over-temp', R.overtemp_weight, 'above ' + R.overtemp_limit_C + ' °C'], ['chatter', R.chatter_weight, 'jumping u'], ['deficit²', R.deficit_weight, 'braking shortfall']];
  // the beam answers each weight as it lands
  let tilt = 0; const land = i => 2 + i * .5;
  tilt += -.09 * seg(t, 1.4, 2, E.el);
  costs.forEach((_, i) => tilt += .024 * seg(t, land(i), land(i) + .7, E.el));
  const ex = Math.cos(tilt) * 420, ey = Math.sin(tilt) * 420;
  poly([[fx - 70, 860], [fx, 760], [fx + 70, 860], [fx - 70, 860]], seg(t, .2, .8), { c: C.chalk, w: 3, tip: false }); hatch([[fx - 70, 860], [fx, 760], [fx + 70, 860]], seg(t, .5, 1), { c: C.dim, gap: 10 });
  line(fx, 760, fx, fy, seg(t, .4, 1), { c: C.chalk, w: 6, tip: false });
  line(fx - ex, fy - ey, fx + ex, fy + ey, seg(t, .7, 1.3), { c: C.chalk, w: 8, tip: false });
  circle(fx, fy, 14, seg(t, .8, 1), { c: C.chalk, fill: C.chalk, tip: false });
  const pan = (px, py, q) => { line(px, py, px - 90, py + 200, q, { c: C.steel, w: 2, tip: false }); line(px, py, px + 90, py + 200, q, { c: C.steel, w: 2, tip: false }); poly(bez([px - 110, py + 200], [px - 60, py + 250], [px + 60, py + 250], [px + 110, py + 200]), q, { c: C.chalk, w: 3, tip: false }); line(px - 110, py + 200, px + 110, py + 200, q, { c: C.chalk, w: 3, tip: false }); };
  const lx = fx - ex, ly = fy - ey, rx = fx + ex, ry = fy + ey;
  pan(lx, ly, seg(t, 1, 1.5)); pan(rx, ry, seg(t, 1, 1.5));
  // energy ingot drops on the left
  const iq = seg(t, 1.2, 1.7, E.o3), iy = ly + 196 - (1 - iq) * 300;
  if (iq > 0) { poly([[lx - 60, iy], [lx - 46, iy - 40], [lx + 46, iy - 40], [lx + 60, iy], [lx - 60, iy]], 1, { c: C.volt, w: 3, fill: C.volt, fa: .35, tip: false }); }
  text('+' + R.energy_weight + ' · E_rec', lx, ly + 310, { f: 'h7', size: 40, c: C.volt, align: 'center', p: seg(t, 1.5, 2) });
  text('per Wh recovered', lx, ly + 350, { f: 'm', size: 24, c: C.steel, align: 'center', p: seg(t, 1.6, 2.1) });
  costs.forEach(([nm, wgt, why], i) => {
    const q = seg(t, land(i) - .4, land(i), E.o3), wx = rx - 72 + i * 48, wy = ry + 196 - (1 - q) * 360;
    if (q > 0) poly([[wx - 20, wy], [wx - 14, wy - 30], [wx + 14, wy - 30], [wx + 20, wy], [wx - 20, wy]], 1, { c: C.heat, w: 3, fill: C.heat, fa: .3, tip: false });
    text('− ' + wgt + ' · ' + nm, 1420, 360 + i * 120, { f: 'h7', size: 36, c: i === 3 ? C.heat : C.chalk, p: seg(t, land(i), land(i) + .5) });
    text(why, 1420, 398 + i * 120, { f: 'm', size: 24, c: C.steel, p: seg(t, land(i) + .1, land(i) + .6) });
  });
  text('computed only in reward.py, from logged physics', 1420, 900, { f: 'm', size: 22, c: C.mute, p: seg(t, 4.4, 5) });
};

PLATES.chain = t => {
  head(t, "Today's regen sets tomorrow's limit.", 'A one-second optimiser cannot see this chain. Our agent values about 100 s ahead (γ = 0.99).');
  const y = 620;
  // 1: hard regen
  circle(330, y, 150, seg(t, .5, 1.3, E.io), { c: C.chalk, w: 3.5 });
  gear(330, y, 14, 76, t * 3, seg(t, .9, 1.6, E.io), { c: C.steel, w: 2.5, hub: 18 });
  const p1 = bez([420, y + 110], [460, y + 200], [500, y + 220], [560, y + 220]); if (t > 1.6) flow(p1, t, { c: C.volt, n: 5, speed: .9, r: 5 });
  text('Regen hard now', 330, y + 250, { f: 'h7', size: 38, align: 'center', p: seg(t, 1.2, 1.8) });
  arrow(560, y, 700, y, seg(t, 1.8, 2.2), { c: C.chalk, w: 3 });
  // 2: pack heats and fills
  const k = cl((t - 2.2) / 4);
  poly([[880, y + 90], [880, y - 140], [894, y - 156], [908, y - 140], [908, y + 90]], seg(t, 2, 2.6), { c: C.chalk, w: 3.5, tip: false }); circle(894, y + 118, 32, seg(t, 2, 2.6), { c: C.chalk, w: 3.5, tip: false });
  if (t > 2.4) { x.fillStyle = C.heat; x.beginPath(); x.arc(894, y + 118, 22, 0, 7); x.fill(); line(894, y + 110, 894, y + 100 - 220 * (.2 + .8 * k), 1, { c: C.heat, w: 12, tip: false }); }
  pack(960, y - 40, .4 + .55 * k, seg(t, 2.2, 2.8));
  text('Pack heats and fills', 1000, y + 250, { f: 'h7', size: 38, align: 'center', p: seg(t, 2.6, 3.2) });
  arrow(1200, y, 1340, y, seg(t, 3.2, 3.6), { c: C.chalk, w: 3 });
  // 3: smaller limit
  rect(1520, y - 180, 110, 360, seg(t, 3.4, 4), { c: C.steel, w: 2, dash: [10, 8], tip: false });
  const lim = 1 - .7 * k; x.fillStyle = C.volt; if (t > 3.6) x.fillRect(1528, y + 172 - 344 * lim, 94, 344 * lim);
  arrow(1680, y - 160, 1680, y + 40, seg(t, 4, 4.5), { c: C.heat, w: 4 });
  text('Less regen later', 1575, y + 250, { f: 'h7', size: 38, align: 'center', p: seg(t, 4, 4.6) });
};

const INS = ['speed', 'brake request', 'braking?', 'grade', 'grade ahead', 'SOC', 'battery temp', 'air temp', 'regen available', 'last u', 'last current'];
PLATES.qnet = t => {
  head(t, 'Eleven numbers in, eleven scores out.');
  const col = (cx, n, a, b) => Array.from({ length: n }, (_, i) => [cx, a + (b - a) * i / (n - 1)]);
  const L = [col(460, 11, 300, 900), col(820, 13, 280, 920), col(1180, 13, 280, 920), col(1540, 11, 300, 900)];
  for (let l = 0; l < 3; l++) L[l].forEach(a => L[l + 1].forEach(b => line(a[0], a[1], b[0], b[1], seg(t, .6 + l * .3, 1.4 + l * .3), { c: C.dim, w: 1, tip: false, a: .7 })));
  // a forward pass ripples through every 2.4 s
  const ph = ((t - 1.8) / 2.4) % 1;
  if (t > 1.8) for (let l = 0; l < 3; l++) { const k = ph * 3.3 - l; if (k <= 0 || k >= 1) continue;
    L[l].forEach((a, i) => { const b = L[l + 1][(i * 5 + l * 3) % L[l + 1].length]; x.fillStyle = C.volt; x.beginPath(); x.arc(lerp(a[0], b[0], k), lerp(a[1], b[1], k), 4.5, 0, 7); x.fill(); }); }
  L.forEach((ns, l) => ns.forEach(([px, py], i) => { const best = l === 3 && i === 7;
    circle(px, py, l % 3 ? 9 : 12, seg(t, .3 + l * .2 + i * .02, .6 + l * .2 + i * .02), { c: best ? C.volt : C.chalk, w: 2.5, fill: best && t > 3 ? C.volt : '#061a30', tip: false }); }));
  L[0].forEach(([px, py], i) => text(INS[i], px - 32, py + 8, { f: 'm', size: 24, c: C.steel, align: 'right', p: seg(t, .5 + i * .05, 1 + i * .05) }));
  L[3].forEach(([px, py], i) => { const sc = .45 + .4 * hash(i + 3) + (i === 7 ? .3 : 0), bw = 160 * sc * seg(t, 2.6 + i * .04, 3.2 + i * .04);
    x.fillStyle = i === 7 ? C.volt : C.steel; x.globalAlpha = i === 7 ? 1 : .5; x.fillRect(px + 28, py - 9, bw, 18); x.globalAlpha = 1;
    text('u = ' + (i / 10).toFixed(1), px + 210, py + 8, { f: 'm', size: 22, c: i === 7 ? C.volt : C.mute, p: seg(t, 2.6, 3.2) }); });
  text('256', 820, 970, { f: 'm', size: 24, align: 'center', p: seg(t, 1, 1.5) }); text('256', 1180, 970, { f: 'm', size: 24, align: 'center', p: seg(t, 1.2, 1.7) });
  text('pick the largest', 1750, 712, { f: 'mb', size: 24, c: C.volt, p: seg(t, 3.2, 3.8) });
  text('bars illustrate the shape of the output, not logged values', 1800, 260, { f: 'm', size: 20, c: C.mute, align: 'right', p: seg(t, 3, 3.6) });
};

PLATES.dyna = t => {
  head(t, 'Practise on imagined drives.', 'Five small networks learn only how the battery responds. Speed and braking come from real logs.');
  const q = k => seg(t, .4 + k * .25, 1.1 + k * .25, E.io);
  rect(120, 420, 360, 200, q(0), { c: C.chalk, w: 3 }); gear(200, 520, 12, 44, t * 1.5, q(0), { c: C.steel, w: 2.5, hub: 12 });
  text('SIMULINK', 270, 490, { f: 'mb', size: 30, p: q(0) }); text('real physics, 10 ms', 270, 530, { f: 'm', size: 22, c: C.steel, p: q(0) }); text('slow and costly', 270, 566, { f: 'm', size: 22, c: C.heat, p: q(0) });
  for (let i = 2; i >= 0; i--) rect(620 + i * 12, 420 + i * 12, 160, 200, q(1), { c: i ? C.steel : C.chalk, w: 2.5, fill: '#061a30', tip: false });
  text('real logs', 700, 680, { f: 'm', size: 24, align: 'center', p: q(1) });
  rect(1380, 420, 400, 200, q(2), { c: C.volt, w: 3.5 }); text('AGENT', 1580, 515, { f: 'h', size: 50, align: 'center', p: q(2) }); text('Double DQN', 1580, 560, { f: 'm', size: 24, c: C.steel, align: 'center', p: q(2) });
  const real = [[480, 520], [620, 520]], learn = [[810, 520], [1380, 520]];
  arrow(480, 520, 610, 520, q(1), { c: C.chalk, w: 3 }); arrow(810, 520, 1370, 520, q(2), { c: C.chalk, w: 3 });
  if (t > 2) { flow(real, t, { c: C.chalk, n: 3, speed: .25, r: 5 }); flow(learn, t, { c: C.chalk, n: 4, speed: .25, r: 5 }); }
  text('learn from real data', 1095, 500, { f: 'm', size: 22, c: C.steel, align: 'center', p: q(2) });
  // world models
  arrow(700, 700, 700, 760, q(3), { c: C.chalk, w: 3 });
  for (let i = 4; i >= 0; i--) rect(560 + i * 10, 770 + i * 10, 300, 120, q(3), { c: i ? C.steel : C.cold, w: 2.5, fill: '#061a30', tip: false });
  text('5 WORLD MODELS', 710, 838, { f: 'mb', size: 26, align: 'center', p: q(3) }); text('battery only', 710, 872, { f: 'm', size: 22, c: C.steel, align: 'center', p: q(3) });
  // gate opens, then imagined drives pour in at 5x
  const gate = seg(t, 2.6, 3.2, E.back);
  line(1000, 800, 1000, 900, q(4), { c: C.chalk, w: 5, tip: false }); line(1080, 800, 1080, 900, q(4), { c: C.chalk, w: 5, tip: false });
  line(990, 830 - 70 * gate, 1090, 830 - 70 * gate, q(4), { c: C.chalk, w: 5, tip: false });
  text('accuracy gates', 1040, 950, { f: 'm', size: 22, c: C.steel, align: 'center', p: q(4) });
  const im = bez([880, 840], [1200, 840], [1580, 820], [1580, 630]);
  poly(im, q(4), { c: C.cold, w: 2, a: .5, tip: false });
  if (t > 3.2) flow(im, t, { c: C.cold, n: 20, speed: .5, r: 4.5 });
  text('imagined 20 s drives · ×5 per real update', 1200, 800, { f: 'm', size: 22, c: C.cold, p: seg(t, 3.2, 3.8) });
};

PLATES.worlds = t => {
  head(t, 'Two worlds that only share files.', 'No live bridge. Parity tests check both sides agree to 10⁻⁹.');
  const q = k => seg(t, .4 + k * .3, 1.2 + k * .3, E.io);
  rect(120, 400, 560, 420, q(0), { c: C.chalk, w: 3 }); rect(1240, 400, 560, 420, q(1), { c: C.volt, w: 3.5 });
  text('MATLAB · Simulink', 160, 470, { f: 'h7', size: 40, p: q(0) }); text('Python', 1280, 470, { f: 'h7', size: 40, p: q(1) });
  [['ev_regen.slx', 'car + battery, 10 ms'], ['run_batch.m', 'whole episodes'], ['policy_block.m', 'hand-written MLP, 1 Hz']].forEach(([a, b], i) => { text(a, 160, 560 + i * 90, { f: 'mb', size: 28, p: seg(t, 1 + i * .15, 1.5 + i * .15) }); text(b, 160, 594 + i * 90, { f: 'm', size: 22, c: C.steel, p: seg(t, 1.1 + i * .15, 1.6 + i * .15) }); });
  [['dataset.py · reward.py', 're-score logs any time'], ['ensemble.py · dream_env.py', 'world model, imagined drives'], ['dyna_dqn.py', 'the agent']].forEach(([a, b], i) => { text(a, 1280, 560 + i * 90, { f: 'mb', size: 28, p: seg(t, 1.3 + i * .15, 1.8 + i * .15) }); text(b, 1280, 594 + i * 90, { f: 'm', size: 22, c: C.steel, p: seg(t, 1.4 + i * .15, 1.9 + i * .15) }); });
  const doc = (dx, dy, c, lab) => { poly([[dx, dy], [dx + 70, dy], [dx + 92, dy + 22], [dx + 92, dy + 110], [dx, dy + 110], [dx, dy]], 1, { c, w: 3, fill: '#061a30', tip: false }); text(lab, dx + 46, dy + 74, { f: 'm', size: 18, c, align: 'center' }); };
  line(700, 520, 1220, 520, q(2), { c: C.chalk, w: 2, dash: [10, 10], tip: false }); line(1220, 700, 700, 700, q(2), { c: C.volt, w: 2, dash: [10, 10], tip: false });
  if (t > 2) { const u = ((t - 2) / 2.6) % 1, v = ((t - 3.3) / 2.6 % 1 + 1) % 1;
    doc(lerp(700, 1130, E.io(u)), 465, C.chalk, '.parquet'); doc(lerp(1130, 700, E.io(v)), 645, C.volt, '.mat'); }
  text('episode logs →', 960, 600, { f: 'm', size: 24, align: 'center', p: seg(t, 2, 2.6) });
  text('← Q-net weights', 960, 790, { f: 'm', size: 24, c: C.volt, align: 'center', p: seg(t, 2.2, 2.8) });
};

PLATES.slot = (t, s) => {
  head(t, s.dataset.title);
  const q = seg(t, .3, 1.4, E.io);
  rect(120, 300, 1680, 620, q, { c: C.steel, w: 2, dash: [14, 10], tip: false });
  line(120, 300, 1800, 920, q, { c: C.dim, w: 1.5, tip: false }); line(1800, 300, 120, 920, q, { c: C.dim, w: 1.5, tip: false });
  circle(960, 610, 70, seg(t, 1, 1.6), { c: C.chalk, w: 3, fill: '#061a30' });
  if (t > 1.6) { x.fillStyle = C.volt; x.beginPath(); x.moveTo(940, 575); x.lineTo(940, 645); x.lineTo(1000, 610); x.closePath(); x.fill(); }
  text(s.dataset.file, 960, 740, { f: 'm', size: 28, align: 'center', p: seg(t, 1.4, 2) });
  text(s.dataset.note, 960, 780, { f: 'm', size: 22, c: C.steel, align: 'center', p: seg(t, 1.6, 2.2) });
};

// ================================================================== V · BUILDING IT
const HURD = [['Fake', 'deficits', 'divide by ~0 at', 'pedal onset', 'guard the ratio'], ['Q-values', 'explode', '1,194 vs ~7', '', 'CQL penalty'],
  ['CQL on', 'dreams', 'each seed locks', 'onto one u', 'real data only'], ['Broken', 'B3', 'always picked', 'u = 1', 'fixed the search'],
  ['Inputs', 'differ', 'Simulink ≠ training', '94 % agreement', 'now 100 %'], ['Tiny', 'action gap', '0.1 on a', 'total of ~26', 'advantage learning']];
PLATES.hurdles = t => {
  head(t, 'Six failures, each found by measuring.');
  const y = 640; line(120, y, 1800, y, seg(t, .3, 1.6, E.io), { c: C.chalk, w: 4 });
  if (t > 1.6) flow([[120, y], [1800, y]], t, { c: C.volt, n: 10, speed: .08, r: 3.5 });
  HURD.forEach(([a, b, c, d, f], i) => {
    const cx = 260 + i * 280, q = seg(t, .8 + i * .35, 1.4 + i * .35, E.back);
    if (q > 0) { circle(cx, y, 26 * q, 1, { c: C.chalk, w: 3, fill: '#061a30', tip: false }); text(String(i + 1), cx, y + 10, { f: 'mb', size: 26, align: 'center' }); }
    const k = seg(t, 1 + i * .35, 1.6 + i * .35);
    text(a, cx, 380, { f: 'h', size: 38, c: C.heat, align: 'center', p: k }); text(b, cx, 424, { f: 'h', size: 38, c: C.heat, align: 'center', p: k });
    text(c, cx, 490, { f: 'm', size: 24, c: C.steel, align: 'center', p: k }); text(d, cx, 522, { f: 'm', size: 24, c: C.steel, align: 'center', p: k });
    line(cx, y + 28, cx, y + 110, seg(t, 1.2 + i * .35, 1.6 + i * .35), { c: C.steel, w: 2, tip: false });
    text(f, cx, y + 160, { f: 'mb', size: 26, c: C.volt, align: 'center', p: seg(t, 1.4 + i * .35, 2 + i * .35) });
  });
};

PLATES.qblow = t => {
  // the bar inflates to 1,194; a CQL clamp crushes it to true scale
  const base = 880, top = 300, X0 = 300, bw = 260;
  const grow = seg(t, .6, 2.6, E.io), crush = seg(t, 3.4, 4, E.back);
  const fullH = base - top, h = fullH * grow * (1 - crush) + (fullH * STATUS.qtrue / STATUS.qblow) * crush;
  const val = t < 3.4 ? STATUS.qblow * grow : lerp(STATUS.qblow, STATUS.qtrue, crush);
  line(140, base, 900, base, seg(t, .2, .8), { c: C.chalk, w: 3, tip: false });
  const wob = t < 3.4 ? Math.sin(t * 30) * 4 * grow : 0;
  if (h > 0) { x.save(); x.beginPath(); x.rect(X0 - 40, base - h - 20, bw + 80, h + 20); x.clip();
    hatch(rectPts(X0 + wob, base - h, bw, h), 1, { c: crush > .5 ? C.volt : C.heat, gap: 12 }); x.restore();
    rect(X0 + wob, base - h, bw, h, 1, { c: crush > .5 ? C.volt : C.heat, w: 3, tip: false }); }
  text(fmt(val), X0 + bw / 2, base - h - 30, { f: 'h', size: 64, c: crush > .5 ? C.volt : C.heat, align: 'center', p: seg(t, .6, .9) });
  // the clamp
  if (t > 2.8) { const cy = lerp(-120, base - h - 120, seg(t, 2.8, 3.4, E.io)) - (crush > 0 ? 0 : 0);
    rect(X0 - 50, cy, bw + 100, 60, 1, { c: C.cold, w: 4, fill: '#061a30', tip: false }); line(X0 + bw / 2, cy - 400, X0 + bw / 2, cy, 1, { c: C.cold, w: 10, tip: false });
    text('CQL', X0 + bw / 2, cy + 42, { f: 'mb', size: 30, c: C.cold, align: 'center' }); }
  text('what the agent believed', X0 + bw / 2, base + 50, { f: 'm', size: 24, c: C.steel, align: 'center', p: seg(t, 1, 1.6) });
  text('true scale ≈ ' + STATUS.qtrue, X0 + bw / 2, base + 84, { f: 'm', size: 24, c: C.volt, align: 'center', p: seg(t, 4, 4.6) });
  head(t, 'The agent fell for actions it had barely tried.', null, { x: 1000, y: 330, size: 54, maxW: 800 });
  para('Learning only from logs, its guesses about rare actions fed back into themselves. CQL pushes untried actions down. It is the PRD’s documented fallback.', 1000, 530, 780, { size: 34, c: C.steel, p: seg(t, 1, 3.4, E.lin) });
};

PLATES.caliper = t => {
  head(t, 'The choices were too close to tell apart.');
  const sx = u => 220 + u * 44, y = 430;   // main scale 0..30
  rect(160, y, 1420, 70, seg(t, .3, 1.2, E.io), { c: C.chalk, w: 3, fill: '#061a30' });
  for (let v = 0; v <= 30; v++) { const q = seg(t, .6 + v * .02, .9 + v * .02); line(sx(v), y, sx(v), y + (v % 5 ? 18 : 34), q, { c: C.steel, w: 2, tip: false }); if (v % 5 === 0) text(v, sx(v), y + 62, { f: 'm', size: 24, align: 'center', p: q }); }
  poly([[160, y + 70], [160, y + 280], [210, y + 330], [240, y + 330], [240, y + 70]], seg(t, .8, 1.4), { c: C.chalk, w: 3, tip: false });
  hatch([[160, y + 70], [160, y + 280], [210, y + 330], [240, y + 330], [240, y + 70]], seg(t, 1.2, 1.6), { c: C.dim, gap: 12 });
  const jaw = lerp(sx(2), sx(26), seg(t, 1.4, 3, E.io));
  poly([[jaw - 20, y - 40], [jaw + 80, y - 40], [jaw + 80, y + 70], [jaw + 70, y + 70], [jaw + 70, y + 280], [jaw + 30, y + 330], [jaw, y + 330], [jaw, y + 70], [jaw - 20, y + 70], [jaw - 20, y - 40]], t > 1.2 ? 1 : 0, { c: C.volt, w: 3.5, tip: false, fill: '#061a30' });
  dim(240, y + 300, jaw, y + 300, 'value of one braking second ≈ 26', seg(t, 3, 3.6), { size: 26 });
  // magnifier on the 0.1 difference
  const mq = seg(t, 3.8, 4.4, E.back), mx = 1700, my = 620;
  if (mq > 0) { circle(mx, my, 130 * mq, 1, { c: C.heat, w: 5, tip: false }); line(mx + 92, my + 92, mx + 150, my + 150, mq >= 1 ? 1 : 0, { c: C.heat, w: 12, tip: false });
    line(mx - 22, my - 70, mx - 22, my + 70, mq, { c: C.chalk, w: 3, tip: false }); line(mx + 22, my - 70, mx + 22, my + 70, mq, { c: C.volt, w: 3, tip: false });
    text('0.1', mx, my - 90, { f: 'h7', size: 34, c: C.heat, align: 'center', p: mq }); }
  para('Choosing u = 1 instead of u = 0.6 is worth about 0.1 per second, smaller than the network’s fitting error. Its ranking of the eleven choices was partly noise.', 160, 860, 1100, { size: 32, c: C.steel, p: seg(t, 4.2, 6, E.lin) });
  const aq = seg(t, 6, 6.6);
  text('advantage learning widens the gap', 1350, 870, { f: 'm', size: 24, c: C.steel, p: aq });
  text(fmt(STATUS.plain, 1) + ' → ' + fmt(lerp(STATUS.plain, AG, seg(t, 6.4, 7.8)), 1), 1350, 940, { f: 'h', size: 60, c: C.volt, p: aq });
};

// ================================================================== VI · RESULTS
PLATES.board = t => {
  head(t, 'Close to max regen. Far ahead of the rule.', 'Mean return on 20 unseen dev scenarios. Agents averaged over three training seeds.');
  const rows = [['B1 max-regen', 'B1 · always max regen'], ['B3 myopic', 'B3 · best this second'], ['DQN k=0 + AL', 'OUR AGENT'], ['Dyna k=5 + AL', 'agent + imagined practice'], ['B2 rule-based', 'B2 · production-style rule'], ['B0 friction', 'B0 · friction only']];
  const x0 = 720, w = 980, X = v => x0 + (v + 10) / 110 * w, rh = 96, y0 = 400;
  line(X(0), y0 - 20, X(0), y0 + rows.length * rh - 20, seg(t, .4, 1), { c: C.chalk, w: 2.5, tip: false });
  rows.forEach(([k, lab], i) => {
    const v = dev[k].return, y = y0 + i * rh, ours = k === 'DQN k=0 + AL', q = seg(t, .8 + i * .2, 2.4 + i * .2, E.o5);
    text(lab, x0 - 40, y + 38, { f: ours ? 'mb' : 'm', size: 28, c: ours ? C.volt : C.chalk, align: 'right', p: seg(t, .6 + i * .1, 1.2 + i * .1) });
    const xv = X(v * q), a = Math.min(X(0), xv), bw = Math.abs(xv - X(0));
    if (ours) { x.fillStyle = C.volt; x.fillRect(a, y, bw, 54); } else { hatch(rectPts(a, y, bw, 54), 1, { c: C.steel, gap: 12 }); sty({ c: C.steel, w: 2 }); x.strokeRect(a, y, bw, 54); }
    text(fmt(v * q, 1), Math.max(xv, X(0)) + 20, y + 42, { f: ours ? 'h' : 'h7', size: ours ? 44 : 34, c: ours ? C.volt : C.chalk, p: seg(t, .8 + i * .2, 1.2 + i * .2) });
  });
};

PLATES.planning = t => {
  head(t, 'Does imagined practice help? Not yet.', 'Most of the drop with planning comes from six times more gradient updates on the same data.');
  const X = v => 200 + (v - 79) / 9 * 1500, y = 650;
  line(X(79), y, X(88), y, seg(t, .3, 1.2, E.io), { c: C.chalk, w: 3 });
  for (let v = 79; v <= 88; v++) { const q = seg(t, .5 + (v - 79) * .05, .9 + (v - 79) * .05); line(X(v), y - 12, X(v), y + 12, q, { c: C.chalk, w: 2.5, tip: false }); text(v, X(v), y + 50, { f: 'm', size: 24, c: C.mute, align: 'center', p: q }); }
  hatch(rectPts(X(80.1), y - 36, X(83.8) - X(80.1), 72), seg(t, 3.6, 4.2), { c: C.dim, gap: 10 });
  text('k = 5 seeds', X(80.1), y - 52, { f: 'm', size: 22, c: C.mute, p: seg(t, 3.8, 4.4) });
  const pts = [[AG, 'k = 0 · 100k updates', C.volt, -1, 1.2], [STATUS.k0_600k, 'k = 0 · 600k updates', C.chalk, -1, 2], [K5, 'k = 5 · 100k real + 500k imagined', C.heat, 1, 2.8]];
  pts.forEach(([v, lab, c, sgn, d0]) => {
    const q = seg(t, d0, d0 + .9, E.io), px = lerp(X(AG), X(v), q);
    circle(px, y, 18, t > d0 ? 1 : 0, { c, fill: c, tip: false });
    const vy = sgn < 0 ? y - 120 : y + 140;
    line(px, y + sgn * 26, px, sgn < 0 ? vy + 50 : vy - 44, seg(t, d0 + .8, d0 + 1.1), { c: C.steel, w: 1.5, tip: false });
    text(fmt(v, 1), px, vy, { f: 'h', size: 44, c, align: 'center', p: seg(t, d0 + .8, d0 + 1.2) });
    text(lab, px, vy + 38, { f: 'm', size: 24, c: C.steel, align: 'center', p: seg(t, d0 + .9, d0 + 1.3) });
  });
  const br = (a, b, yy, lab, c, up, d0) => { const q = seg(t, d0, d0 + .6, E.io); poly([[X(a), yy + (up ? 14 : -14)], [X(a), yy], [X(b), yy], [X(b), yy + (up ? 14 : -14)]], q, { c, w: 3 }); text(lab, (X(a) + X(b)) / 2, yy + (up ? -20 : 46), { f: 'mb', size: 26, c, align: 'center', p: seg(t, d0 + .3, d0 + .8) }); };
  br(STATUS.k0_600k, AG, 420, '−2.7 just from more updates', C.chalk, true, 4.2);
  br(K5, STATUS.k0_600k, 900, '−1.0 from imagined data, inside seed noise', C.volt, false, 4.8);
};

PLATES.replay = t => {
  const r = D.replay;
  if (!r) { head(t, 'Replay data missing'); text('run python presentation/build_data.py with data/eval present', 120, 300, { f: 'm', size: 26, c: C.heat }); return; }
  head(t, 'On a cold battery it backs off for nothing.', `Real Simulink log, dev scenario ${r.seed}, battery at ${r.T_b0} °C. Same speed and braking for every policy.`);
  const n = r.t.length, k = cl((t - 1.2) / 9), m = Math.max(2, Math.floor(k * n));
  const X = i => 160 + i / (n - 1) * 1240;
  // speed + braking request
  const sy0 = 520, sh = 150, vmax = Math.max(...r.v_kmh), tmax = Math.max(...r.T_req);
  text('speed', 160, 340, { f: 'm', size: 22, c: C.mute, p: seg(t, .6, 1) });
  for (let i = 0; i < m; i++) if (r.T_req[i] > 0) { x.fillStyle = C.dim; x.fillRect(X(i), sy0 - sh * r.T_req[i] / tmax, 1240 / n + .5, sh * r.T_req[i] / tmax); }
  poly(r.v_kmh.slice(0, m).map((v, i) => [X(i), sy0 - sh * v / vmax]), 1, { c: C.chalk, w: 2.5, tip: false });
  // regen share
  const uy0 = 760, uh = 170;
  text('regen share u', 160, 575, { f: 'm', size: 22, c: C.mute, p: seg(t, .6, 1) });
  const stepPts = (arr) => { const p = []; for (let i = 0; i < m; i++) { p.push([X(i), uy0 - uh * arr[i]]); p.push([X(i + 1 > n - 1 ? n - 1 : i + 1), uy0 - uh * arr[i]]); } return p; };
  poly(stepPts(r.u_B1), 1, { c: C.steel, w: 2, tip: false });
  poly(stepPts(r.u_agent), 1, { c: C.volt, w: 4, tip: false });
  line(160, uy0, 1400, uy0, seg(t, .6, 1.2), { c: C.dim, w: 1.5, tip: false });
  // cumulative recovered energy
  const ey0 = 960, eh = 150, emax = Math.max(r.E_B1[n - 1], r.E_agent[n - 1]);
  text('recovered energy', 160, 800, { f: 'm', size: 22, c: C.mute, p: seg(t, .6, 1) });
  poly(r.E_B1.slice(0, m).map((v, i) => [X(i), ey0 - eh * v / emax]), 1, { c: C.steel, w: 2.5, tip: false });
  poly(r.E_agent.slice(0, m).map((v, i) => [X(i), ey0 - eh * v / emax]), 1, { c: C.volt, w: 4, tip: false });
  if (k < 1) line(X(m - 1), 330, X(m - 1), ey0, 1, { c: C.cold, w: 2, a: .7, tip: false });
  // counters
  const cnt = (lab, val, y, c) => { text(lab, 1480, y, { f: 'm', size: 24, c: C.steel, p: seg(t, 1, 1.6) }); text(fmt(val, 0) + ' Wh', 1480, y + 64, { f: 'h', size: 60, c, p: seg(t, 1, 1.6) }); };
  cnt('B1 · always max regen', r.E_B1[m - 1], 400, C.chalk);
  cnt('our agent', r.E_agent[m - 1], 560, C.volt);
  para('The agent holds u = 0.7 where max regen uses 1.0. The charge rate never passes 0.5 C, so the caution saves no stress and costs energy.', 1480, 720, 380, { size: 26, c: C.steel, p: seg(t, 10, 12, E.lin) });
};

const ST = { BUILT: C.volt, REPORTED: C.cold, PLANNED: C.steel, 'NOT MET YET': C.heat };
const SC = [['K1', 'Battery temperature informs each decision', 'BUILT'], ['K2', 'Reward penalises battery stress and heat', 'BUILT'], ['K3', 'Agent scores future reward, not just this second', 'BUILT'], ['K4', 'Training data cost is reported: 120 Round 0 drives', 'REPORTED'], ['K5', 'Safety layer assigns remaining braking to friction', 'BUILT'], ['K6', 'Evaluate on held-out drive cycles T1–T5', 'PLANNED'], ['K7', 'Beat the same-reward, one-step controller B3', 'NOT MET YET']];
const stamp = (s, sx, sy, c, q, size = 28) => {
  if (q <= 0) return; const sc = lerp(2.2, 1, E.o5(q)); x.save(); x.translate(sx, sy); x.rotate(-.05); x.scale(sc, sc); x.globalAlpha = cl(q * 2);
  x.font = font('mb', size); const w = x.measureText(s).width + 40; sty({ c, w: 4, a: cl(q * 2) }); x.strokeRect(-w / 2, -size, w, size * 1.7);
  x.fillStyle = c; x.textAlign = 'center'; x.fillText(s, 0, size * .3); x.textAlign = 'left'; x.restore(); x.globalAlpha = 1;
};
PLATES.score = t => {
  head(t, 'K1–K7, applied to us.');
  // two brackets: method (K1–K5) and outcome checks (K6–K7)
  [['METHOD BUILT AND DOCUMENTED', 0, 5, 300, C.volt, .3], ['OUTCOME CHECKS', 5, 7, 730, C.heat, 1.1]].forEach(([lab, i0, i1, y0, c, d0]) => {
    const y1 = y0 + (i1 - i0) * 74 - 16;
    poly([[128, y0 - 26], [110, y0 - 26], [110, y1], [128, y1]], seg(t, d0, d0 + .6, E.io), { c, w: 3, tip: false });
    text(lab, 140, y0 - 16, { f: 'mb', size: 22, c, p: seg(t, d0, d0 + .5) });
    SC.slice(i0, i1).forEach(([k, s, st], j) => {
      const i = i0 + j, y = y0 + j * 74, d = .4 + i * .15;
      text(k, 140, y + 44, { f: 'h', size: 40, p: seg(t, d, d + .5) });
      text(s, 270, y + 42, { f: 'b', size: 32, p: seg(t, d + .1, d + .8) });
      line(140, y + 62, 1780, y + 62, seg(t, d + .1, d + .9), { c: C.dim, w: 1.5, tip: false });
      stamp(st, 1620, y + 40, ST[st], seg(t, 1.8 + i * .28, 2.1 + i * .28), 24);
    });
  });
  text('The method is built; held-out validation and beating B3 remain open.', 140, 950, { f: 'h7', size: 34, c: C.chalk, p: seg(t, 4, 4.8) });
};

// target → observed → conclusion, one card per hypothesis
const card = (t, cx, d0, title, target, rows, small, verdict, vc, why, def) => {
  const y = 260, w = 810, q = k => seg(t, d0 + k, d0 + k + .6);
  rect(cx, y, w, 670, seg(t, d0, d0 + .8, E.io), { c: C.dim, w: 2 });
  text(title, cx + 40, y + 66, { f: 'h7', size: 32, p: q(.2) });
  text('TARGET', cx + 40, y + 116, { f: 'mb', size: 20, c: C.mute, p: q(.3) });
  para(target, cx + 40, y + 154, 750, { size: 28, c: C.steel, p: q(.4) });
  rows.forEach(([lab, v, c], i) => {
    text(lab, cx + 40, y + 268 + i * 78, { f: 'b', size: 30, p: q(.8 + i * .3) });
    text(fmt(v, 1), cx + w - 40, y + 272 + i * 78, { f: 'h', size: 60, c, align: 'right', p: q(.9 + i * .3) });
  });
  text(small, cx + 40, y + 400, { f: 'm', size: 22, c: C.mute, p: q(1.5) });
  stamp(verdict, cx + w / 2, y + 478, vc, seg(t, d0 + 1.8, d0 + 2.1), 24);
  para(why, cx + 40, y + 556, 750, { size: 26, c: C.steel, p: q(2.2) });
  if (def) text(def, cx + 40, y + 640, { f: 'm', size: 20, c: C.mute, p: q(2.5) });
};
PLATES.hypo = t => {
  head(t, 'We report misses as misses.');
  card(t, 120, .6, 'H1 · Does imagined practice help?', 'At 20 and 40 real drives: planning improves return by ≥10%.',
    [['No imagined practice', AG, C.volt], ['Five imagined updates', K5, C.chalk]], `No imagination, 6× updates: ${fmt(STATUS.k0_600k, 1)}`,
    'PLANNED', C.steel, 'The planning run also had 6× more training updates; the equal-budget test is planned.', 'k = 5 = five imagined updates per real update');
  card(t, 990, 2.2, 'H2 · Does look-ahead beat the one-step rival?', 'Agent ≥ B3 overall; agent > B3 on hot and descent test cases.',
    [['Our agent', AG, C.volt], ['One-step B3', B3, C.chalk]], 'B3 picks the best u for this second only',
    'NOT MET YET', C.heat, 'Held-out hot-battery and long-descent cases have not been run.');
  text('All figures here are from 20 validation scenarios. Final T1–T5 results are planned.', 120, 975, { f: 'b', size: 28, c: C.chalk, p: seg(t, 4.8, 5.4) });
};

// ================================================================== VII · PROTOTYPE
PLATES.rig = t => {
  head(t, 'One flywheel, three ways to stop it.');
  // mode cycle: friction, regen, blend (4 s each), after the build
  const cyc = t < 3 ? -1 : Math.floor((t - 3) / 4) % 3, ph = t < 3 ? 0 : ((t - 3) % 4) / 4;
  const spin = t * 4 * (cyc < 0 ? 1 : 1 - ph * .9), q = k => seg(t, .3 + k * .2, 1 + k * .2, E.io);
  rect(100, 820, 1720, 40, q(0), { c: C.chalk, w: 3 }); hatch(rectPts(100, 820, 1720, 40), q(1), { c: C.dim, gap: 12 });
  rect(200, 560, 300, 200, q(1), { c: C.chalk, w: 3 }); for (let i = 1; i < 6; i++) line(200 + i * 50, 560, 200 + i * 50, 760, q(2), { c: C.dim, w: 2, tip: false });
  line(220, 760, 220, 820, q(2), { c: C.chalk, w: 3, tip: false }); line(480, 760, 480, 820, q(2), { c: C.chalk, w: 3, tip: false });
  line(500, 660, 640, 660, q(2), { c: C.chalk, w: 12, tip: false });
  // flywheel, edge-on with rotating marks
  poly(arcPts(700, 660, 1, 0, 6.3, 60).map(([a, b], i) => { const an = i / 60 * 6.283; return [700 + 60 * Math.cos(an), 660 + 210 * Math.sin(an)]; }), q(2), { c: C.chalk, w: 3.5 });
  for (let i = 0; i < 8; i++) { const an = spin + i * .785, c = Math.cos(an); if (c > 0) line(700 + 60 * Math.sin(an) * .2 + 50 * c * .3, 660 + 200 * Math.sin(an), 700 + 58 * c * .9, 660 + 200 * Math.sin(an), q(3), { c: C.steel, w: 3, tip: false }); }
  line(660, 820, 680, 870, q(2), { c: C.chalk, w: 3, tip: false });
  // servo pad
  const press = cyc === 0 || cyc === 2 ? E.o3(cl(ph * 4)) : 0;
  rect(760, 330, 180, 90, q(3), { c: C.heat, w: 3 });
  line(800, 420, lerp(790, 760, press), lerp(450, 470, press), q(3), { c: C.heat, w: 10, tip: false });
  if (press > .5) { for (let i = 0; i < 12; i++) { const k = ((t * 2 + i / 12) % 1); x.globalAlpha = 1 - k; x.fillStyle = C.heat; x.beginPath(); x.arc(760 + k * 120 * Math.cos(-.6 + hash(i)), 470 - k * 80 * hash(i + 2), 4, 0, 7); x.fill(); } x.globalAlpha = 1; }
  // load and arduino
  rect(1060, 560, 240, 200, q(4), { c: C.chalk, w: 3 });
  poly(Array.from({ length: 9 }, (_, i) => [1100 + i * 20, 660 + (i % 2 ? (i % 4 === 1 ? -24 : 24) : 0)]), q(4), { c: C.volt, w: 4 });
  rect(1420, 520, 380, 260, q(5), { c: C.cold, w: 3.5 }); rect(1560, 600, 110, 80, q(5), { c: C.steel, w: 2.5, tip: false });
  for (let i = 0; i < 14; i++) { x.fillStyle = C.steel; if (t > 1.5) x.fillRect(1440 + i * 25, 536, 10, 10); }
  line(1300, 660, 1420, 660, q(5), { c: C.chalk, w: 3, tip: false });
  const wire = bez([350, 560], [400, 380], [1000, 380], [1180, 560]);
  poly(wire, q(4), { c: C.steel, w: 2, tip: false });
  const regenOn = cyc === 1 || cyc === 2;
  if (regenOn) flow(wire, t, { c: C.volt, n: 10, speed: .7, r: 5 });
  // labels
  [['12 V DC MOTOR', 'drive, then generator', 200, 920], ['FLYWHEEL', '"the car"', 640, 920], ['SERVO PAD', 'friction', 960, 360], ['MOSFET + 10 Ω', 'regen load', 1060, 920], ['ARDUINO', 'E = ∫ V²/R dt', 1420, 920]].forEach(([a, b, lx, ly], i) => {
    text(a, lx, ly, { f: 'mb', size: 24, c: i === 2 ? C.heat : i === 4 ? C.cold : C.chalk, p: seg(t, 1.6 + i * .15, 2.2 + i * .15) }); text(b, lx, ly + 32, { f: 'm', size: 22, c: C.steel, p: seg(t, 1.7 + i * .15, 2.3 + i * .15) }); });
  // mode chips
  ['friction only', 'regen only', 'blend'].forEach((s, i) => { const on = cyc === i, c = [C.heat, C.volt, C.chalk][i], cx = 1100 + i * 240;
    rect(cx, 270, 220, 56, seg(t, 2.6, 3), { c: on ? c : C.dim, w: on ? 3.5 : 2, tip: false }); text(s.toUpperCase(), cx + 110, 307, { f: 'mb', size: 22, c: on ? c : C.mute, align: 'center', p: seg(t, 2.6, 3) }); });
};

PLATES.tests = t => {
  head(t, 'Five held-out drives: the exam we have not sat yet.');
  const terr = { rolling: u => 40 * Math.sin(u * 9), flat: () => 0, ghat: u => -60 + 120 * u * u * (3 - 2 * u), mixed: u => u < .4 ? 0 : -50 * Math.min(1, (u - .4) * 4) };
  Object.entries(D.test).forEach(([k, s], i) => {
    const cx = 130 + i * 340, cy = 320, q = seg(t, .4 + i * .18, 1.1 + i * .18, E.io);
    rect(cx, cy, 300, 600, q, { c: C.chalk, w: 3 });
    text(k, cx + 26, cy + 90, { f: 'h', size: 72, c: k === 'T3' || k === 'T4' ? C.volt : C.chalk, p: seg(t, .8 + i * .18, 1.3 + i * .18) });
    text(s.cycle.replace('_', ' '), cx + 26, cy + 140, { f: 'bm', size: 30, p: seg(t, 1 + i * .18, 1.5 + i * .18) });
    poly(Array.from({ length: 41 }, (_, j) => [cx + 26 + j * 6.2, cy + 230 + (terr[s.grade] || terr.flat)(j / 40)]), seg(t, 1.2 + i * .18, 2 + i * .18, E.io), { c: C.steel, w: 3 });
    text(s.grade, cx + 26, cy + 340, { f: 'm', size: 24, c: C.mute, p: seg(t, 1.4 + i * .18, 1.9 + i * .18) });
    const T = s.T_amb_C * seg(t, 1.6 + i * .18, 2.6 + i * .18);
    text(fmt(T) + ' °C', cx + 26, cy + 440, { f: 'h', size: 54, c: s.T_amb_C >= 35 ? C.heat : s.T_amb_C < 15 ? C.cold : C.chalk, p: seg(t, 1.6 + i * .18, 1.9 + i * .18) });
    pack(cx + 26, cy + 480, s.soc0 * seg(t, 2 + i * .18, 3 + i * .18), seg(t, 1.8 + i * .18, 2.2 + i * .18));
    text(Math.round(s.soc0 * 100) + '%', cx + 200, cy + 532, { f: 'm', size: 24, p: seg(t, 2.4 + i * .18, 3 + i * .18) });
  });
};

PLATES.next = t => {
  head(t, 'Four runs before 17 November.');
  [['Equal-budget planning test', 'Is imagined data worth its extra updates?'], ['Held-out test set T1–T5', 'Needs the MIDC and ghat cycles.'], ['A refresh round', 'The agent drives, we retrain on what it saw.'], ['Data-budget curve', '20, 40, 80 and 120 episodes (H1, K4).']].forEach(([a, b], i) => {
    const y = 360 + i * 150, q = seg(t, .5 + i * .3, 1.3 + i * .3, E.io);
    gear(190, y, 12, 42, t * (i % 2 ? -1 : 1) * .8, q, { c: C.volt, w: 3, hub: 14 });
    text(a, 290, y + 4, { f: 'h7', size: 48, p: seg(t, .7 + i * .3, 1.4 + i * .3) });
    text(b, 290, y + 50, { f: 'bl', size: 30, c: C.steel, p: seg(t, .9 + i * .3, 1.6 + i * .3) });
  });
};

PLATES.thanks = t => {
  // the wheel coasts to a stop; everything it carried ends up in the pack
  const cx = 1380, cy = 520, w = 3 * Math.exp(-t * .25), spin = 12 * (1 - Math.exp(-t * .25));
  circle(cx, cy, 300, seg(t, .1, 1.2, E.io), { c: C.chalk, w: 3 });
  circle(cx, cy, 210, seg(t, .3, 1.4, E.io), { c: C.steel, w: 2.5 });
  for (let i = 0; i < 24; i++) { const a = spin + i * .2618; circle(cx + 256 * Math.cos(a), cy + 256 * Math.sin(a), 7, seg(t, .8 + i * .02, 1.1 + i * .02), { c: C.steel, w: 2, tip: false }); }
  gear(cx, cy, 20, 150, -spin * .8, seg(t, .6, 1.8, E.io), { c: C.steel, w: 2.5, hub: 40, holes: 5 });
  const path = bez([cx + 120, cy + 180], [cx + 160, cy + 330], [cx + 260, cy + 380], [cx + 330, cy + 380]);
  if (t > 1.5) flow(path, t, { c: C.volt, n: 10, speed: .2 + .6 * w / 3, r: 5, a: .3 + .7 * w / 3 });
  pack(cx + 340, cy + 340, cl(.3 + (1 - w / 3) * .7), seg(t, 1, 1.6));
  inked('Thank you', 120, 560, { size: 170, p: seg(t, .3, 2.8, E.lin), len: 2400 });
  line(124, 610, 124 + 760 * seg(t, 2, 3, E.io), 610, 1, { c: C.volt, w: 6, tip: false });
  text('RegenDyna · ME3106 · IIT Patna', 120, 690, { f: 'm', size: 30, c: C.steel, p: seg(t, 2.6, 3.4) });
  text('Every number in this deck is computed from our configs and logs.', 120, 760, { f: 'bl', size: 32, c: C.mute, p: seg(t, 3, 4) });
};
})();
