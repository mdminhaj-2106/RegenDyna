// Finale, experiment 1: "the swipe". A wet night street seen from waist height. A car runs at the lens,
// flicks into a drift, its tail swipes past the camera, tyre smoke fills the frame, and "Thank you" is
// left behind when it clears. Everything is over by t = 4.6 s.
// Like every plate it is a pure function of t (so ?t=3 freezes it). The street is a real perspective
// projection: the city is drawn once into a cached canvas, the car is a lofted low-poly mesh shaded per
// face, and the smoke is deterministic particles. The engine's post chain adds the bloom and grain.
(() => {
const { W, H, x, E, cl, lerp, seg, hash, font, PLATES } = MO;
const PI = Math.PI, F = 1100, CX = W / 2, HZ = 520, CAM_H = .95, NEAR = .12, BAR = 138;
const rnd = (i, k = 0) => hash(i * 7.31 + k * 13.17 + .5);
const P = (X, Y, Z) => [CX + F * X / Z, HZ - F * (Y - CAM_H) / Z];
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const HAZE = [34, 17, 44];
const fog = (c, z) => { const k = 1 - Math.exp(-z / 85); return [lerp(c[0], HAZE[0], k), lerp(c[1], HAZE[1], k), lerp(c[2], HAZE[2], k)]; };
const dimL = z => Math.exp(-z / 150);
const NEON = [[255, 43, 214], [0, 229, 255], [255, 176, 0], [255, 40, 60], [150, 90, 255], [60, 255, 150]];
const WORDS = ['REGEN', 'DYNA', 'DRIFT', 'RAMEN', 'HOTEL', 'EV', '24H', 'VOLT', 'ME3106', 'BAR', 'KWH', 'IITP'];

function glow(b, px, py, r, c, a, sy = 1) {
  if (r < .5 || a <= .002) return;
  b.save(); b.translate(px, py); b.scale(1, sy);
  const g = b.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, rgb(c, a)); g.addColorStop(.22, rgb(c, a * .42)); g.addColorStop(1, rgb(c, 0));
  b.fillStyle = g; b.beginPath(); b.arc(0, 0, r, 0, 7); b.fill(); b.restore();
}
function wpath(b, pts) { b.beginPath(); pts.forEach((p, i) => { const [sx, sy] = P(p[0], p[1], p[2]); i ? b.lineTo(sx, sy) : b.moveTo(sx, sy); }); b.closePath(); }

// ------------------------------------------------------------------ the street (drawn once)
let CITY = null, PUFF = null, VEIL = null;
function buildCity() {
  const [c, b] = mk(W, H);
  let g = b.createLinearGradient(0, 0, 0, HZ);
  g.addColorStop(0, '#030208'); g.addColorStop(.5, '#0d0818'); g.addColorStop(.86, '#2d1031'); g.addColorStop(1, '#4a1a2e');
  b.fillStyle = g; b.fillRect(0, 0, W, HZ + 1);
  // far skyline
  for (let i = 0, X = -170; X < 170; i++) {
    const w = 5 + rnd(i, 1) * 14, h = 16 + rnd(i, 2) ** 2 * 95, Z = 300;
    const [x0, y0] = P(X, h, Z), [x1, y1] = P(X + w, 0, Z);
    b.fillStyle = '#170c1f'; b.fillRect(x0, y0, x1 - x0 + 1, y1 - y0);
    for (let k = 0; k < 30; k++) if (rnd(i * 40 + k, 4) < .35) { b.fillStyle = rnd(i * 40 + k, 8) < .7 ? 'rgba(255,190,120,.55)' : 'rgba(170,210,255,.5)'; b.fillRect(x0 + rnd(i * 40 + k, 5) * (x1 - x0), y0 + rnd(i * 40 + k, 6) * (y1 - y0), 2, 2); }
    if (h > 80) { b.globalCompositeOperation = 'lighter'; glow(b, (x0 + x1) / 2, y0 - 3, 9, [255, 30, 30], .8); b.globalCompositeOperation = 'source-over'; }
    X += w;
  }
  // ground: road and pavements, wet, picking up the sky glow toward the horizon
  g = b.createLinearGradient(0, HZ, 0, H); g.addColorStop(0, rgb(HAZE)); g.addColorStop(.25, '#120d18'); g.addColorStop(1, '#0b0a0f');
  b.fillStyle = g; b.fillRect(0, HZ, W, H - HZ);
  g = b.createLinearGradient(0, HZ, 0, H); g.addColorStop(0, rgb(HAZE)); g.addColorStop(.2, '#16121b'); g.addColorStop(1, '#17141c');
  for (const s of [-1, 1]) { wpath(b, [[s * 7, .15, 1], [s * 14, .15, 1], [s * 14, .15, 340], [s * 7, .15, 340]]); b.fillStyle = g; b.fill(); }
  b.strokeStyle = 'rgba(150,135,160,.28)'; b.lineWidth = 2;
  for (const s of [-1, 1]) { const [a1, a2] = P(s * 7, .15, 1.6), [b1, b2] = P(s * 7, .15, 340); b.beginPath(); b.moveTo(a1, a2); b.lineTo(b1, b2); b.stroke(); }
  // markings: double centre line, dashed lanes, edge lines
  const paint = (X0, X1, Z0, Z1) => { const zm = (Z0 + Z1) / 2; wpath(b, [[X0, 0, Z0], [X1, 0, Z0], [X1, 0, Z1], [X0, 0, Z1]]); b.fillStyle = rgb(fog([190, 188, 196], zm), .75); b.fill(); };
  for (let Z = 1.2; Z < 300; Z += 6) { paint(-.2, -.1, Z, Z + 6.05); paint(.1, .2, Z, Z + 6.05); paint(-6.75, -6.62, Z, Z + 6.05); paint(6.62, 6.75, Z, Z + 6.05); }
  for (let Z = 2; Z < 300; Z += 10) for (const X of [-3.5, 3.5]) paint(X - .07, X + .07, Z, Z + 4);

  // buildings, far to near
  const blocks = [];
  for (const s of [-1, 1]) for (let z = 5, i = s > 0 ? 0 : 500; z < 270; i++) {
    const len = 7 + rnd(i, 1) * 18, h = 9 + rnd(i, 2) * 34;
    blocks.push({ s, i, z0: z, z1: z + len, h, X: s * (10.5 + rnd(i, 3) * 1.2), base: [16 + rnd(i, 4) * 16, 14 + rnd(i, 5) * 12, 22 + rnd(i, 6) * 16] });
    z += len + (rnd(i, 7) < .25 ? 2.5 : 0);
  }
  blocks.sort((a, b2) => b2.z0 - a.z0);
  for (const B of blocks) {
    const { s, i, z0, z1, h, X } = B;
    // end wall toward the camera
    wpath(b, [[X, 0, z0], [X + s * 30, 0, z0], [X + s * 30, h, z0], [X, h, z0]]); b.fillStyle = rgb(fog(B.base.map(v => v * .55), z0)); b.fill();
    // facade
    wpath(b, [[X, 0, z0], [X, 0, z1], [X, h, z1], [X, h, z0]]);
    const [n0] = P(X, h / 2, z0), [n1] = P(X, h / 2, z1);
    g = b.createLinearGradient(n0, 0, n1, 0); g.addColorStop(0, rgb(fog(B.base, z0))); g.addColorStop(1, rgb(fog(B.base, z1)));
    b.fillStyle = g; b.fill();
    const Xf = X - s * .02;
    // windows
    const lit = .25 + rnd(i, 8) * .35, warm = rnd(i, 9);
    for (let y = 4.4, f = 0; y < h - 1.6; y += 3.3, f++) for (let zc = z0 + 1.2, k = 0; zc < z1 - 1; zc += 2.6, k++) {
      const q = i * 997 + f * 31 + k, on = rnd(q, 10) < lit;
      wpath(b, [[Xf, y, zc - .6], [Xf, y, zc + .6], [Xf, y + 1.7, zc + .6], [Xf, y + 1.7, zc - .6]]);
      if (on) { const col = rnd(q, 11) < warm ? [255, 192, 120] : rnd(q, 12) < .8 ? [185, 212, 255] : [255, 120, 200]; b.fillStyle = rgb(col, (.35 + .55 * rnd(q, 13)) * dimL(zc)); }
      else b.fillStyle = rgb(fog([10, 12, 22], zc), .9);
      b.fill();
    }
    // shopfront
    if (rnd(i, 14) < .78) {
      const col = rnd(i, 15) < .6 ? [255, 205, 140] : rnd(i, 16) < .5 ? [190, 225, 255] : [255, 150, 210];
      wpath(b, [[Xf, .35, z0 + .4], [Xf, .35, z1 - .4], [Xf, 3, z1 - .4], [Xf, 3, z0 + .4]]); b.fillStyle = rgb(col, .62 * dimL(z0)); b.fill();
      b.strokeStyle = rgb(fog([8, 6, 10], z0), .8); b.lineWidth = Math.max(1, F * .08 / z0);
      for (let zm = z0 + 2; zm < z1 - .5; zm += 2.2) { const [a1, a2] = P(Xf, .35, zm), [b1, b2] = P(Xf, 3, zm); b.beginPath(); b.moveTo(a1, a2); b.lineTo(b1, b2); b.stroke(); }
      b.globalCompositeOperation = 'lighter';
      const [px, py] = P(s * 9.4, 0, (z0 + z1) / 2); glow(b, px, py, F * 4 / ((z0 + z1) / 2), col, .1 * dimL(z0), .35);
      b.globalCompositeOperation = 'source-over';
    }
    // neon strip along the facade
    if (rnd(i, 17) < .45) {
      const col = NEON[(rnd(i, 18) * NEON.length) | 0], zm = (z0 + z1) / 2, [a1, a2] = P(Xf, 3.5, z0 + .6), [b1, b2] = P(Xf, 3.5, z1 - .6);
      b.save(); b.strokeStyle = rgb(col, dimL(zm) * .95 + .05); b.lineWidth = Math.max(1.2, F * .08 / zm); b.shadowColor = rgb(col); b.shadowBlur = 14;
      b.beginPath(); b.moveTo(a1, a2); b.lineTo(b1, b2); b.stroke(); b.restore();
    }
  }
  // signs and street lamps, far to near (neither can be hidden by a facade)
  const props = [];
  for (const s of [-1, 1]) for (let z = 12, i = s > 0 ? 0 : 300; z < 150; i++) { props.push({ k: 'sign', s, i, z }); z += 6 + rnd(i, 20) * 9; }
  for (const s of [-1, 1]) for (let z = 9 + (s > 0 ? 12 : 0); z < 260; z += 24) props.push({ k: 'lamp', s, z });
  props.sort((a, b2) => b2.z - a.z);
  for (const o of props) {
    const { s, z } = o;
    if (o.k === 'sign') {
      const i = o.i, y0 = 3.9 + rnd(i, 21) * 3, hs = 3.2 + rnd(i, 22) * 4, word = WORDS[(rnd(i, 23) * WORDS.length) | 0], col = NEON[(rnd(i, 24) * NEON.length) | 0];
      const [xa, ya] = P(s * 9.0, y0 + hs, z), [xb, yb] = P(s * 10.4, y0, z), x0 = Math.min(xa, xb), w = Math.abs(xb - xa), hh = yb - ya, A = dimL(z);
      const box = rnd(i, 25) < .45;
      b.save();
      b.fillStyle = box ? rgb(col.map(v => v * .55 + 90), .9 * A + .1) : rgb(fog([8, 5, 12], z)); b.fillRect(x0, ya, w, hh);
      b.shadowColor = rgb(col); b.shadowBlur = F * .6 / z;
      b.strokeStyle = rgb(col, A * .9 + .1); b.lineWidth = Math.max(1, F * .07 / z); b.strokeRect(x0, ya, w, hh);
      const n = word.length, lh = hh / n, fs = Math.min(w * .8, lh * .82);
      b.font = `500 ${fs}px Ubuntu`; b.textAlign = 'center'; b.textBaseline = 'middle';
      b.fillStyle = box ? 'rgba(20,8,20,.9)' : rgb(col, A * .95 + .05); if (box) b.shadowBlur = 0;
      for (let k = 0; k < n; k++) b.fillText(word[k], x0 + w / 2, ya + (k + .5) * lh);
      b.restore();
      b.globalCompositeOperation = 'lighter';
      const [rx, ry] = P(s * 9.7, -(y0 + hs / 2), z); glow(b, rx, ry, F * 1.1 / z, col, .28 * A, 3.2);
      b.globalCompositeOperation = 'source-over';
    } else {
      const X = s * 7.4, Xh = s * 5.4, A = dimL(z);
      b.strokeStyle = rgb(fog([10, 9, 13], z * .6)); b.lineWidth = Math.max(1, F * .16 / z);
      const [p1, p2] = P(X, 0, z), [q1, q2] = P(X, 8, z), [h1, h2] = P(Xh, 8.15, z);
      b.beginPath(); b.moveTo(p1, p2); b.lineTo(q1, q2); b.lineTo(h1, h2); b.stroke();
      b.globalCompositeOperation = 'lighter';
      // light cone through the haze, pool on the wet road, its streaked reflection
      const [c1, c2] = P(Xh - s * .1, 7.9, z), [g1, g2] = P(Xh - 3, 0, z), [g3] = P(Xh + 3, 0, z);
      g = b.createLinearGradient(0, c2, 0, g2); g.addColorStop(0, `rgba(255,180,105,${.13 * A})`); g.addColorStop(1, 'rgba(255,180,105,0)');
      b.fillStyle = g; b.beginPath(); b.moveTo(c1, c2); b.lineTo(g1, g2); b.lineTo(g3, g2); b.closePath(); b.fill();
      const [o1, o2] = P(Xh, 0, z), [, oa] = P(Xh, 0, z - 6), [, ob] = P(Xh, 0, z + 6);
      glow(b, o1, o2, F * 7 / z, [255, 165, 90], .2 * A, Math.abs(oa - ob) / 2 / (F * 7 / z));
      glow(b, c1, c2, F * 1.7 / z, [255, 185, 110], .55 * A); glow(b, c1, c2, F * .28 / z + 1, [255, 240, 215], .95 * A + .05);
      const [m1, m2] = P(Xh, -7.9, z); glow(b, m1, m2, F * .9 / z, [255, 180, 100], .4 * A, 4.5);
      b.globalCompositeOperation = 'source-over';
    }
  }
  // haze band where the street meets the sky
  b.globalCompositeOperation = 'lighter';
  g = b.createLinearGradient(0, HZ - 160, 0, HZ + 90); g.addColorStop(0, 'rgba(255,80,150,0)'); g.addColorStop(.6, 'rgba(255,80,150,.07)'); g.addColorStop(1, 'rgba(255,80,150,0)');
  b.fillStyle = g; b.fillRect(0, HZ - 160, W, 250);
  b.globalCompositeOperation = 'source-over';
  return c;
}

// value-noise fbm, for the smoke sprites and the full-frame veil
function fbm(px, py, seed, oct = 4) {
  let s = 0, a = .5, f = 1;
  for (let o = 0; o < oct; o++, a *= .5, f *= 2) {
    const X = px * f, Y = py * f, ix = Math.floor(X), iy = Math.floor(Y), fx = X - ix, fy = Y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const v = (i, j) => hash(i * 1.731 + j * 57.13 + seed * 9.17 + o * 3.3);
    s += a * lerp(lerp(v(ix, iy), v(ix + 1, iy), ux), lerp(v(ix, iy + 1), v(ix + 1, iy + 1), ux), uy);
  }
  return s / (1 - Math.pow(.5, oct));
}
function buildSmoke() {
  PUFF = [0, 1, 2, 3].map(sd => {
    const n = 128, [c, b] = mk(n, n), im = b.createImageData(n, n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const dx = i / n * 2 - 1, dy = j / n * 2 - 1, d = Math.hypot(dx, dy), v = fbm(i / n * 4, j / n * 4, sd + 1);
      const a = cl((1 - d) * 1.6 - (1 - v) * 1.1) * cl(1 - d * d), k = (j * n + i) * 4, sh = .82 + .18 * v - dy * .08;
      im.data[k] = 214 * sh; im.data[k + 1] = 208 * sh; im.data[k + 2] = 222 * sh; im.data[k + 3] = 255 * Math.pow(a, 1.2);
    }
    b.putImageData(im, 0, 0); return c;
  });
  const vw = 384, vh = 216, [c, b] = mk(vw, vh), im = b.createImageData(vw, vh);
  for (let j = 0; j < vh; j++) for (let i = 0; i < vw; i++) {
    const v = fbm(i / 96, j / 96, 7, 5), k = (j * vw + i) * 4;
    im.data[k] = 205 + v * 30; im.data[k + 1] = 198 + v * 30; im.data[k + 2] = 214 + v * 30; im.data[k + 3] = 255 * cl(v * 1.5 - .15);
  }
  b.putImageData(im, 0, 0); VEIL = c;
}

// ------------------------------------------------------------------ the car's run: X, Z (m), yaw (rad); forward = (sin yaw, cos yaw)
const K = [
  [-.5, 3.3, 85, PI], [0, 3.3, 70, PI], [1, 3.3, 40, PI], [1.6, 3.38, 22, PI - .07], [1.95, 3.1, 13.2, PI + .25],
  [2.25, 2.2, 7.9, PI + .95], [2.55, .5, 5.0, PI + 1.55], [2.85, -1.6, 3.1, PI + 2.1], [3.15, -4.2, 3.4, PI + 2.35],
  [3.5, -8.2, 5.2, PI + 2.4], [4, -15, 8.5, PI + 2.3], [5, -30, 15, PI + 2.2], [6, -46, 22, PI + 2.2],
];
function chan(t, j) {
  let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1], h = b[0] - a[0], u = cl((t - a[0]) / h), u2 = u * u, u3 = u2 * u;
  const m = k => { const p = K[Math.max(0, k - 1)], n = K[Math.min(K.length - 1, k + 1)]; return (n[j] - p[j]) / (n[0] - p[0]); };
  return (2 * u3 - 3 * u2 + 1) * a[j] + (u3 - 2 * u2 + u) * h * m(i) + (-2 * u3 + 3 * u2) * b[j] + (u3 - u2) * h * m(i + 1);
}
function pose(t) {
  const X = chan(t, 1), Z = chan(t, 2), yaw = chan(t, 3), d = .01;
  const vx = (chan(t + d, 1) - chan(t - d, 1)) / (2 * d), vz = (chan(t + d, 2) - chan(t - d, 2)) / (2 * d), sp = Math.hypot(vx, vz);
  let slip = Math.atan2(vx, vz) - yaw; slip = sp < .5 ? 0 : Math.atan2(Math.sin(slip), Math.cos(slip));
  return { X, Z, yaw, vx, vz, sp, slip, f: [Math.sin(yaw), Math.cos(yaw)], r: [Math.cos(yaw), -Math.sin(yaw)], roll: -.07 * Math.sin(slip) };
}
// wheel rotation: distance rolled, plus the extra wheelspin of the rear axle while it slides
const SPIN = (() => { const o = [], dt = .01; let d = 0, e = 0; for (let t = -.5; t <= 6.01; t += dt) { const q = pose(t); d += q.sp * dt; e += Math.abs(Math.sin(q.slip)) * 45 * dt; o.push([d, e]); } return o; })();
const spinAt = t => SPIN[Math.max(0, Math.min(SPIN.length - 1, Math.round((t + .5) / .01)))];
const W2 = (q, lx, ly, lz, roll = true) => {
  let ax = lx, ay = ly;
  if (roll) { const c = Math.cos(q.roll), s = Math.sin(q.roll); ax = lx * c - (ly - .5) * s; ay = lx * s + (ly - .5) * c + .5; }
  return [q.X + ax * q.r[0] + lz * q.f[0], ay, q.Z + ax * q.r[1] + lz * q.f[1]];
};

// ------------------------------------------------------------------ the car: a low wedge supercar (after the Revuelto SV), lofted from 11 stations
// [lz, half width, sill y, belt y, top y, top half width, top material to the next station, side glass to the next station]
const ST = [
  [-2.45, .92, .30, .78, .82, .80, 'paint', 0], [-2.30, 1.00, .26, .88, .92, .86, 'louvre', 0], [-1.90, 1.03, .22, .92, .96, .80, 'louvre', 0],
  [-1.30, 1.00, .20, .90, 1.00, .62, 'louvre', 0], [-.70, .96, .20, .86, 1.12, .56, 'roof', 1], [-.10, .95, .20, .84, 1.14, .56, 'roof', 1],
  [.40, .96, .20, .82, 1.06, .60, 'glass', 1], [1.10, .98, .20, .78, .82, .76, 'paint', 0], [1.70, .97, .19, .70, .72, .84, 'paint', 0],
  [2.20, .92, .19, .58, .60, .80, 'paint', 0], [2.45, .82, .20, .46, .48, .70],
];
// sill, lower side (carbon blade), shoulder, glasshouse, top: 10 points per section
const sect = ([lz, hw, yb, ybl, yt, hwt]) => { const ym = lerp(yb + .15, ybl, .45);
  return [[-hw * .94, yb], [-hw * .95, yb + .15], [-hw * .97, ym], [-hw, ybl], [-hwt, yt], [hwt, yt], [hw, ybl], [hw * .97, ym], [hw * .95, yb + .15], [hw * .94, yb]].map(([a, b]) => [a, b, lz]); };
const FACES = [];
for (let i = 0; i < ST.length - 1; i++) {
  const A = sect(ST[i]), B = sect(ST[i + 1]), blade = ST[i][0] >= -1.95 && ST[i + 1][0] <= 1.15;
  for (let j = 0; j < 9; j++) {
    const m = j === 0 || j === 8 ? 'trim' : j === 1 || j === 7 ? (blade ? 'carbon' : 'paint') : j === 2 || j === 6 ? 'paint' : j === 3 || j === 5 ? (ST[i][7] ? 'glass' : 'paint') : ST[i][6];
    FACES.push({ v: [A[j], A[j + 1], B[j + 1], B[j]], m });
  }
}
FACES.push({ v: sect(ST[0]).reverse(), m: 'paint', deco: 'rear' }, { v: sect(ST[ST.length - 1]), m: 'paint', deco: 'front' });
// rear wing: a carbon plane on two struts with end plates; these faces are two-sided, their winding sets the normal
const both = (v, m) => FACES.push({ v, m, fix: true }, { v: v.slice().reverse(), m, fix: true });
both([[-.96, 1.12, -2.18], [-.96, 1.17, -2.52], [.96, 1.17, -2.52], [.96, 1.12, -2.18]], 'carbon');
for (const s of [-1, 1]) {
  both([[s * .97, 1.07, -2.17], [s * .97, 1.09, -2.53], [s * .97, 1.21, -2.53], [s * .97, 1.19, -2.17]], 'carbon');
  both([[s * .3, .86, -2.24], [s * .3, .86, -2.38], [s * .3, 1.14, -2.4], [s * .3, 1.12, -2.26]], 'carbon');
}

const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const CAM = [0, CAM_H, 0], LKEY = norm([.25, 1, -.35]);
const MAT = { paint: [228, 18, 26], roof: [12, 12, 14], glass: [5, 7, 11], trim: [18, 18, 20], carbon: [17, 17, 19], louvre: [9, 9, 11] };
function shade(m, n, c) {
  const V = norm(sub(CAM, c)), nv = Math.max(0, dot(n, V)), R = sub([n[0] * 2 * dot(n, V), n[1] * 2 * dot(n, V), n[2] * 2 * dot(n, V)], V);
  const fr = .04 + .96 * Math.pow(1 - nv, 5), diff = Math.max(0, dot(n, LKEY)), sp = Math.pow(Math.max(0, dot(R, LKEY)), 140) * 150;
  const env = R[1] > 0 ? [lerp(95, 18, R[1]), lerp(40, 12, R[1]), lerp(85, 28, R[1])] : [40, 30, 42];
  env[0] += 255 * Math.max(0, -R[0]) * .22; env[2] += 214 * Math.max(0, -R[0]) * .22; env[1] += 229 * Math.max(0, R[0]) * .18; env[2] += 255 * Math.max(0, R[0]) * .18;
  const b = MAT[m], k = { paint: [.07 + .55 * diff, .12 + .9 * fr, 1], roof: [.3, .3 + fr, 1], glass: [0, .28 + .42 * fr, .6], trim: [.4, .08, .1], carbon: [.45, .26 + .6 * fr, .6], louvre: [.25, .1 + .45 * fr, .4] }[m];
  return [0, 1, 2].map(i => Math.min(255, b[i] * k[0] + env[i] * k[1] + sp * k[2]));
}

function grad(v, m, n, c) {
  const col = shade(m, n, c); if (m === 'trim') return rgb(col);
  let y0 = Infinity, y1 = -Infinity;
  for (const p of v) if (p[2] > NEAR) { const sy = P(p[0], p[1], p[2])[1]; y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
  if (!(y1 > y0 + 2)) return rgb(col);
  const g = x.createLinearGradient(0, y0, 0, y1), hi = m === 'glass' ? 1.3 : 1.45;
  g.addColorStop(0, rgb(col.map(u => Math.min(255, u * hi + 18)))); g.addColorStop(.45, rgb(col)); g.addColorStop(1, rgb(col.map(u => u * .5)));
  return g;
}
function clipNear(pts) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], ia = a[2] >= NEAR, ib = b[2] >= NEAR;
    if (ia) out.push(a);
    if (ia !== ib) { const k = (NEAR - a[2]) / (b[2] - a[2]); out.push([lerp(a[0], b[0], k), lerp(a[1], b[1], k), NEAR]); }
  }
  return out;
}
function fillW(pts, style) {
  const q = clipNear(pts); if (q.length < 3) return;
  x.beginPath(); q.forEach((p, i) => { const [sx, sy] = P(p[0], p[1], p[2]); i ? x.lineTo(sx, sy) : x.moveTo(sx, sy); }); x.closePath();
  x.fillStyle = style; x.fill();
}
const centroid = v => { const c = [0, 0, 0]; for (const p of v) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; } return c.map(a => a / v.length); };
const dist = c => Math.hypot(c[0], c[1] - CAM_H, c[2]);

function carItems(q, t, items) {
  const ctr = W2(q, 0, .6, 0);
  for (const f of FACES) {
    const v = f.v.map(p => W2(q, p[0], p[1], p[2])), c = centroid(v);
    let n = norm(crs(sub(v[1], v[0]), sub(v[2], v[0])));
    if (!f.fix && dot(n, sub(c, ctr)) < 0) n = n.map(a => -a);
    if (dot(n, sub(CAM, c)) <= 0) continue;
    items.push({ z: dist(c) - (f.fix ? .05 : 0), draw: () => { fillW(v, grad(v, f.m, n, c)); if (f.deco) deco(q, f.deco); } });
  }
  const [dRoll, dSpin] = spinAt(t), steer = cl(q.slip, -.6, .6);
  for (const [lx, lz, R, hw] of [[-.9, -1.48, .37, .16], [.9, -1.48, .37, .16], [-.9, 1.45, .35, .13], [.9, 1.45, .35, .13]]) {
    const c = W2(q, lx, R, lz, false);
    items.push({ z: dist(c) - .12, draw: () => wheel(q, c, Math.sign(lx), lz > 0 ? steer : 0, -(dRoll + (lz < 0 ? dSpin : 0)) / R, R, hw) });
  }
}
function wheel(q, c, side, steer, spin, R, hw) {
  const a = q.yaw + steer, fw = [Math.sin(a), 0, Math.cos(a)], ax = [Math.cos(a) * side, 0, -Math.sin(a) * side];
  const pt = (off, r, th) => [c[0] + ax[0] * off + fw[0] * Math.cos(th) * r, c[1] + Math.sin(th) * r, c[2] + ax[2] * off + fw[2] * Math.cos(th) * r];
  const ring = (off, r, n = 24) => Array.from({ length: n }, (_, i) => pt(off, r, i / n * 2 * PI));
  const o = ring(hw, R), inn = ring(-hw, R);
  for (let i = 0; i < o.length; i++) {
    const j = (i + 1) % o.length, quad = [o[i], o[j], inn[j], inn[i]], qc = centroid(quad);
    if (dot(sub(qc, c), sub(CAM, qc)) > 0) fillW(quad, i % 2 ? '#0e0e10' : '#151517');
  }
  const outer = dot(ax, sub(CAM, o[0])) > 0;
  fillW(outer ? o : inn, '#101012');
  if (!outer) return;
  const ri = R * .74, rc = pt(hw + .005, 0, 0);
  fillW(ring(hw + .005, ri), '#4a4e57'); fillW(ring(hw + .006, ri * .93), '#1b1c21');
  // yellow caliper, fixed to the upright, behind the spokes
  fillW([...Array.from({ length: 7 }, (_, i) => pt(hw + .007, ri * .88, .25 + i * .14)), ...Array.from({ length: 7 }, (_, i) => pt(hw + .007, ri * .55, 1.09 - i * .14))], '#ffc21a');
  const z = Math.max(NEAR, rc[2]); if (z < .3) return;
  x.strokeStyle = '#80858f'; x.lineWidth = Math.max(1, F * .02 / z); x.beginPath();
  for (let k = 0; k < 10; k++) {
    const th = spin + k * 2 * PI / 10, e = pt(hw + .01, ri * .9, th), b = pt(hw + .01, ri * .2, th + .12);
    if (e[2] < NEAR || b[2] < NEAR) continue; const [x1, y1] = P(...b), [x2, y2] = P(...e); x.moveTo(x1, y1); x.lineTo(x2, y2);
  }
  x.stroke();
  fillW(ring(hw + .012, .06, 6), '#b9bcc4');
}
function deco(q, which) {
  const quad = (lz, a, b, y0, y1, c) => fillW([W2(q, a, y0, lz), W2(q, b, y0, lz), W2(q, b, y1, lz), W2(q, a, y1, lz)], c);
  const bar = (lz, a, b, w, c) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w;
    fillW([W2(q, a[0] + nx, a[1] + ny, lz), W2(q, b[0] + nx, b[1] + ny, lz), W2(q, b[0] - nx, b[1] - ny, lz), W2(q, a[0] - nx, a[1] - ny, lz)], c); };
  const Y = (lz, cx, cy, s, w, c) => { bar(lz, [cx, cy], [cx - .16 * s, cy + .08], w, c); bar(lz, [cx, cy], [cx + .18 * s, cy + .08], w, c); bar(lz, [cx, cy], [cx, cy - .1], w, c); };
  const hex = (lz, cx, cy, r) => Array.from({ length: 6 }, (_, i) => W2(q, cx + r * Math.cos(i * PI / 3), cy + r * Math.sin(i * PI / 3), lz));
  if (which === 'rear') {
    const L = -2.46;
    quad(L, -.8, .8, .30, .38, '#09090a');                          // diffuser and its fins
    for (let k = -2; k <= 2; k++) quad(L - .005, k * .26 - .015, k * .26 + .015, .30, .38, '#2a2b30');
    for (const s of [-1, 1]) {
      Y(L, s * .66, .64, s, .018, '#ff2626');                       // Y tail lamps
      fillW(hex(L, s * .13, .62, .075), '#060607'); fillW(hex(L - .005, s * .13, .62, .045), '#3a1608');   // hexagonal exhausts
    }
    quad(L, -.42, .42, .735, .75, '#c81c1c');                       // the thin light line across the tail
    const p0 = W2(q, -.27, .5, L - .005), p1 = W2(q, .27, .5, L - .005), p3 = W2(q, -.27, .4, L - .005);
    if (Math.min(p0[2], p1[2], p3[2]) > .35) {
      const [a1, a2] = P(...p0), [b1, b2] = P(...p1), [c1, c2] = P(...p3);
      x.save(); x.setTransform(x.getTransform().multiply(new DOMMatrix([(b1 - a1) / 108, (b2 - a2) / 108, (c1 - a1) / 48, (c2 - a2) / 48, a1, a2])));
      x.fillStyle = '#d9dade'; x.fillRect(0, 0, 108, 48); x.fillStyle = '#16161a'; x.font = '700 30px "Ubuntu Mono"'; x.textAlign = 'center'; x.fillText('RD·3106', 54, 35); x.restore();
    }
  } else {
    const L = 2.46;
    quad(L, -.8, .8, .20, .25, '#08080a');                          // splitter
    quad(L, -.66, -.18, .27, .37, '#0b0b0d'); quad(L, .18, .66, .27, .37, '#0b0b0d');
    for (const s of [-1, 1]) { Y(L, s * .58, .38, -s, .012, '#f4f9ff'); quad(L, s > 0 ? .44 : -.72, s > 0 ? .72 : -.44, .425, .44, '#9fd8ff'); }
  }
}

// ------------------------------------------------------------------ smoke from the rear tyres
const NP = 190, T0 = 1.9, TS = 1.7;
function smoke(t, items) {
  for (let w = 0; w < 2; w++) for (let i = 0; i < NP; i++) {
    const tb = T0 + i * TS / NP + rnd(i, w + 7) * .008, a = t - tb; if (a <= 0) break;
    const q = pose(tb), k = cl(Math.abs(Math.sin(q.slip)) * 2.6 - .25); if (k <= 0) continue;
    const life = 1.7 + rnd(i, w + 9) * 1.3; if (a > life) continue;
    const side = w ? 1 : -1, wp = W2(q, side * .95, 0, -1.5, false);
    const vx = q.vx * .3 - q.f[0] * 2.6 + q.r[0] * side * 1.6 + (rnd(i, w + 11) - .5) * 3.2;
    const vz = q.vz * .3 - q.f[1] * 2.6 + q.r[1] * side * 1.6 + (rnd(i, w + 12) - .5) * 3.2;
    const d = (1 - Math.exp(-a * 1.8)) / 1.8, px = wp[0] + vx * d, pz = wp[2] + vz * d, py = .2 + a * (.35 + rnd(i, w + 13) * .5);
    const rad = .4 + 2.3 * (1 - Math.exp(-a * 1.5)) + a * .6, al = k * .7 * cl(a * 10) * Math.pow(1 - a / life, 1.2) * (1 - seg(t, 3.5, 4.35));
    if (pz < .45) continue;
    items.push({ z: Math.hypot(px, py - CAM_H, pz), draw: () => {
      const [sx, sy] = P(px, py, pz), r = F * rad / pz; if (r > 2600) return;
      x.save(); x.globalAlpha = al * cl((2600 - r) / 1000); x.translate(sx, sy); x.rotate(rnd(i, w + 14) * 6.28 + a * (rnd(i, w + 15) - .5));
      x.drawImage(PUFF[(i + w) % 4], -r, -r, 2 * r, 2 * r); x.restore();
    } });
  }
}
function skids(t) {
  const t1 = Math.min(t, 3.8); if (t1 <= T0) return;
  for (const [lx, lz, a] of [[-.92, -1.48, .55], [.92, -1.48, .55], [-.92, 1.45, .25], [.92, 1.45, .25]]) {
    x.beginPath(); let prev = null;
    for (let tb = T0; tb <= t1; tb += .012) {
      const q = pose(tb), k = Math.abs(Math.sin(q.slip)), p = W2(q, lx, 0, lz, false);
      if (prev && k > .3) {
        const dx = p[0] - prev[0], dz = p[2] - prev[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l * .12, nz = dx / l * .12;
        const quad = clipNear([[prev[0] + nx, .003, prev[2] + nz], [p[0] + nx, .003, p[2] + nz], [p[0] - nx, .003, p[2] - nz], [prev[0] - nx, .003, prev[2] - nz]]);
        if (quad.length > 2) quad.forEach((v, i) => { const [sx, sy] = P(v[0], v[1], v[2]); i ? x.lineTo(sx, sy) : x.moveTo(sx, sy); });
        x.closePath();
      }
      prev = p;
    }
    x.fillStyle = `rgba(2,2,4,${a})`; x.fill();
  }
}

// ------------------------------------------------------------------ the plate
const build = () => { if (!CITY) { CITY = buildCity(); buildSmoke(); } };
document.fonts.ready.then(() => setTimeout(build, 400));   // off the critical path, before the last slide
PLATES.thanks = (t, s) => {
  build();
  if (s) s._fx = { bloom: .5, grain: .065, ca: 2.4 };
  const q = pose(t);
  // camera: slow push-in, shake while the car is close
  const zoom = 1 + .06 * seg(t, 0, 3.2, E.io), amp = 10 * Math.sin(PI * cl((t - 2.15) / 1.3)) ** 2;
  const sx = amp * (Math.sin(t * 61) * .6 + Math.sin(t * 37 + 1) * .4), sy = amp * (Math.sin(t * 53 + 2) * .6 + Math.sin(t * 29) * .4);
  x.save(); x.translate(CX + sx, HZ + sy); x.scale(zoom, zoom); x.translate(-CX, -HZ);
  x.drawImage(CITY, 0, 0);
  skids(t);
  const fwd = q.f, lamp = (lx, ly, lz) => W2(q, lx, ly, lz), facing = L => dot(norm([fwd[0], 0, fwd[1]]), norm(sub(CAM, L)));
  const HL = [lamp(-.58, .4, 2.47), lamp(.58, .4, 2.47)], TL = [lamp(-.66, .64, -2.47), lamp(.66, .64, -2.47)];
  // ground light: headlight beams, wet reflections of the lamps, the car's shadow
  x.globalCompositeOperation = 'lighter';
  const beam = cl(1 - seg(t, 2.3, 2.9));
  if (beam > 0) {
    // soft pools thrown ahead of the car, not a hard-edged wedge
    for (const [lz, r, a] of [[3.6, 1.6, .3], [6, 2.6, .2], [9.5, 3.6, .12]]) {
      const c = W2(q, 0, 0, lz, false); if (c[2] < 1) continue;
      const [px, py] = P(c[0], 0, c[2]), [, pa] = P(c[0], 0, c[2] - r), [, pb] = P(c[0], 0, Math.max(.5, c[2] + r)), R = F * r / c[2];
      glow(x, px, py, R, [185, 205, 255], a * beam, Math.min(1, Math.abs(pa - pb) / 2 / R));
    }
  }
  for (const L of HL) { const I = cl(facing(L)) ** 2; if (L[2] > .5) { const [m1, m2] = P(L[0], -L[1], L[2]); glow(x, m1, m2, F * .4 / L[2], [190, 215, 255], .55 * I, 5); } }
  for (const L of TL) { const I = cl(-facing(L)); if (L[2] > .5) { const [m1, m2] = P(L[0], -L[1], L[2]); glow(x, m1, m2, F * .35 / L[2], [255, 30, 30], .5 * I, 5); } }
  x.globalCompositeOperation = 'source-over';
  for (const [k, a] of [[1.18, .18], [1.07, .22], [.97, .3]]) fillW([[-1.1, 0, -2.6], [1.1, 0, -2.6], [1.1, 0, 2.6], [-1.1, 0, 2.6]].map(([a1, , c1]) => { const p = W2(q, a1 * k, 0, c1 * k, false); return [p[0], .004, p[2]]; }), `rgba(0,0,0,${a})`);
  // depth-sorted: car faces, wheels, smoke puffs
  const items = [];
  if (q.Z > -2 && t < 4.2) carItems(q, t, items);
  smoke(t, items);
  items.sort((a, b) => b.z - a.z).forEach(it => it.draw());
  // lights: headlight flares with an anamorphic streak, taillight glow
  x.globalCompositeOperation = 'lighter';
  for (const L of HL) {
    const I = cl(facing(L)) ** 2; if (I <= 0 || L[2] < .4) continue;
    const [px, py] = P(L[0], L[1], L[2]);
    glow(x, px, py, F * 1.4 / L[2] + 40, [110, 160, 255], .4 * I);
    glow(x, px, py, F * .2 / L[2] + 8, [255, 255, 255], .95 * I);
    glow(x, px, py, 700 + 9000 / L[2], [70, 140, 255], .55 * I, .012);
  }
  for (const L of TL) {
    const I = cl(-facing(L)) ** 1.5; if (I <= 0 || L[2] < .4) continue;
    const [px, py] = P(L[0], L[1], L[2]);
    glow(x, px, py, F * 1.1 / L[2] + 20, [255, 25, 25], .45 * I);
    glow(x, px, py, 260 + 3000 / L[2], [255, 30, 40], .35 * I, .02);
  }
  x.globalCompositeOperation = 'source-over';
  x.restore();

  // the smoke takes the whole frame, then thins out
  const ov = seg(t, 2.88, 3.12, E.io) * (1 - seg(t, 3.32, 4.2, E.io)), wisp = seg(t, 2.9, 3.15) * (1 - seg(t, 3.6, 4.4, E.io));
  if (ov > 0) {
    x.fillStyle = `rgba(178,172,190,${.6 * ov})`; x.fillRect(0, 0, W, H);
    x.globalAlpha = ov * .95; x.drawImage(VEIL, -200 - t * 90, -120, W + 400, H + 240); x.globalAlpha = 1;
    x.globalCompositeOperation = 'lighter'; glow(x, 300 - t * 60, 560, 1100, [255, 30, 40], .22 * ov, .6); x.globalCompositeOperation = 'source-over';
  }

  // "Thank you" condenses out of the smoke
  const tx0 = seg(t, 3.4, 4.3);
  if (tx0 > 0) {
    x.globalCompositeOperation = 'lighter'; glow(x, CX, 540, 820, [255, 30, 45], .2 * tx0, .38); x.globalCompositeOperation = 'source-over';
    const str = 'Thank you', f = font('h', 210); x.font = f; x.textBaseline = 'alphabetic';
    const offs = []; for (let i = 0; i <= str.length; i++) offs.push(x.measureText(str.slice(0, i)).width);
    const tw = offs[str.length], x0 = CX - tw / 2, by = 590;
    const g = x.createLinearGradient(0, by - 160, 0, by + 40); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#ffd9cc');
    for (let i = 0; i < str.length; i++) {
      if (str[i] === ' ') continue;
      const k = seg(t, 3.42 + i * .05, 3.95 + i * .05, E.o3); if (k <= 0) continue;
      const lx = x0 + offs[i], spread = (1 - k) * (lx + (offs[i + 1] - offs[i]) / 2 - CX) * .22;
      x.save(); x.globalAlpha = k; x.shadowColor = `rgba(255,255,255,${1 - k})`; x.shadowBlur = (1 - k) * 40;
      x.fillStyle = g; x.fillText(str[i], lx + spread, by + (1 - k) * 14); x.restore();
    }
    // the taillight bar becomes the underline
    const bw = 820 * seg(t, 3.9, 4.45, E.io);
    if (bw > 0) {
      x.fillStyle = '#ff2a2a'; x.fillRect(CX - bw / 2, 664, bw, 6);
      x.globalCompositeOperation = 'lighter'; glow(x, CX, 667, bw * .7 + 20, [255, 30, 40], .5, .05); x.globalCompositeOperation = 'source-over';
    }
    const sub2 = 'R E G E N D Y N A    ·    M E 3 1 0 6    ·    I I T   P A T N A', ka = seg(t, 4.1, 4.6);
    if (ka > 0) { x.font = font('m', 28); x.textAlign = 'center'; x.globalAlpha = ka; x.fillStyle = '#dcd8e8'; x.fillText(sub2, CX, 736); x.globalAlpha = 1; x.textAlign = 'left'; }
  }
  if (wisp > 0) { x.globalAlpha = wisp * .38; x.drawImage(VEIL, -900 + t * 120, -260, W * 1.6, H * 1.5); x.globalAlpha = 1; }

  // letterbox and the fade up from black
  const bh = BAR * seg(t, 0, .6, E.o3);
  x.fillStyle = '#000'; x.fillRect(0, 0, W, bh); x.fillRect(0, H - bh, W, bh);
  const fb = 1 - seg(t, 0, .5); if (fb > 0) { x.fillStyle = `rgba(0,0,0,${fb})`; x.fillRect(0, 0, W, H); }
};
})();
