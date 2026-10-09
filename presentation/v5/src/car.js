// The machine. Loads the car mesh, slices its shell into armour plates (one per spatial cell, all
// materials of that cell together), adds an illustrative EV drivetrain inside, and moves the plates
// between formations with a three-phase mechanical choreography: unlock, travel, lock.
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import modelBytes from '../assets/car.glb';   // ferrari.glb, Draco-decoded and quantized at build time (no worker)

const UP = new T.Vector3(0, 1, 0), FRONT = new T.Vector3(0, 0, 1);
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sm = x => x * x * (3 - 2 * x);
const eio = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const eback = x => { const c = 1.6, c3 = c + 1; return 1 + c3 * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export const MAT = {};
function materials(env) {
  MAT.paint = new T.MeshPhysicalMaterial({ color: 0x39414b, metalness: .85, roughness: .28, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: 1.1 });
  MAT.paintBack = new T.MeshStandardMaterial({ color: 0x14171b, metalness: .9, roughness: .55, side: T.BackSide });
  MAT.glass = new T.MeshPhysicalMaterial({ color: 0x0a0f14, metalness: .2, roughness: .03, transparent: true, opacity: .55, clearcoat: 1 });
  MAT.chrome = new T.MeshStandardMaterial({ color: 0xd8dde3, metalness: 1, roughness: .12 });
  MAT.carbon = new T.MeshPhysicalMaterial({ color: 0x0d0f12, metalness: .4, roughness: .35, clearcoat: .8, clearcoatRoughness: .2 });
  MAT.rubber = new T.MeshStandardMaterial({ color: 0x0b0b0c, roughness: .92 });
  MAT.rim = new T.MeshStandardMaterial({ color: 0x1a1d22, metalness: .95, roughness: .25 });
  MAT.disc = new T.MeshStandardMaterial({ color: 0x5b5f66, metalness: .9, roughness: .35, emissive: 0xff2a10, emissiveIntensity: 0 });
  MAT.tail = new T.MeshStandardMaterial({ color: 0x300404, emissive: 0xff1a22, emissiveIntensity: 1.2, roughness: .3 });
  MAT.alu = new T.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 1, roughness: .32 });
  MAT.copper = new T.MeshStandardMaterial({ color: 0xb8733a, metalness: 1, roughness: .3 });
  MAT.hv = new T.MeshStandardMaterial({ color: 0xff6a00, roughness: .45 });
  MAT.cell = new T.MeshStandardMaterial({ color: 0x0c1720, metalness: .6, roughness: .35, emissive: 0x3fd0ff, emissiveIntensity: .2 });
  MAT.volt = new T.MeshBasicMaterial({ color: 0xffd23f });
  MAT.piston = new T.MeshStandardMaterial({ color: 0xc9d0d8, metalness: 1, roughness: .18 });
  MAT.pistonDark = new T.MeshStandardMaterial({ color: 0x23272d, metalness: .9, roughness: .4 });
}

async function loadCar() {
  const gltf = await new GLTFLoader().parseAsync(modelBytes.buffer, '');
  return gltf.scene;
}

// Assign a material by the model's mesh names.
function dress(o) {
  const n = o.name;
  if (n === 'body') return MAT.paint;
  if (n === 'glass' || n === 'lights' || n === 'leds') return MAT.glass;
  if (n === 'chrome' || n === 'metal') return MAT.chrome;
  if (/carbon/.test(n) || n === 'trim' || n === 'plastic_gray' || n === 'grills') return MAT.carbon;
  if (n === 'lights_red') return MAT.tail;
  if (n === 'tire') return MAT.rubber;
  if (/^rim_/.test(n) || n === 'wheel' || n === 'nuts' || n === 'centre') return MAT.rim;
  if (n === 'brake' || n === 'brakes') return MAT.disc;
  return null;
}

// Slice every shell mesh into armour plates: each triangle is clipped against an axis-aligned grid
// (Sutherland-Hodgman), so plates have clean straight seams instead of torn triangle edges.
function clipPoly(P, axis, v, keepAbove) {   // P: [{p:Vector3, n:Vector3}]
  const out = [], inside = q => keepAbove ? q.p.getComponent(axis) >= v : q.p.getComponent(axis) <= v;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], ia = inside(a), ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) { const ta = a.p.getComponent(axis), tb = b.p.getComponent(axis), k = (v - ta) / (tb - ta);
      out.push({ p: a.p.clone().lerp(b.p, k), n: a.n.clone().lerp(b.n, k).normalize() }); }
  }
  return out;
}
function slice(car) {
  car.updateMatrixWorld(true);
  const tail = car.getObjectByName('lights_red'), tc = tail ? new T.Box3().setFromObject(tail).getCenter(new T.Vector3()) : new T.Vector3(0, 0, -1);
  const box = new T.Box3().setFromObject(car), size = box.getSize(new T.Vector3()), ctr = box.getCenter(new T.Vector3());
  const lenAxis = size.x > size.z ? 0 : 2;
  const target = [lenAxis === 0 ? 1.15 : .95, .62, lenAxis === 2 ? 1.15 : .95];
  const nC = [0, 1, 2].map(a => Math.max(1, Math.round(size.getComponent(a) / target[a]))), cell = new T.Vector3(size.x / nC[0], size.y / nC[1], size.z / nC[2]);
  const SHELL = new Set(['body', 'trim', 'plastic_gray', 'metal', 'chrome', 'glass', 'lights_red', 'lights', 'leds', 'grills', 'carbon_fibre_trim', 'carbon fibre', 'wipers', 'yellow_trim', 'brakes']);
  const cells = new Map(), plates = [], keep = [];
  const v = new T.Vector3(), nm = new T.Matrix3();
  const idx = (x, a) => Math.min(nC[a] - 1, Math.max(0, Math.floor((x - box.min.getComponent(a)) / cell.getComponent(a))));
  const push = (key, mat, poly) => {
    let c = cells.get(key); if (!c) { c = new Map(); cells.set(key, c); }
    let arr = c.get(mat); if (!arr) { arr = { p: [], n: [] }; c.set(mat, arr); }
    for (let k = 1; k < poly.length - 1; k++) for (const q of [poly[0], poly[k], poly[k + 1]]) { arr.p.push(q.p.x, q.p.y, q.p.z); arr.n.push(q.n.x, q.n.y, q.n.z); }
  };
  car.traverse(o => {
    if (!o.isMesh) return;
    let p = o.parent, inWheel = false; while (p) { if (/^wheel_|steering/.test(p.name)) inWheel = true; p = p.parent; }
    if (inWheel || !SHELL.has(o.name)) { if (!inWheel) keep.push(o); return; }
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, pos = g.attributes.position, nor = g.attributes.normal;
    nm.getNormalMatrix(o.matrixWorld);
    const mat = dress(o) || o.material;
    for (let t = 0; t < pos.count; t += 3) {
      const tri = [0, 1, 2].map(k => ({ p: v.fromBufferAttribute(pos, t + k).applyMatrix4(o.matrixWorld).clone(), n: new T.Vector3().fromBufferAttribute(nor, t + k).applyMatrix3(nm).normalize() }));
      const lo = [0, 1, 2].map(a => idx(Math.min(...tri.map(q => q.p.getComponent(a))), a)), hi = [0, 1, 2].map(a => idx(Math.max(...tri.map(q => q.p.getComponent(a))), a));
      if (lo[0] === hi[0] && lo[1] === hi[1] && lo[2] === hi[2]) { push(lo.join(','), mat, tri); continue; }
      for (let ix = lo[0]; ix <= hi[0]; ix++) for (let iy = lo[1]; iy <= hi[1]; iy++) for (let iz = lo[2]; iz <= hi[2]; iz++) {
        let P = tri; const I = [ix, iy, iz];
        for (let a = 0; a < 3 && P.length >= 3; a++) {
          const a0 = box.min.getComponent(a) + I[a] * cell.getComponent(a), a1 = a0 + cell.getComponent(a);
          if (I[a] > 0) P = clipPoly(P, a, a0, true);
          if (I[a] < nC[a] - 1 && P.length >= 3) P = clipPoly(P, a, a1, false);
        }
        if (P.length >= 3) push(I.join(','), mat, P);
      }
    }
  });
  for (const [key, c] of cells) {
    let sx = 0, sy = 0, sz = 0, cnt = 0; const an = new T.Vector3();
    for (const [, a] of c) { for (let i = 0; i < a.p.length; i += 3) { sx += a.p[i]; sy += a.p[i + 1]; sz += a.p[i + 2]; cnt++; } for (let i = 0; i < a.n.length; i += 3) an.x += a.n[i], an.y += a.n[i + 1], an.z += a.n[i + 2]; }
    if (cnt < 30) continue;
    const pivot = new T.Vector3(sx / cnt, sy / cnt, sz / cnt), root = new T.Group();
    for (const [mat, a] of c) {
      const g = new T.BufferGeometry(); const P = new Float32Array(a.p); for (let i = 0; i < P.length; i += 3) { P[i] -= pivot.x; P[i + 1] -= pivot.y; P[i + 2] -= pivot.z; }
      g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(a.n, 3));
      const m = new T.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; root.add(m);
      if (mat === MAT.paint) { const b = new T.Mesh(g, MAT.paintBack); root.add(b); }
    }
    plates.push({ obj: root, home: pivot.clone(), dir: pivot.clone().sub(ctr).setY(0).normalize(), nrm: an.normalize(), key });
  }
  // wheels and the cockpit move as whole plates
  for (const w of ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr', 'steering_wheel']) {
    const o = car.getObjectByName(w); if (!o) continue;
    o.traverse(m => { if (m.isMesh) { const d = dress(m); if (d) m.material = d; m.castShadow = true; } });
    const wp = o.getWorldPosition(new T.Vector3()), root = new T.Group(); root.position.copy(wp); root.updateMatrixWorld(); root.attach(o);
    plates.push({ obj: root, home: wp.clone(), dir: wp.clone().sub(ctr).setY(0).normalize(), nrm: wp.clone().sub(ctr).setY(0).normalize(), key: w, wheel: /^wheel/.test(w) });
  }
  const cockpit = new T.Group(); keep.forEach(o => { o.castShadow = true; if (o.material && o.material.color && o.material.color.getHSL({}).l > .35) { o.material = o.material.clone(); o.material.color.set(0x2a2e34); } cockpit.attach(o); });
  plates.push({ obj: cockpit, home: new T.Vector3(), dir: new T.Vector3(0, 0, 1), nrm: UP.clone(), key: 'cockpit' });
  const fwd = ctr.clone().sub(tc).setY(0).normalize();
  return { plates, box, ctr, size, fwd };
}

// Illustrative EV drivetrain: skateboard pack, rear e-axle (motor, reduction, inverter), HV cables.
function drivetrain(box, size) {
  const g = new T.Group(), L = size.z, Wd = size.x, y0 = box.min.y + .2;
  const tray = new T.Mesh(new T.BoxGeometry(Wd * .78, .1, L * .48), MAT.alu); tray.position.set(0, y0, -.05); g.add(tray);
  const cells = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) {
    const m = new T.Mesh(new T.BoxGeometry(Wd * .17, .1, L * .07), MAT.cell.clone()); m.position.set(-Wd * .29 + i * Wd * .195, y0 + .1, -L * .2 + j * L * .08); g.add(m); cells.push(m);
  }
  const axle = new T.Group(); axle.position.set(0, box.min.y + .36, box.max.z - L * .27 > 0 ? -L * .3 : L * .3); g.add(axle);
  const housing = new T.Mesh(new T.CylinderGeometry(.19, .19, .42, 40), MAT.alu); housing.rotation.z = Math.PI / 2; axle.add(housing);
  for (let i = 0; i < 9; i++) { const r = new T.Mesh(new T.TorusGeometry(.195, .012, 8, 40), MAT.alu); r.rotation.y = Math.PI / 2; r.position.x = -.18 + i * .045; axle.add(r); }
  const stator = new T.Group(); axle.add(stator);
  for (let i = 0; i < 24; i++) { const c = new T.Mesh(new T.BoxGeometry(.4, .03, .05), MAT.copper); const a = i / 24 * Math.PI * 2; c.position.set(0, .13 * Math.cos(a), .13 * Math.sin(a)); c.rotation.x = a; stator.add(c); }
  stator.visible = false;
  const gearbox = new T.Mesh(new T.BoxGeometry(.18, .36, .3), MAT.alu); gearbox.position.set(.32, .02, 0); axle.add(gearbox);
  const inv = new T.Mesh(new T.BoxGeometry(.5, .12, .3), MAT.pistonDark); inv.position.set(-.1, .26, .05); axle.add(inv);
  for (let i = 0; i < 8; i++) { const f = new T.Mesh(new T.BoxGeometry(.48, .05, .01), MAT.alu); f.position.set(-.1, .34, -.08 + i * .035); axle.add(f); }
  const shaft = new T.Mesh(new T.CylinderGeometry(.035, .035, Wd * .9, 16), MAT.chrome); shaft.rotation.z = Math.PI / 2; axle.add(shaft);
  const cable = (pts) => new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 40, .022, 8), MAT.hv);
  g.add(cable([new T.Vector3(-.2, y0 + .1, -L * .2 + L * .44), new T.Vector3(-.25, y0 + .15, axle.position.z - .5), new T.Vector3(-.15, axle.position.y + .25, axle.position.z)]));
  g.add(cable([new T.Vector3(.2, y0 + .1, -L * .2 + L * .44), new T.Vector3(.25, y0 + .15, axle.position.z - .5), new T.Vector3(.05, axle.position.y + .25, axle.position.z)]));
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { group: g, cells, axle, housing };
}

export async function makeMachine(scene, env) {
  materials(env);
  const car = await loadCar();
  const root = new T.Group(); scene.add(root);
  const { plates, box, ctr, size, fwd } = slice(car);
  plates.forEach((p, i) => { p.i = i; p.obj.position.copy(p.home); root.add(p.obj); p.cur = { p: p.home.clone(), q: new T.Quaternion() }; p.from = { p: p.home.clone(), q: new T.Quaternion() }; p.h = hash(i + 1); });
  const dt = drivetrain(box, size); root.add(dt.group);
  const N = plates.length, armour = plates.filter(p => !p.wheel && p.key !== 'cockpit' && p.key !== 'steering_wheel'); armour.forEach((p, k) => { p.ai = k; });
  const NA = armour.length;

  // hydraulic pistons shown while plates travel: outer sleeve + inner rod (instanced)
  const sleeve = new T.InstancedMesh(new T.CylinderGeometry(.035, .035, 1, 10).translate(0, .5, 0), MAT.pistonDark, N);
  const rod = new T.InstancedMesh(new T.CylinderGeometry(.018, .018, 1, 10).translate(0, .5, 0), MAT.piston, N);
  sleeve.frustumCulled = rod.frustumCulled = false; root.add(sleeve, rod);
  // sparks at lock
  const SP = 400, spPos = new Float32Array(SP * 3), spVel = new Float32Array(SP * 3), spLife = new Float32Array(SP);
  const spGeo = new T.BufferGeometry(); spGeo.setAttribute('position', new T.BufferAttribute(spPos, 3));
  const sparks = new T.Points(spGeo, new T.PointsMaterial({ color: 0xffe2a0, size: .035, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
  sparks.frustumCulled = false; root.add(sparks); let spI = 0;
  const burst = (at, k = 10) => { for (let j = 0; j < k; j++) { const s = spI++ % SP; spPos.set([at.x, at.y, at.z], s * 3); spVel.set([(Math.random() - .5) * 3, Math.random() * 3, (Math.random() - .5) * 3], s * 3); spLife[s] = .5 + Math.random() * .4; } };

  // ---------------------------------------------------------------- formations (car frame, front = +z camera side)
  const Q = (axis, a) => new T.Quaternion().setFromAxisAngle(axis, a);
  const faceTo = (p, dirTo) => new T.Quaternion().setFromUnitVectors(p.nrm.lengthSq() ? p.nrm : UP, dirTo);
  const F = {
    car: p => ({ p: p.home, q: new T.Quaternion() }),
    explode: p => ({ p: p.home.clone().add(p.dir.clone().multiplyScalar(1.1 + p.h * .9)).add(new T.Vector3(0, (p.home.y - ctr.y) * 1.2 + .5 + p.h * .4, 0)), q: Q(new T.Vector3(p.h - .5, 1, .3).normalize(), (p.h - .5) * .5) }),
    lift: p => p.wheel ? { p: p.home.clone().add(p.dir.clone().multiplyScalar(.45)), q: new T.Quaternion() } : p.key === 'cockpit' ? { p: new T.Vector3(0, 1.5, 0), q: new T.Quaternion() } : { p: p.home.clone().add(new T.Vector3(0, 1.75 + p.h * .15, 0)).add(p.dir.clone().multiplyScalar(.55)), q: Q(p.dir.clone().cross(UP).normalize(), -.18) },
    wall: p => { const cols = 8, r = Math.floor(p.ai / cols), c = p.ai % cols; return { p: new T.Vector3((c - (cols - 1) / 2) * 1.2, .7 + r * .95, -2.8 - (c % 2) * .18), q: faceTo(p, FRONT) }; },
    helix: (p, t) => { const a = p.ai * .55 + t * .06, r = 3.3 + p.h * .3; return { p: new T.Vector3(r * Math.cos(a), .35 + p.ai * .11, r * Math.sin(a)), q: faceTo(p, new T.Vector3(Math.cos(a), 0, Math.sin(a))) }; },
    halo: (p, t) => { const a = p.ai / NA * Math.PI * 2 + t * .05, r = 3.6; const v = new T.Vector3(r * Math.cos(a), 1.45 + .9 * Math.sin(a * 2 + p.h), r * Math.sin(a)); return { p: v, q: faceTo(p, v.clone().setY(0).normalize()) }; },
    orbit: (p, t) => { const th = p.h * 6.283 + t * (.05 + p.h * .04), ph = .5 + hash(p.i * 7) * 1.6, r = 3.4 + hash(p.i * 3) * 1.6; return { p: new T.Vector3(r * Math.sin(ph) * Math.cos(th), .4 + r * Math.cos(ph) * .7 + 1.4, r * Math.sin(ph) * Math.sin(th)), q: Q(new T.Vector3(hash(p.i), 1, hash(p.i * 2)).normalize(), t * .2 + p.h * 6) }; },
    columns: (p, t, data) => { // data: heights (plate counts) per column
      let k = p.ai, col = 0; while (col < data.length && k >= data[col]) { k -= data[col]; col++; }
      if (col >= data.length) return { p: new T.Vector3((p.h - .5) * 12, -3, -6), q: new T.Quaternion() };
      return { p: new T.Vector3((col - (data.length - 1) / 2) * 1.35, .28 + k * .3, -.6), q: faceTo(p, UP).multiply(Q(UP, (p.h - .5) * .3)) };
    },
  };

  // ---------------------------------------------------------------- choreography
  let form = 'car', data = null, t0 = -99, DUR = 2.3, SPREAD = 1.25, rank = plates.map((_, i) => i), locked = new Set();
  const order = (seed) => { const s = new T.Vector3(...seed); const d = plates.map(p => p.home.distanceTo(s) + p.h * .3); rank = plates.map((_, i) => i).sort((a, b) => d[a] - d[b]); const r2 = new Array(N); rank.forEach((pi, k) => { r2[pi] = k; }); rank = r2; };
  const api = {
    root, plates, drivetrain: dt, ctr, box, size, fwd, burst,
    get form() { return form; },
    busy(now) { return now - t0 < DUR + SPREAD + .1; },
    to(name, now, opt = {}) {
      if (name === form && !opt.force) return false;
      plates.forEach(p => { p.from.p.copy(p.cur.p); p.from.q.copy(p.cur.q); });
      form = name; data = opt.data || null; t0 = now; locked.clear();
      order(opt.seed || [0, 0, 3]); return true;
    },
    update(now, dtS, onLock) {
      const tt = now - t0;
      const m4 = new T.Matrix4(), up = new T.Vector3(), q = new T.Quaternion(), sc = new T.Vector3();
      let moving = 0;
      plates.forEach((p, i) => {
        const chassis = p.ai === undefined && form !== 'explode' && form !== 'lift';
        const tgt = chassis ? F.car(p) : F[form](p, now, data), u = cl((tt - rank[i] / N * SPREAD) / DUR);
        const S = p.from, d = p.dir.clone().add(new T.Vector3(0, .35, 0)).normalize();
        let pos, rot;
        if (u <= 0) { pos = S.p; rot = S.q; }
        else if (u < .2) { const a = sm(u / .2); pos = S.p.clone().addScaledVector(d, .28 * a); rot = S.q.clone().multiply(Q(new T.Vector3(1, 0, 0), .22 * a * (p.h - .5))); }
        else if (u < .82) {
          const b = eio((u - .2) / .62), a0 = S.p.clone().addScaledVector(d, .28);
          const mid = a0.clone().lerp(tgt.p, .5).addScaledVector(UP, .6 + p.h * 1.1).addScaledVector(d, .5);
          pos = new T.Vector3().copy(a0).multiplyScalar((1 - b) * (1 - b)).addScaledVector(mid, 2 * (1 - b) * b).addScaledVector(tgt.p, b * b);
          const rb = b < .45 ? sm(b / .45) * .5 : b < .55 ? .5 : .5 + sm((b - .55) / .45) * .5;   // ratchet: turn, hold, turn
          rot = S.q.clone().multiply(Q(new T.Vector3(1, 0, 0), .22 * (p.h - .5))).slerp(tgt.q, rb);
          moving++;
        } else if (u < 1) {
          const c = (u - .82) / .18; pos = tgt.p.clone().addScaledVector(d, .06 * Math.sin(c * Math.PI * 2.5) * (1 - c)); rot = tgt.q;
          if (!locked.has(i)) { locked.add(i); burst(root.localToWorld(tgt.p.clone()), 6); onLock && onLock(i, p); }
        } else { pos = tgt.p; rot = tgt.q; }
        p.cur.p.copy(pos); p.cur.q.copy(rot); p.obj.position.copy(pos); p.obj.quaternion.copy(rot);
        // piston: from the drivetrain core to the plate while it travels
        const show = u > .12 && u < .9 ? Math.sin(cl((u - .12) / .78) * Math.PI) : 0;
        const anchor = new T.Vector3(0, .5, 0), dir = pos.clone().sub(anchor), len = dir.length();
        if (show > 0 && !p.wheel) {
          q.setFromUnitVectors(UP, dir.clone().normalize());
          m4.compose(anchor, q, sc.set(show, len * .55, show)); sleeve.setMatrixAt(i, m4);
          m4.compose(anchor.clone().addScaledVector(dir, .5), q, sc.set(show, len * .5, show)); rod.setMatrixAt(i, m4);
        } else { m4.makeScale(0, 0, 0); sleeve.setMatrixAt(i, m4); rod.setMatrixAt(i, m4); }
      });
      sleeve.instanceMatrix.needsUpdate = rod.instanceMatrix.needsUpdate = true;
      for (let s = 0; s < SP; s++) { if (spLife[s] <= 0) { spPos[s * 3 + 1] = -99; continue; } spLife[s] -= dtS; spVel[s * 3 + 1] -= 9 * dtS; for (let k = 0; k < 3; k++) spPos[s * 3 + k] += spVel[s * 3 + k] * dtS; }
      spGeo.attributes.position.needsUpdate = true;
      dt.group.visible = form !== 'car' || tt < DUR + SPREAD;
      dt.housing.rotation.x += dtS * 4;
      return moving;
    },
  };
  return api;
}
