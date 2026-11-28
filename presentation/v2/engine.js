// RegenDyna v2 motion engine: "motion as code".
// Every slide is a plate: a pure function of t (seconds since the slide was entered) that draws one
// 1920x1080 frame into a 2D canvas. A WebGL2 post chain then adds bloom (saturated light only, so text
// stays crisp), chromatic aberration, a tone shoulder, film grain and a vignette.
// Post chain after pdoom-video by mexicat (MIT): prefilter -> mip pyramid -> tent upsample -> composite.
// Keys: r replays the current plate. URL ?t=4 freezes every plate at t = 4 s (stills, screenshots).
(() => {
const W = 1920, H = 1080;
const C = {
  ground: '#03101e', ground2: '#061a30',
  chalk: '#e9f1fb',    // primary ink
  steel: '#86a6cf',    // drawing lines
  mute: '#5d7fa8',     // secondary text
  dim: '#1f3f66',      // construction lines
  volt: '#ffd23f',     // energy recovered (blooms)
  heat: '#ff3d2e',     // friction heat (blooms)
  cold: '#3fd0ff',     // battery, cold, electrical (blooms)
};
const FONT = { h: '900 ', h7: '700 ', hi: 'italic 400 ', b: '400 ', bl: '300 ', bm: '500 ', m: '400 ', mb: '700 ' };
const FAM = { h: 'Merriweather', h7: 'Merriweather', hi: 'Merriweather', b: 'Ubuntu', bl: 'Ubuntu', bm: 'Ubuntu', m: '"Ubuntu Mono"', mb: '"Ubuntu Mono"' };
const font = (k, s) => `${FONT[k]}${s}px ${FAM[k]}`;

// ------------------------------------------------------------------ math
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const E = {
  lin: x => x,
  o2: x => 1 - (1 - x) * (1 - x),
  o3: x => 1 - Math.pow(1 - x, 3),
  o5: x => 1 - Math.pow(1 - x, 5),
  io: x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2,
  back: x => { const c = 1.9, c3 = c + 1; return 1 + c3 * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); },
  el: x => x === 0 || x === 1 ? x : Math.pow(2, -9 * x) * Math.sin((x * 10 - .75) * 2.0944) + 1,
};
const seg = (t, a, b, e = E.o3) => e(cl((t - a) / (b - a)));
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const fmt = (x, d = 0) => x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

// ------------------------------------------------------------------ 2D drawing kit
const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
const x = cv.getContext('2d');

function sty(s = {}) {
  x.strokeStyle = s.c || C.steel; x.fillStyle = s.f || s.c || C.steel;
  x.lineWidth = s.w ?? 2.5; x.globalAlpha = s.a ?? 1;
  x.setLineDash(s.dash || []); x.lineCap = s.cap || 'round'; x.lineJoin = 'round';
}
const lens = new WeakMap();
function cum(pts) {
  let c = lens.get(pts); if (c) return c;
  c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  lens.set(pts, c); return c;
}
function at(pts, u) {             // point and tangent angle at fraction u of the length
  const c = cum(pts), L = c[c.length - 1] * cl(u);
  let i = 1; while (i < c.length - 1 && c[i] < L) i++;
  const k = (L - c[i - 1]) / ((c[i] - c[i - 1]) || 1), a = pts[i - 1], b = pts[i];
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), Math.atan2(b[1] - a[1], b[0] - a[0])];
}
function tip(px, py, s) {         // the plotter pen: a hot point at the end of a stroke being drawn
  x.save(); x.setLineDash([]); x.globalAlpha = 1;
  x.fillStyle = s.tipc || '#fff6d0'; x.beginPath(); x.arc(px, py, (s.w ?? 2.5) * 1.5 + 1.5, 0, 7); x.fill(); x.restore();
}
// Polyline drawn to fraction p of its length.
function poly(pts, p = 1, s = {}) {
  if (p <= 0 || pts.length < 2) return;
  sty(s); const c = cum(pts), L = c[c.length - 1] * cl(p);
  x.beginPath(); x.moveTo(pts[0][0], pts[0][1]);
  let end = pts[0];
  for (let i = 1; i < pts.length; i++) {
    if (c[i] <= L) { x.lineTo(pts[i][0], pts[i][1]); end = pts[i]; continue; }
    const k = (L - c[i - 1]) / ((c[i] - c[i - 1]) || 1);
    end = [lerp(pts[i - 1][0], pts[i][0], k), lerp(pts[i - 1][1], pts[i][1], k)]; x.lineTo(end[0], end[1]); break;
  }
  if (s.close && p >= 1) x.closePath();
  if (s.fill && p >= 1) { x.fillStyle = s.fill; x.globalAlpha = s.fa ?? 1; x.fill(); x.globalAlpha = s.a ?? 1; }
  x.stroke();
  if (p < 1 && s.tip !== false) tip(end[0], end[1], s);
  x.globalAlpha = 1;
}
const line = (x1, y1, x2, y2, p = 1, s) => poly([[x1, y1], [x2, y2]], p, s);
const arcPts = (cx, cy, r, a0 = -Math.PI / 2, a1 = a0 + Math.PI * 2, n = 96) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
const circle = (cx, cy, r, p = 1, s = {}) => poly(arcPts(cx, cy, r, s.a0 ?? -Math.PI / 2, (s.a0 ?? -Math.PI / 2) + Math.PI * 2, Math.max(24, r / 3 | 0)), p, s);
const rectPts = (rx, ry, w, h) => [[rx, ry], [rx + w, ry], [rx + w, ry + h], [rx, ry + h], [rx, ry]];
const rect = (rx, ry, w, h, p = 1, s) => poly(rectPts(rx, ry, w, h), p, s);
function bez(p0, p1, p2, p3, n = 48) {
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t;
    return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]; });
}
function gearPts(cx, cy, n, r, rot = 0) {
  const p = 2 * Math.PI / n, a = Math.max(5, r * p * .3), ro = r + a, rr = r - a * 1.15, out = [];
  for (let i = 0; i < n; i++) {
    const t = i * p + rot;
    for (const [rad, k] of [[rr, -.27], [ro, -.13], [ro, .13], [rr, .27]]) out.push([cx + rad * Math.cos(t + k * p), cy + rad * Math.sin(t + k * p)]);
  }
  out.push(out[0]); return out;
}
function gear(cx, cy, n, r, rot = 0, p = 1, s = {}) {
  poly(gearPts(cx, cy, n, r, rot), p, s);
  if (s.hub) circle(cx, cy, s.hub, p, { ...s, fill: null });
  if (s.holes && p >= 1) for (let i = 0; i < s.holes; i++) { const a = rot + i * 2 * Math.PI / s.holes, rm = (r * .78 + (s.hub || 0)) / 2; circle(cx + rm * Math.cos(a), cy + rm * Math.sin(a), r * .16, 1, { ...s, fill: null }); }
}
function arrow(x1, y1, x2, y2, p = 1, s = {}) {
  line(x1, y1, x2, y2, p, s); if (p < .98) return;
  const a = Math.atan2(y2 - y1, x2 - x1), h = s.head ?? 16 + (s.w ?? 2.5) * 2;
  x.globalAlpha = s.a ?? 1; x.fillStyle = s.c || C.steel; x.beginPath(); x.moveTo(x2, y2);
  x.lineTo(x2 - h * Math.cos(a - .38), y2 - h * Math.sin(a - .38)); x.lineTo(x2 - h * Math.cos(a + .38), y2 - h * Math.sin(a + .38)); x.closePath(); x.fill(); x.globalAlpha = 1;
}
function hatch(pts, p = 1, s = {}) {   // diagonal hatching inside a polygon, swept in by p
  if (p <= 0) return;
  x.save(); x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); x.clip();
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [a, b] of pts) { x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
  sty({ c: s.c || C.dim, w: s.w ?? 2, a: s.a ?? 1 }); const g = s.gap ?? 16, span = (x1 - x0) + (y1 - y0);
  x.beginPath();
  for (let d = 0; d < span * p; d += g) { x.moveTo(x0 + d, y0); x.lineTo(x0 + d - (y1 - y0), y1); }
  x.stroke(); x.restore(); x.globalAlpha = 1;
}
// Particles streaming along a polyline: positions are a function of t only.
function flow(pts, t, s = {}) {
  const n = s.n ?? 14, sp = s.speed ?? .35, r = s.r ?? 4;
  x.fillStyle = s.c || C.volt;
  for (let i = 0; i < n; i++) {
    const u = ((t * sp + i / n) % 1 + 1) % 1, [px, py] = at(pts, u);
    const fade = Math.min(1, u * 8, (1 - u) * 8);
    x.globalAlpha = fade * (s.a ?? 1); x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
  }
  x.globalAlpha = 1;
}
// Dimension line with end ticks and a centred label.
function dim(x1, y1, x2, y2, label, p = 1, s = {}) {
  const a = Math.atan2(y2 - y1, x2 - x1), nx = -Math.sin(a) * 12, ny = Math.cos(a) * 12;
  line(x1 + nx, y1 + ny, x1 - nx, y1 - ny, p, { c: s.c || C.steel, w: 2, tip: false });
  line(x2 + nx, y2 + ny, x2 - nx, y2 - ny, p, { c: s.c || C.steel, w: 2, tip: false });
  arrow((x1 + x2) / 2, (y1 + y2) / 2, x1, y1, p, { c: s.c || C.steel, w: 2, head: 12 });
  arrow((x1 + x2) / 2, (y1 + y2) / 2, x2, y2, p, { c: s.c || C.steel, w: 2, head: 12 });
  if (label) text(label, (x1 + x2) / 2 + (s.dx || 0), (y1 + y2) / 2 + (s.dy ?? -18), { f: 'm', size: s.size || 26, c: s.tc || C.chalk, align: 'center', p: seg(p, .5, 1) });
}

// ------------------------------------------------------------------ type
const wcache = new Map();
function offsets(str, f) {
  const k = f + '|' + str; let o = wcache.get(k); if (o) return o;
  x.font = f; o = []; for (let i = 0; i <= str.length; i++) o.push(x.measureText(str.slice(0, i)).width);
  wcache.set(k, o); return o;
}
const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&+=<>/';
// mode: 'rise' (letters lift in), 'type' (typed with a caret), 'scramble' (decodes), 'fade'
function text(str, tx, ty, o = {}) {
  str = String(str); const f = font(o.f || 'b', o.size || 32), p = o.p ?? 1; if (p <= 0) return 0;
  x.font = f; x.textBaseline = o.base || 'alphabetic'; x.fillStyle = o.c || C.chalk; x.setLineDash([]);
  const off = offsets(str, f), w = off[off.length - 1], n = str.length;
  const x0 = o.align === 'center' ? tx - w / 2 : o.align === 'right' ? tx - w : tx;
  const A = o.a ?? 1, mode = o.mode || 'rise';
  if (mode === 'fade' || p >= 1 && mode !== 'scramble') { x.globalAlpha = A * (mode === 'fade' ? p : 1); x.fillText(str, x0, ty); x.globalAlpha = 1; return w; }
  if (mode === 'type') {
    const k = Math.floor(p * n); x.globalAlpha = A; x.fillText(str.slice(0, k), x0, ty);
    if (p < 1) { x.fillRect(x0 + off[k] + 3, ty - (o.size || 32) * .78, (o.size || 32) * .5, (o.size || 32) * .9); }
    x.globalAlpha = 1; return w;
  }
  for (let i = 0; i < n; i++) {
    const ch = str[i]; if (ch === ' ') continue;
    if (mode === 'scramble') {
      const q = cl(p * 1.6 - i / n * .6), shown = q >= 1 ? ch : GLYPHS[Math.floor(hash(i * 13 + Math.floor((o.t || 0) * 24)) * GLYPHS.length)];
      if (q <= 0) continue; x.globalAlpha = A * (q >= 1 ? 1 : .55); x.fillStyle = q >= 1 ? (o.c || C.chalk) : (o.sc || C.cold); x.fillText(shown, x0 + off[i], ty); continue;
    }
    const q = E.o3(cl(p * (1 + (o.st ?? 1.2)) - i / n * (o.st ?? 1.2)));
    if (q <= 0) continue;
    x.globalAlpha = A * q; x.fillText(ch, x0 + off[i], ty + (1 - q) * (o.size || 32) * (o.lift ?? .55));
  }
  x.globalAlpha = 1; return w;
}
// Outline-drawn display type: the contours ink in, then the fill floods.
function inked(str, tx, ty, o = {}) {
  const f = font(o.f || 'h', o.size || 200), p = o.p ?? 1; if (p <= 0) return;
  x.font = f; x.textBaseline = 'alphabetic'; x.textAlign = o.align || 'left';
  x.lineWidth = o.w ?? 2.5; x.strokeStyle = o.c || C.chalk; x.lineJoin = 'round';
  const d = o.len ?? 2600; x.setLineDash([d * cl(p / .7), d]); x.globalAlpha = o.a ?? 1;
  x.strokeText(str, tx, ty); x.setLineDash([]);
  const fp = seg(p, .55, 1, E.io);
  if (fp > 0) { x.globalAlpha = (o.a ?? 1) * fp * (o.fillA ?? 1); x.fillStyle = o.fill || o.c || C.chalk; x.fillText(str, tx, ty); }
  x.globalAlpha = 1; x.textAlign = 'left';
}
// Wrapped paragraph revealed word by word (karaoke-style).
const pcache = new Map();
function para(str, tx, ty, maxW, o = {}) {
  const f = font(o.f || 'bl', o.size || 34), lh = (o.size || 34) * (o.lh || 1.4), k = f + maxW + str;
  let L = pcache.get(k);
  if (!L) {
    x.font = f; L = []; let lx = 0, ly = 0; const sp = x.measureText(' ').width;
    for (const wd of str.split(' ')) { const ww = x.measureText(wd).width; if (lx + ww > maxW && lx > 0) { lx = 0; ly += lh; } L.push([wd, lx, ly]); lx += ww + sp; }
    pcache.set(k, L);
  }
  x.font = f; x.textBaseline = 'alphabetic'; x.setLineDash([]);
  const p = o.p ?? 1, n = L.length, hl = o.hl || {};
  L.forEach(([wd, lx, ly], i) => {
    const q = E.o3(cl(p * (n + 4) / 4 - i / 4)); if (q <= 0) return;
    x.globalAlpha = q * (o.a ?? 1); x.fillStyle = hl[wd.replace(/[.,;:]/g, '')] || o.c || C.chalk;
    x.fillText(wd, tx + lx, ty + ly + (1 - q) * 14);
  });
  x.globalAlpha = 1; return L.length ? L[L.length - 1][2] + lh : 0;
}
// Slide headline: words rise in, a short volt rule draws under it.
function head(t, title, sub, o = {}) {
  const tx = o.x ?? 120, ty = o.y ?? 178;
  const words = title.split(' '), fs = o.size || 66, maxW = o.maxW || 1680; x.font = font('h7', fs);
  let cx = tx, cy = ty; const sp = x.measureText(' ').width;
  words.forEach((wd, i) => { const ww = x.measureText(wd).width; if (cx + ww > tx + maxW && cx > tx) { cx = tx; cy += fs * 1.18; }
    const q = seg(t, .1 + i * .07, .7 + i * .07, E.o5); if (q > 0) { x.globalAlpha = q; x.fillStyle = C.chalk; x.fillText(wd, cx, cy + (1 - q) * 40); } cx += ww + sp; });
  x.globalAlpha = 1;
  line(tx, cy + 30, tx + 90, cy + 30, seg(t, .5, 1.1), { c: C.volt, w: 4 });
  if (sub) para(sub, tx, cy + 86, o.subW || 1680, { size: 32, c: C.mute, p: seg(t, .7, 2.2, E.lin) });
  return cy;
}
const num = (v, d, t0, t1, t) => fmt(v * seg(t, t0, t1, E.o3), d);

// ------------------------------------------------------------------ sheet: background, frame, title block
const bg = document.createElement('canvas'); bg.width = W; bg.height = H;
(() => {
  const b = bg.getContext('2d');
  const g = b.createRadialGradient(W * .5, H * .42, 100, W * .5, H * .5, W * .75);
  g.addColorStop(0, '#05182d'); g.addColorStop(.6, '#020b16'); g.addColorStop(1, '#00040a');
  b.fillStyle = g; b.fillRect(0, 0, W, H);
  b.strokeStyle = 'rgba(120,170,235,.045)'; b.lineWidth = 1;
  for (let i = 0; i <= W; i += 24) { b.beginPath(); b.moveTo(i + .5, 0); b.lineTo(i + .5, H); b.stroke(); }
  for (let i = 0; i <= H; i += 24) { b.beginPath(); b.moveTo(0, i + .5); b.lineTo(W, i + .5); b.stroke(); }
  b.strokeStyle = 'rgba(120,170,235,.085)'; b.lineWidth = 1.5;
  for (let i = 0; i <= W; i += 120) { b.beginPath(); b.moveTo(i, 0); b.lineTo(i, H); b.stroke(); }
  for (let i = 0; i <= H; i += 120) { b.beginPath(); b.moveTo(0, i); b.lineTo(W, i); b.stroke(); }
  // cyanotype mottling
  for (let i = 0; i < 900; i++) { b.fillStyle = `rgba(70,130,210,${hash(i) * .018})`; b.beginPath(); b.arc(hash(i + 1) * W, hash(i + 2) * H, 20 + hash(i + 3) * 160, 0, 7); b.fill(); }
})();
function frame(t, info) {
  sty({ c: C.dim, w: 2 }); x.strokeRect(36, 36, W - 72, H - 72);
  sty({ c: C.steel, w: 2 });
  for (const [cx, cy] of [[36, 36], [W - 36, 36], [36, H - 36], [W - 36, H - 36]]) { x.beginPath(); x.moveTo(cx - 18, cy); x.lineTo(cx + 18, cy); x.moveTo(cx, cy - 18); x.lineTo(cx, cy + 18); x.stroke(); }
  if (!info) return;
  // title block, bottom right
  const cells = [info.act, info.dwg, info.sheet], f = font('m', 19); x.font = f;
  const ws = cells.map(c => x.measureText(c).width + 36), tw = ws.reduce((a, b) => a + b, 0);
  let bx = W - 36 - tw; const by = H - 36 - 44;
  x.fillStyle = C.ground; x.globalAlpha = .9; x.fillRect(bx, by, tw, 44); x.globalAlpha = 1;
  sty({ c: C.dim, w: 2 }); x.strokeRect(bx, by, tw, 44);
  cells.forEach((c, i) => { if (i) { x.beginPath(); x.moveTo(bx, by); x.lineTo(bx, by + 44); x.stroke(); } x.fillStyle = i ? C.mute : C.volt; x.font = f; x.fillText(c, bx + 18, by + 29); bx += ws[i]; });
  if (info.src) { x.font = font('m', 19); x.fillStyle = C.mute; x.globalAlpha = .9; x.fillText('src  ' + info.src, 120, H - 64); x.globalAlpha = 1; }
}

// ------------------------------------------------------------------ WebGL2 post chain
const gl$ = document.createElement('canvas'); gl$.id = 'stage'; document.body.prepend(gl$);
const gl = gl$.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
const FLOAT = !!gl.getExtension('EXT_color_buffer_float');
const VS = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
function prog(fs) {
  const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(sh); return sh; };
  const pr = gl.createProgram(); gl.attachShader(pr, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float; in vec2 uv; out vec4 o; ${fs}`)); gl.linkProgram(pr);
  const U = {}; const n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(pr, i); U[a.name] = gl.getUniformLocation(pr, a.name); }
  return { pr, U };
}
const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
function tex(w, h, hdr) {
  const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
  if (hdr && FLOAT) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return tx;
}
function rt(w, h) { const t = tex(w, h, true), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, fb, w, h }; }
const src = tex(W, H, false);
const MIPS = 4, mips = [], ups = [];
for (let i = 0, w = W >> 1, h = H >> 1; i < MIPS; i++, w >>= 1, h >>= 1) { mips.push(rt(w, h)); ups.push(rt(w, h)); }
const P_PRE = prog(`uniform sampler2D s; uniform vec2 tx;
void main(){ vec3 c = .25 * (texture(s, uv + tx * vec2(-1,-1)).rgb + texture(s, uv + tx * vec2(1,-1)).rgb + texture(s, uv + tx * vec2(-1,1)).rgb + texture(s, uv + tx * vec2(1,1)).rgb);
  c = pow(c, vec3(2.2)); float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), sat = (mx - mn) / max(mx, 1e-4);
  float w = smoothstep(.6, 1., mx) * smoothstep(.5, .9, sat); o = vec4(c * w, 1.); }`);
const P_DOWN = prog(`uniform sampler2D s; uniform vec2 tx;
void main(){ vec3 a = texture(s, uv + tx * vec2(-1,-1)).rgb + texture(s, uv + tx * vec2(1,-1)).rgb + texture(s, uv + tx * vec2(-1,1)).rgb + texture(s, uv + tx * vec2(1,1)).rgb;
  vec3 b = texture(s, uv + tx * vec2(-2,0)).rgb + texture(s, uv + tx * vec2(2,0)).rgb + texture(s, uv + tx * vec2(0,-2)).rgb + texture(s, uv + tx * vec2(0,2)).rgb;
  o = vec4(a * .15 + b * .075 + texture(s, uv).rgb * .1, 1.); }`);
const P_UP = prog(`uniform sampler2D s, pv; uniform vec2 tx;
void main(){ vec2 d = tx * 1.4; vec3 c = texture(s, uv - d).rgb + 2. * texture(s, uv + vec2(0., -d.y)).rgb + texture(s, uv + vec2(d.x, -d.y)).rgb
  + 2. * texture(s, uv + vec2(-d.x, 0.)).rgb + 4. * texture(s, uv).rgb + 2. * texture(s, uv + vec2(d.x, 0.)).rgb
  + texture(s, uv + vec2(-d.x, d.y)).rgb + 2. * texture(s, uv + vec2(0., d.y)).rgb + texture(s, uv + d).rgb;
  o = vec4(texture(pv, uv).rgb + c / 16., 1.); }`);
const P_FIN = prog(`uniform sampler2D s, bl; uniform float tm, bloom, grain, ca, flash, vig; uniform vec2 res;
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){ vec2 dc = uv - .5; float r2 = dot(dc * vec2(1.778, 1.), dc * vec2(1.778, 1.)); vec2 off = dc * r2 * ca / 1920. * 4.;
  vec3 c = vec3(texture(s, uv + off).r, texture(s, uv).g, texture(s, uv - off).b); c = pow(c, vec3(2.2));
  c += texture(bl, uv).rgb * bloom; c += vec3(.9, .95, 1.) * flash;
  c = c / (1. + max(vec3(0.), c - .85) * .9);
  float v = smoothstep(1.05, .2, length(dc * vec2(1., .85))); c *= mix(1., v, vig);
  vec3 g = pow(clamp(c, 0., 1.), vec3(1. / 2.2)); float l = dot(g, vec3(.3, .59, .11));
  float n = (h12(gl_FragCoord.xy + fract(tm * 13.37) * 1000.) - .5) * .6 + (h12(floor(gl_FragCoord.xy / 2.) + fract(tm * 7.13) * 1000.) - .5) * .4;
  g += n * grain * (.55 + 1.2 * l * (1. - l)); o = vec4(g, 1.); }`);
function pass(P, out, bind) {
  gl.useProgram(P.pr); const loc = gl.getAttribLocation(P.pr, 'p'); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  if (out) { gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb); gl.viewport(0, 0, out.w, out.h); }
  let unit = 0;
  for (const [k, v] of Object.entries(bind)) {
    if (!P.U[k]) continue;
    if (v && v.tex) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.tex); gl.uniform1i(P.U[k], unit++); }
    else if (Array.isArray(v)) gl.uniform2f(P.U[k], v[0], v[1]); else gl.uniform1f(P.U[k], v);
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function post(tm, fx) {
  gl.bindTexture(gl.TEXTURE_2D, src); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
  pass(P_PRE, mips[0], { s: { tex: src }, tx: [1 / W, 1 / H] });
  for (let i = 1; i < MIPS; i++) pass(P_DOWN, mips[i], { s: { tex: mips[i - 1].t }, tx: [1 / mips[i - 1].w, 1 / mips[i - 1].h] });
  let prev = mips[MIPS - 1].t;
  for (let i = MIPS - 2; i >= 0; i--) { pass(P_UP, ups[i], { s: { tex: prev }, pv: { tex: mips[i].t }, tx: [1 / mips[i + 1].w, 1 / mips[i + 1].h] }); prev = ups[i].t; }
  // letterbox to the viewport, like reveal.js does with the slides
  const dw = gl$.width, dh = gl$.height, sc = Math.min(dw / W, dh / H), vw = Math.round(W * sc), vh = Math.round(H * sc);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, dw, dh); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.viewport((dw - vw) >> 1, (dh - vh) >> 1, vw, vh);
  pass(P_FIN, null, { s: { tex: src }, bl: { tex: ups[0].t }, tm, bloom: fx.bloom ?? .28, grain: fx.grain ?? .045, ca: fx.ca ?? 1.4, flash: fx.flash || 0, vig: .45, res: [W, H] });
}
function resize() { const d = Math.min(2, devicePixelRatio || 1); gl$.width = innerWidth * d; gl$.height = innerHeight * d; gl$.style.width = innerWidth + 'px'; gl$.style.height = innerHeight + 'px'; }
addEventListener('resize', resize); resize();

// ------------------------------------------------------------------ playback
const PLATES = {};
const FROZEN = new URLSearchParams(location.search).get('t');
let cur = null, prevS = null, enter = 0, prevEnter = 0, trans = -99, dir = 1;
const now = () => performance.now() / 1000;
function info(s) { return s && s._info; }
function drawPlate(s, t) {
  const fn = PLATES[s.dataset.plate]; x.save();
  try { fn ? fn(t, s) : text('plate "' + s.dataset.plate + '" missing', 120, 200, { c: C.heat }); }
  catch (e) { console.error(e); x.restore(); x.save(); text(String(e), 120, 200, { c: C.heat, size: 24, f: 'm' }); }
  x.restore(); x.globalAlpha = 1; x.setLineDash([]);
}
function tick() {
  const T = now();
  x.drawImage(bg, 0, 0);
  let flash = 0;
  if (cur) {
    const tc = FROZEN != null ? +FROZEN : T - enter;
    const k = FROZEN != null ? 1 : cl((T - trans) / .95);
    if (k < 1 && prevS) {
      // camera-iris shutter: the old sheet sinks back, six blades spin open on the new one
      const e = E.io(k), cx = W / 2, cy = H / 2, R = Math.hypot(W, H) * .62 * e, rot = (1 - e) * 2.4 * dir, z = 1 - .08 * e;
      x.save(); x.translate(cx, cy); x.scale(z, z); x.translate(-cx, -cy); drawPlate(prevS, T - prevEnter); x.restore();
      x.fillStyle = `rgba(0,4,10,${.55 * e})`; x.fillRect(0, 0, W, H);
      const v = [...Array(6)].map((_, i) => [cx + R * Math.cos(rot + i * Math.PI / 3), cy + R * Math.sin(rot + i * Math.PI / 3)]);
      x.save(); x.beginPath(); v.forEach(([px, py], i) => i ? x.lineTo(px, py) : x.moveTo(px, py)); x.closePath(); x.clip();
      const zi = 1.06 - .06 * e; x.translate(cx, cy); x.scale(zi, zi); x.translate(-cx, -cy); x.drawImage(bg, 0, 0); drawPlate(cur, tc); x.restore();
      // blade edges run past each vertex, like a lens aperture
      sty({ c: C.steel, w: 2, a: .8 * Math.sin(k * Math.PI) });
      v.forEach(([px, py], i) => { const [qx, qy] = v[(i + 1) % 6], dx = qx - px, dy = qy - py, d = Math.hypot(dx, dy) || 1;
        x.beginPath(); x.moveTo(px, py); x.lineTo(qx + dx / d * W, qy + dy / d * W); x.stroke(); });
      x.globalAlpha = 1;
    } else drawPlate(cur, tc);
    frame(tc, info(cur));
  }
  post(T, { flash, ...(cur && cur._fx) });
  requestAnimationFrame(tick);
}
// Draw one plate at time t into the shared 2D canvas and return it (used by v3, which maps plates onto 3D panels).
function drawTo(name, t, data = {}, info = null) {
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.drawImage(bg, 0, 0);
  drawPlate({ dataset: { plate: name, ...data } }, t); frame(t, info); x.restore(); return cv;
}
function start() {
  const slides = Reveal.getSlides(); let act = 'RegenDyna';
  slides.forEach((s, i) => {
    if (s.dataset.act) act = s.dataset.act;
    s._info = s.dataset.noframe != null ? null : { act, dwg: 'RD-' + String(i + 1).padStart(2, '0'), sheet: `SHEET ${i + 1} / ${slides.length}`, src: s.dataset.src };
  });
  cur = Reveal.getCurrentSlide(); enter = now();
  Reveal.on('slidechanged', e => { prevS = cur; prevEnter = enter; cur = e.currentSlide; enter = now(); trans = enter; dir = (e.indexh >= (e.previousSlide ? slides.indexOf(e.previousSlide) : 0)) ? 1 : -1; });
  addEventListener('keydown', e => { if (e.key === 'r') { enter = now(); trans = -99; } });
  requestAnimationFrame(tick);
}

window.MO = { W, H, C, x, E, cl, lerp, seg, hash, fmt, font, sty, poly, line, arcPts, circle, rect, rectPts, bez, gear, gearPts, arrow, hatch, flow, at, dim, text, inked, para, head, num, PLATES, start, tip, drawTo };
})();
