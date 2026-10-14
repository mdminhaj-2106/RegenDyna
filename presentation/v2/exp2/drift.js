// Finale, experiment 2: "the donut". A drone looks straight down on a night intersection. A car rolls in,
// flicks into a drift, laps the junction once sideways, and leaves; its tyre marks stay on the asphalt,
// and "Thank you" is burnt into the middle of the ring in the same rubber. Everything is over by t = 4.7 s.
// A pure function of t like every plate (?t=2 freezes it). The ground is drawn once into a cached canvas;
// the marks are re-traced from the car's path each frame, so any t can be drawn directly.
(() => {
const { W, H, x, E, cl, lerp, seg, hash, font, PLATES } = MO;
const PI = Math.PI, S = 44, CX = W / 2, CY = H / 2, BAR = 110;    // S: px per metre
const RX = 470, RY = 330;                                         // the drift ring (centre-of-car path)
const ROAD = { x0: 620, x1: 1300, y0: 200, y1: 880 };             // the junction box
const rnd = (i, k = 0) => hash(i * 7.31 + k * 13.17 + .5);
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
function glow(b, px, py, r, c, a, sy = 1) {
  if (r < .5 || a <= .002) return;
  b.save(); b.translate(px, py); b.scale(1, sy);
  const g = b.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, rgb(c, a)); g.addColorStop(.3, rgb(c, a * .45)); g.addColorStop(1, rgb(c, 0));
  b.fillStyle = g; b.beginPath(); b.arc(0, 0, r, 0, 7); b.fill(); b.restore();
}
function fbm(px, py, seed, oct = 4) {
  let s = 0, a = .5, f = 1;
  for (let o = 0; o < oct; o++, a *= .5, f *= 2) {
    const X = px * f, Y = py * f, ix = Math.floor(X), iy = Math.floor(Y), fx = X - ix, fy = Y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const v = (i, j) => hash(i * 1.731 + j * 57.13 + seed * 9.17 + o * 3.3);
    s += a * lerp(lerp(v(ix, iy), v(ix + 1, iy), ux), lerp(v(ix, iy + 1), v(ix + 1, iy + 1), ux), uy);
  }
  return s / (1 - Math.pow(.5, oct));
}

// ------------------------------------------------------------------ the junction (drawn once)
let GROUND = null, PUFF = null, RUBBER = null, TW = 0;
function buildGround() {
  const [c, b] = mk(W, H);
  // asphalt: aggregate speckle over slow blotches
  const im = b.createImageData(W, H), d = im.data; let sd = 12345;
  const rn = () => (sd = (sd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const [lc, lb] = mk(240, 135), lim = lb.createImageData(240, 135);
  for (let j = 0; j < 135; j++) for (let i = 0; i < 240; i++) { const v = fbm(i / 40, j / 40, 3, 4), k = (j * 240 + i) * 4; lim.data[k] = lim.data[k + 1] = lim.data[k + 2] = 255 * v; lim.data[k + 3] = 255; }
  lb.putImageData(lim, 0, 0);
  for (let i = 0; i < W * H; i++) {
    const n = rn(), v = 44 + (n - .5) * 22 + (n > .985 ? 26 : 0) - (n < .02 ? 14 : 0);
    d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v + 4; d[i * 4 + 3] = 255;
  }
  b.putImageData(im, 0, 0);
  b.globalCompositeOperation = 'overlay'; b.globalAlpha = .35; b.drawImage(lc, 0, 0, W, H); b.globalAlpha = 1; b.globalCompositeOperation = 'source-over';
  // pavements in the four corners, with a rounded curb
  const { x0, x1, y0, y1 } = ROAD, rc = 70;
  const corner = (ax, ay, sx, sy) => {   // (ax, ay): the curb corner; (sx, sy): direction away from the road
    b.save(); b.beginPath();
    b.moveTo(ax + sx * 2000, ay); b.lineTo(ax + sx * rc, ay); b.arcTo(ax, ay, ax, ay + sy * rc, rc); b.lineTo(ax, ay + sy * 2000); b.lineTo(ax + sx * 2000, ay + sy * 2000); b.closePath();
    b.fillStyle = '#4b4a50'; b.fill(); b.clip();
    b.strokeStyle = 'rgba(20,20,24,.5)'; b.lineWidth = 2;
    for (let g = -2000; g < 2000; g += 34) { b.beginPath(); b.moveTo(ax + g, ay - 2000); b.lineTo(ax + g, ay + 2000); b.stroke(); b.beginPath(); b.moveTo(ax - 2000, ay + g); b.lineTo(ax + 2000, ay + g); b.stroke(); }
    b.restore();
    b.beginPath(); b.moveTo(ax + sx * 2000, ay); b.lineTo(ax + sx * rc, ay); b.arcTo(ax, ay, ax, ay + sy * rc, rc); b.lineTo(ax, ay + sy * 2000);
    b.strokeStyle = '#8a8990'; b.lineWidth = 9; b.stroke(); b.strokeStyle = 'rgba(0,0,0,.45)'; b.lineWidth = 3; b.stroke();
  };
  corner(x0, y0, -1, -1); corner(x1, y0, 1, -1); corner(x0, y1, -1, 1); corner(x1, y1, 1, 1);
  // markings, worn paint
  const paint = (px, py, w, h, a = .82) => { b.fillStyle = `rgba(222,222,215,${a})`; b.fillRect(px, py, w, h); };
  for (let y = y0 + 22; y < y1 - 30; y += 52) { paint(x0 - 150, y, 120, 28); paint(x1 + 30, y, 120, 28); }     // zebras, left and right arms
  for (let xx = x0 + 22; xx < x1 - 30; xx += 52) { paint(xx, y0 - 150, 28, 120); paint(xx, y1 + 30, 28, 120); } // zebras, top and bottom arms
  paint(x0 - 180, CY - 4, -900, 3); paint(x0 - 180, CY + 4, -900, 3); paint(x1 + 180, CY - 4, 900, 3); paint(x1 + 180, CY + 4, 900, 3);
  paint(CX - 6, y0 - 180, 3, -900); paint(CX + 3, y0 - 180, 3, -900); paint(CX - 6, y1 + 180, 3, 900); paint(CX + 3, y1 + 180, 3, 900);
  for (const yy of [y0 + 170, y1 - 170]) for (let xx = x0 - 200; xx > -60; xx -= 110) paint(xx - 60, yy, 60, 6);
  for (const yy of [y0 + 170, y1 - 170]) for (let xx = x1 + 200; xx < W + 60; xx += 110) paint(xx, yy, 60, 6);
  paint(x0 - 168, CY + 8, 8, y1 - CY - 16, .9); paint(x1 + 160, y0 + 8, 8, CY - y0 - 16, .9);                     // stop lines
  // manholes
  for (const [mx, my] of [[1210, 300], [700, 790]]) {
    b.fillStyle = '#26262a'; b.beginPath(); b.arc(mx, my, 26, 0, 7); b.fill(); b.strokeStyle = '#5a5a60'; b.lineWidth = 3; b.stroke();
    b.strokeStyle = 'rgba(90,90,96,.6)'; b.lineWidth = 2; for (let k = -18; k <= 18; k += 9) { b.beginPath(); b.moveTo(mx - 20, my + k); b.lineTo(mx + 20, my + k); b.stroke(); }
  }
  // trees and lamps on the corners
  for (const [tx, ty, r] of [[430, 90, 70], [250, 160, 60], [1500, 70, 75], [1720, 150, 60], [400, 1000, 70], [1530, 990, 72], [130, 960, 55], [1800, 1010, 60]]) {
    b.save(); b.shadowColor = 'rgba(0,0,0,.6)'; b.shadowBlur = 30; b.shadowOffsetX = 14; b.shadowOffsetY = 18;
    b.fillStyle = '#0e1f15'; b.beginPath(); b.arc(tx, ty, r, 0, 7); b.fill(); b.restore();
    for (let k = 0; k < 26; k++) { const a = rnd(tx + k, 1) * 6.28, rr = rnd(tx + k, 2) * r * .75; b.fillStyle = `rgba(${30 + rnd(k, tx) * 30},${60 + rnd(k, ty) * 40},${40 + rnd(k, 3) * 20},.55)`; b.beginPath(); b.arc(tx + rr * Math.cos(a), ty + rr * Math.sin(a), r * (.25 + rnd(k, 4) * .25), 0, 7); b.fill(); }
  }
  // night: darken everything, then light it back with lamp pools and shop spill
  b.fillStyle = 'rgba(4,4,12,.55)'; b.fillRect(0, 0, W, H);
  b.globalCompositeOperation = 'lighter';
  for (const [lx, ly] of [[x0 - 40, y0 - 40], [x1 + 40, y0 - 40], [x0 - 40, y1 + 40], [x1 + 40, y1 + 40], [CX, CY]]) {
    const big = lx === CX; glow(b, lx, ly, big ? 720 : 520, [255, 176, 100], big ? .22 : .2); glow(b, lx, ly, big ? 0 : 26, [255, 230, 190], .9);
  }
  for (const [lx, ly, col] of [[60, 60, [255, 43, 214]], [W - 60, 70, [0, 229, 255]], [70, H - 60, [0, 229, 255]], [W - 70, H - 60, [255, 43, 214]]]) glow(b, lx, ly, 420, col, .14);
  b.globalCompositeOperation = 'source-over';
  return c;
}
function buildPuffs() {
  PUFF = [0, 1, 2, 3].map(sd => {
    const n = 128, [c, b] = mk(n, n), im = b.createImageData(n, n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const dx = i / n * 2 - 1, dy = j / n * 2 - 1, dd = Math.hypot(dx, dy), v = fbm(i / n * 4, j / n * 4, sd + 1);
      const a = cl((1 - dd) * 1.6 - (1 - v) * 1.1) * cl(1 - dd * dd), k = (j * n + i) * 4, sh = .8 + .2 * v;
      im.data[k] = 220 * sh; im.data[k + 1] = 216 * sh; im.data[k + 2] = 228 * sh; im.data[k + 3] = 255 * Math.pow(a, 1.2);
    }
    b.putImageData(im, 0, 0); return c;
  });
}
// "Thank you" in rubber: streaky smears clipped to the letters, a soft overspray halo behind
function buildRubber() {
  const [c, b] = mk(W, H), f = font('h', 150), str = 'Thank you';
  b.font = f; TW = b.measureText(str).width;
  const bx = CX - TW / 2 - 20, by = CY - 120, bw = TW + 40, bh = 190;
  b.fillStyle = 'rgba(8,8,10,.9)'; b.fillRect(bx, by, bw, bh);
  b.lineCap = 'round';
  for (let k = 0; k < 2600; k++) {
    const px = bx + rnd(k, 1) * bw, py = by + rnd(k, 2) * bh, L = 14 + rnd(k, 3) * 60, a = (rnd(k, 4) - .5) * .35;
    b.strokeStyle = rnd(k, 5) < .7 ? `rgba(0,0,0,${.15 + rnd(k, 6) * .35})` : `rgba(120,118,124,${.06 + rnd(k, 7) * .14})`;
    b.lineWidth = 1.5 + rnd(k, 8) * 5; b.beginPath(); b.moveTo(px, py); b.lineTo(px + L * Math.cos(a), py + L * Math.sin(a)); b.stroke();
  }
  b.globalCompositeOperation = 'destination-in'; b.textAlign = 'center'; b.textBaseline = 'alphabetic';
  b.fillStyle = '#000'; b.fillText(str, CX, CY + 52);
  b.globalCompositeOperation = 'destination-over';
  b.lineJoin = 'round'; b.strokeStyle = 'rgba(0,0,0,.16)'; b.lineWidth = 16; b.strokeText(str, CX, CY + 52);
  b.strokeStyle = 'rgba(0,0,0,.12)'; b.lineWidth = 30; b.strokeText(str, CX, CY + 52);
  b.globalCompositeOperation = 'source-over';
  RUBBER = c;
}

// ------------------------------------------------------------------ the car's path, in screen px; yaw is the nose angle (y down)
const TA = .8, OM = 2 * PI / 2.1, TB = TA + 2.1, VA = RX * OM;      // in along the bottom, one lap, out to the left
function beta(t) {            // drift angle: flick in, hold with a little hunting, a fishtail as it straightens
  return .82 * seg(t, .42, .95, E.back) * (1 - seg(t, 2.75, 3.25, E.io)) + .06 * Math.sin(t * 9) * seg(t, 1, 1.4) * (1 - seg(t, 2.6, 2.9))
    - .22 * Math.sin(PI * cl((t - 3.05) / .45)) ;
}
function path(t) {
  if (t < TA) return [CX + VA * (TA - t), CY + RY, PI];
  if (t < TB) { const ph = PI / 2 + OM * (t - TA); return [CX + RX * Math.cos(ph), CY + RY * Math.sin(ph), Math.atan2(RY * Math.cos(ph), -RX * Math.sin(ph))]; }
  const u = t - TB; return [CX - VA * u - 1900 * u * u, CY + RY, PI];
}
function pose(t) { const [px, py, h] = path(t); const yaw = h + beta(t); return { px, py, yaw, c: Math.cos(yaw), s: Math.sin(yaw) }; }
const L2S = (q, lz, lx) => [q.px + S * (lz * q.c - lx * q.s), q.py + S * (lz * q.s + lx * q.c)];   // lz forward, lx to the right
const slide = t => cl(Math.abs(beta(t)) * 3 - .3);

// ------------------------------------------------------------------ marks, smoke, car
const T0 = .45, T1 = 3.4;
function marks(t) {
  const t1 = Math.min(t, T1); if (t1 <= T0) return;
  x.lineCap = 'round'; x.lineJoin = 'round';
  for (const [lz, lx, a] of [[-1.48, -.9, .5], [-1.48, .9, .5], [1.45, -.9, .2], [1.45, .9, .2]]) {
    const runs = []; let cur = null;
    for (let tb = T0; tb <= t1 + 1e-6; tb += 1 / 160) {
      const k = slide(tb); if (k < .15) { cur = null; continue; }
      if (!cur) runs.push(cur = []); cur.push(L2S(pose(tb), lz, lx));
    }
    for (const [w, al] of [[24, .22], [15, .45], [8, .5]]) {
      x.strokeStyle = `rgba(6,6,8,${a * al * 1.6})`; x.lineWidth = w;
      for (const r of runs) { if (r.length < 2) continue; x.beginPath(); r.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); }
    }
  }
}
const NP = 230;
function smoke(t) {
  const fade = 1 - seg(t, 3.5, 4.4);
  for (let w = 0; w < 2; w++) for (let i = 0; i < NP; i++) {
    const tb = T0 + .1 + i * (T1 - T0) / NP + rnd(i, w) * .006, a = t - tb; if (a <= 0) break;
    const k = slide(tb); if (k <= 0) continue;
    const life = 1.3 + rnd(i, w + 3) * 1.1; if (a > life) continue;
    const q = pose(tb), side = w ? 1 : -1, [wx, wy] = L2S(q, -1.55, side * .95);
    // thrown back and out by the spinning tyres, then drifting on the night breeze
    const vx = -q.c * 120 - q.s * side * 60 + (rnd(i, w + 5) - .5) * 160 + 25, vy = -q.s * 120 + q.c * side * 60 + (rnd(i, w + 6) - .5) * 160 - 18;
    const dd = (1 - Math.exp(-a * 2)) / 2, px = wx + vx * dd * 2 + 30 * a, py = wy + vy * dd * 2 - 14 * a;
    const r = 26 + 150 * (1 - Math.exp(-a * 1.6)) + a * 30, al = k * .62 * cl(a * 12) * Math.pow(1 - a / life, 1.3) * fade;
    x.save(); x.globalAlpha = al; x.translate(px, py); x.rotate(rnd(i, w + 7) * 6.28 + a * (rnd(i, w + 8) - .5));
    x.drawImage(PUFF[(i + w) % 4], -r, -r, 2 * r, 2 * r); x.restore();
  }
}
// a low wedge supercar from above (after the Revuelto SV): wide hips, cab-forward canopy, louvred engine cover, wing
function car(q, t, ghost = 1) {
  x.save(); x.translate(q.px, q.py); x.rotate(q.yaw); x.scale(S, S); x.globalAlpha = ghost;
  const shape = pts => { x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); };
  const mirror = pts => [...pts, ...pts.slice().reverse().map(([a, b]) => [a, -b])];
  if (ghost === 1) {
    x.save(); x.shadowColor = 'rgba(0,0,0,.75)'; x.shadowBlur = 26; x.shadowOffsetX = .18 * S; x.shadowOffsetY = .25 * S;
    x.fillStyle = 'rgba(0,0,0,.5)'; rrect(-2.5, -1.08, 5, 2.16, .5); x.fill(); x.restore();
    const st = cl(-beta(t) * 1.1, -.6, .6);     // counter-steer
    for (const [lz, lx, s, w] of [[-1.48, -.9, 0, .34], [-1.48, .9, 0, .34], [1.45, -.9, st, .28], [1.45, .9, st, .28]]) {
      x.save(); x.translate(lz, lx); x.rotate(s); x.fillStyle = '#0c0c0e'; x.fillRect(-.36, -w / 2, .72, w); x.fillStyle = '#2a2a2e'; x.fillRect(-.36, -.03, .72, .06); x.restore();
    }
  }
  // body: narrow nose, pinched doors, wide rear hips
  x.beginPath();
  x.moveTo(2.47, 0); x.lineTo(2.45, -.5); x.quadraticCurveTo(2.42, -.86, 2.12, -.93); x.lineTo(1.5, -1.0); x.quadraticCurveTo(.7, -1.0, .15, -.92);
  x.quadraticCurveTo(-.7, -.9, -1.25, -1.05); x.lineTo(-2.0, -1.04); x.quadraticCurveTo(-2.42, -1.0, -2.47, -.8); x.lineTo(-2.47, 0);
  x.lineTo(-2.47, .8); x.quadraticCurveTo(-2.42, 1.0, -2.0, 1.04); x.lineTo(-1.25, 1.05); x.quadraticCurveTo(-.7, .9, .15, .92);
  x.quadraticCurveTo(.7, 1.0, 1.5, 1.0); x.lineTo(2.12, .93); x.quadraticCurveTo(2.42, .86, 2.45, .5); x.closePath();
  let g = x.createLinearGradient(0, -1.05, 0, 1.05);
  g.addColorStop(0, '#300206'); g.addColorStop(.16, '#8a0a14'); g.addColorStop(.38, '#bc1422'); g.addColorStop(.5, '#d8343e'); g.addColorStop(.62, '#bc1422'); g.addColorStop(.84, '#8a0a14'); g.addColorStop(1, '#300206');
  x.fillStyle = g; x.fill();
  if (ghost < 1) { x.restore(); return; }
  x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = .03; x.stroke();
  // sharp hood creases and a hexagonal vent
  x.strokeStyle = 'rgba(40,0,4,.55)'; x.lineWidth = .025;
  for (const s of [-1, 1]) { x.beginPath(); x.moveTo(2.42, s * .3); x.lineTo(1.25, s * .5); x.moveTo(2.1, s * .9); x.lineTo(1.3, s * .72); x.stroke(); }
  shape(Array.from({ length: 6 }, (_, i) => [1.85 + .2 * Math.cos(i * PI / 3), .2 * Math.sin(i * PI / 3) * .8])); x.fillStyle = '#0b0b0d'; x.fill();
  // side intakes behind the doors
  x.fillStyle = '#0a0a0c'; for (const s of [-1, 1]) { shape([[-.15, s * .92], [-1.2, s * 1.04], [-1.05, s * .74]]); x.fill(); }
  // canopy: windscreen, black roof, louvred engine cover with a spine
  shape(mirror([[1.28, -.56], [.42, -.66]]));
  g = x.createLinearGradient(.42, -.7, 1.28, .7); g.addColorStop(0, '#0a0d16'); g.addColorStop(.42, '#2a3650'); g.addColorStop(.52, '#0c1018'); g.addColorStop(1, '#080a10'); x.fillStyle = g; x.fill();
  shape(mirror([[.42, -.66], [-.25, -.62], [-.62, -.56]]));
  g = x.createLinearGradient(0, -.66, 0, .66); g.addColorStop(0, '#060608'); g.addColorStop(.45, '#2c2c33'); g.addColorStop(1, '#08080a'); x.fillStyle = g; x.fill();
  shape(mirror([[-.62, -.56], [-1.4, -.6], [-2.05, -.48]])); x.fillStyle = '#0b0b0e'; x.fill();
  x.save(); x.clip(); x.strokeStyle = 'rgba(120,120,135,.35)'; x.lineWidth = .02;
  for (let a = -2.05; a < -.6; a += .19) for (let b = -.6; b < .6; b += .22) {
    const cx = a + (Math.round((b + .6) / .22) % 2 ? .095 : 0); x.beginPath();
    for (let k = 0; k <= 6; k++) { const th = k * PI / 3; x.lineTo(cx + .07 * Math.cos(th), b + .07 * Math.sin(th)); } x.stroke();
  }
  x.restore();
  x.fillStyle = '#1c1c22'; x.fillRect(-2.05, -.035, 1.45, .07);
  x.fillStyle = '#16161a'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(.55, s * 1.04, .11, .07, 0, 0, 7); x.fill(); }
  // rear wing with end plates
  g = x.createLinearGradient(-2.55, 0, -2.2, 0); g.addColorStop(0, '#0a0a0c'); g.addColorStop(.6, '#2e2e36'); g.addColorStop(1, '#0c0c0e');
  x.fillStyle = g; x.fillRect(-2.55, -.98, .35, 1.96); x.fillStyle = '#050506'; x.fillRect(-2.58, -1.0, .42, .05); x.fillRect(-2.58, .95, .42, .05);
  // Y lamps, front white, rear red
  x.lineCap = 'round';
  for (const s of [-1, 1]) {
    x.strokeStyle = '#f4f9ff'; x.lineWidth = .05; x.beginPath(); x.moveTo(2.3, s * .62); x.lineTo(2.42, s * .48); x.moveTo(2.3, s * .62); x.lineTo(2.36, s * .82); x.moveTo(2.3, s * .62); x.lineTo(2.12, s * .66); x.stroke();
    x.strokeStyle = '#ff2a2a'; x.beginPath(); x.moveTo(-2.4, s * .66); x.lineTo(-2.46, s * .5); x.moveTo(-2.4, s * .66); x.lineTo(-2.45, s * .84); x.moveTo(-2.4, s * .66); x.lineTo(-2.25, s * .7); x.stroke();
  }
  x.restore();
}
function rrect(px, py, w, h, r) { x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r); x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath(); }
function lights(q, t) {
  x.save(); x.globalCompositeOperation = 'lighter'; x.translate(q.px, q.py); x.rotate(q.yaw);
  // two beams, each three nested fans so the edges fall off softly
  const g = x.createRadialGradient(2.3 * S, 0, 0, 2.3 * S, 0, 13 * S); g.addColorStop(0, 'rgba(205,218,255,.07)'); g.addColorStop(.5, 'rgba(205,218,255,.03)'); g.addColorStop(1, 'rgba(205,218,255,0)');
  x.fillStyle = g;
  for (const sd of [-1, 1]) for (let k = 1; k <= 8; k++) { const hw = .05 * k;
    const a0 = sd * .06 - hw, a1 = sd * .06 + hw; x.beginPath(); x.moveTo(2.3 * S, sd * .66 * S);
    x.arc(2.3 * S, sd * .66 * S, 13 * S, a0, a1); x.closePath(); x.fill();
  }
  for (const s of [-1, 1]) glow(x, 2.35 * S, s * .62 * S, 34, [220, 235, 255], .9);
  glow(x, -2.5 * S, 0, 2.2 * S, [255, 30, 30], .4, .9); for (const s of [-1, 1]) glow(x, -2.45 * S, s * .66 * S, .7 * S, [255, 40, 40], .7);
  x.restore();
}

// ------------------------------------------------------------------ the plate
const build = () => { if (!GROUND) { GROUND = buildGround(); buildPuffs(); buildRubber(); } };
document.fonts.ready.then(() => setTimeout(build, 400));
PLATES.thanks = (t, s) => {
  build();
  if (s) s._fx = { bloom: .5, grain: .06, ca: 2 };
  // drone: a slow settle and push-in, a little buffet while the car is sideways
  const zoom = 1.06 - .05 * seg(t, 0, 4.2, E.io), rot = -.02 * (1 - seg(t, 0, 4.2, E.io)), amp = 3 * seg(t, .9, 1.2) * (1 - seg(t, 2.8, 3.2));
  x.save(); x.translate(CX + amp * Math.sin(t * 41), CY + amp * Math.sin(t * 33 + 1)); x.rotate(rot); x.scale(zoom, zoom); x.translate(-CX, -CY);
  x.drawImage(GROUND, 0, 0);
  marks(t);
  // the rubber lettering, laid left to right with a hot edge and fresh smoke at the front
  const x0 = CX - TW / 2 - 20, x1 = CX + TW / 2 + 20, sw = lerp(x0, x1, seg(t, 3.0, 3.85, E.io));
  if (t > 3) {
    x.save(); x.beginPath(); x.rect(0, 0, sw, H); x.clip(); x.drawImage(RUBBER, 0, 0); x.restore();
    const hot = 1 - seg(t, 3.75, 4.1);
    if (hot > 0) { x.globalCompositeOperation = 'lighter'; glow(x, sw, CY - 10, 120, [255, 110, 40], .32 * hot, .9); x.globalCompositeOperation = 'source-over'; }
  }
  const q = pose(t), onScreen = q.px > -260 && q.px < W + 260;
  if (onScreen) {
    for (const [dt, a] of [[.03, .12], [.016, .2]]) car(pose(t - dt), t - dt, a);   // motion smear
    car(q, t); lights(q, t);
  }
  smoke(t);
  for (let j = 0; j < 22; j++) {          // puffs where the lettering is being burnt in
    const px = lerp(x0, x1, j / 21), born = 3.0 + .85 * invIo((px - x0) / (x1 - x0)), a = t - born;
    if (a <= 0 || a > .9) continue;
    const r = 40 + 120 * a, al = .5 * cl(a * 10) * (1 - a / .9);
    x.save(); x.globalAlpha = al; x.translate(px + 40 * a, CY - 10 + (rnd(j, 30) - .5) * 90 - 50 * a); x.rotate(rnd(j, 31) * 6.28);
    x.drawImage(PUFF[j % 4], -r, -r, 2 * r, 2 * r); x.restore();
  }
  x.restore();

  const ka = seg(t, 3.9, 4.45);
  if (ka > 0) {
    x.font = font('m', 28); x.textAlign = 'center'; x.globalAlpha = ka; x.fillStyle = '#e4e2ec';
    x.fillText('R E G E N D Y N A    ·    M E 3 1 0 6    ·    I I T   P A T N A', CX, CY + 128); x.globalAlpha = 1; x.textAlign = 'left';
  }
  const bh = BAR * seg(t, 0, .6, E.o3);
  x.fillStyle = '#000'; x.fillRect(0, 0, W, bh); x.fillRect(0, H - bh, W, bh);
  const fb = 1 - seg(t, 0, .45); if (fb > 0) { x.fillStyle = `rgba(0,0,0,${fb})`; x.fillRect(0, 0, W, H); }
};
// inverse of E.io, to find when the sweep passes a point
function invIo(y) { y = cl(y); return y < .5 ? Math.cbrt(y / 4) : 1 - Math.cbrt((1 - y) * 2) / 2; }
})();
