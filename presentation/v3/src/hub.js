// A giant wheel end floating above the summit. explode(e) dissects it along the axle:
// tyre, rim, brake disc + caliper, hub, motor rotor, stator, reduction gears, battery pack.
import * as THREE from 'three';

function gearShape(n, r, hole, inward = false) {
  const s = new THREE.Shape(), p = 2 * Math.PI / n, a = r * p * .3, ro = inward ? r - a : r + a, rr = inward ? r + a * 1.15 : r - a * 1.15;
  for (let i = 0; i < n; i++) for (const [rad, k] of [[rr, -.27], [ro, -.13], [ro, .13], [rr, .27]]) { const t = (i + k) * p; i === 0 && k === -.27 ? s.moveTo(rad * Math.cos(t), rad * Math.sin(t)) : s.lineTo(rad * Math.cos(t), rad * Math.sin(t)); }
  if (hole) { const h = new THREE.Path(); h.absarc(0, 0, hole, 0, Math.PI * 2, true); s.holes.push(h); }
  return s;
}
const ext = (shape, depth) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: .05, bevelSize: .05, bevelSegments: 2, curveSegments: 24 }); g.translate(0, 0, -depth / 2); g.rotateY(Math.PI / 2); return g; };
const cyl = (r, l, seg = 48) => { const g = new THREE.CylinderGeometry(r, r, l, seg); g.rotateZ(Math.PI / 2); return g; };

export function makeHub() {
  const root = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0x9aa7ba, metalness: .85, roughness: .28 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b2230, metalness: .3, roughness: .7 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0f1115, roughness: .95 });
  const copper = new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: .9, roughness: .35 });
  const discMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, metalness: .7, roughness: .35, emissive: 0xff2a10, emissiveIntensity: 0 });
  const magnet = new THREE.MeshStandardMaterial({ color: 0x332b05, emissive: 0xffd23f, emissiveIntensity: 2.2 });
  const cell = new THREE.MeshStandardMaterial({ color: 0x0f2a40, emissive: 0x3fd0ff, emissiveIntensity: .5, metalness: .2, roughness: .4 });
  const red = new THREE.MeshStandardMaterial({ color: 0x9a1a14, metalness: .4, roughness: .45, emissive: 0xff3d2e, emissiveIntensity: .15 });

  const parts = [];
  const add = (obj, ex, label, ey = 0) => { obj.traverse(o => { o.castShadow = true; o.receiveShadow = true; }); root.add(obj); parts.push({ obj, x0: obj.position.x, y0: obj.position.y, ex, ey, label }); };

  const tyre = new THREE.Mesh(new THREE.TorusGeometry(3.15, .95, 20, 64), rubber); tyre.rotation.y = Math.PI / 2;
  const tread = new THREE.Group(); tread.add(tyre);
  for (let i = 0; i < 48; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.2, .22, .3), rubber); const a = i / 48 * Math.PI * 2; b.position.set(0, 4.05 * Math.cos(a), 4.05 * Math.sin(a)); b.rotation.x = -a; tread.add(b); }
  add(tread, -12, 'Tyre');

  const rim = new THREE.Group(); rim.add(new THREE.Mesh(cyl(2.35, .9), steel));
  const rimIn = new THREE.Mesh(cyl(2.05, .95), dark); rim.add(rimIn);
  for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(.3, 2, .45), steel); const a = i * 1.2566; s.position.set(.3, Math.cos(a), Math.sin(a)); s.rotation.x = -a; rim.add(s); }
  rim.position.x = .2; add(rim, -8.2, 'Rim');

  const disc = new THREE.Group(); disc.add(new THREE.Mesh(cyl(2.0, .22, 64), discMat));
  for (let i = 0; i < 24; i++) { const h = new THREE.Mesh(cyl(.07, .26, 8), dark); const a = i / 24 * Math.PI * 2; h.position.set(0, 1.55 * Math.cos(a), 1.55 * Math.sin(a)); disc.add(h); }
  disc.add(new THREE.Mesh(cyl(.9, .4), steel)); disc.position.x = .7; add(disc, -4.6, 'Brake disc');

  const cal = new THREE.Group(); const cb = new THREE.Mesh(new THREE.BoxGeometry(.9, 1.1, 1.6), red); cal.add(cb);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(.08, .9, 1.3), new THREE.MeshStandardMaterial({ color: 0x2b2420, roughness: 1 })); pad.position.x = -.3; cal.add(pad);
  cal.position.set(.7, 1.6, 0); add(cal, -4.6, 'Caliper', 3.2);

  const hubb = new THREE.Group(); hubb.add(new THREE.Mesh(cyl(.75, 1.1), steel));
  for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(cyl(.09, 1.5, 8), copper); const a = i * 1.2566; s.position.set(-.3, .45 * Math.cos(a), .45 * Math.sin(a)); hubb.add(s); }
  hubb.position.x = 1.2; add(hubb, -1.2, 'Hub');

  const rotor = new THREE.Group(); rotor.add(new THREE.Mesh(cyl(1.35, 1.8), dark));
  for (let i = 0; i < 12; i++) { const mg = new THREE.Mesh(new THREE.BoxGeometry(1.7, .35, .55), magnet); const a = i / 12 * Math.PI * 2; mg.position.set(0, 1.35 * Math.cos(a), 1.35 * Math.sin(a)); mg.rotation.x = -a; rotor.add(mg); }
  rotor.add(new THREE.Mesh(cyl(.22, 6), steel)); rotor.position.x = 2.4; add(rotor, 3.2, 'Rotor magnets');

  const stator = new THREE.Group(); stator.add(new THREE.Mesh(ext(gearShape(36, 1.85, 0, true), 1.9), steel));
  const ring = new THREE.Mesh(cyl(2.4, 2.0), dark); ring.material = dark.clone(); ring.material.side = THREE.BackSide; stator.add(ring);
  for (let i = 0; i < 18; i++) { const w = new THREE.Mesh(new THREE.TorusGeometry(.18, .07, 6, 12), copper); const a = i / 18 * Math.PI * 2; w.position.set(1.0, 1.95 * Math.cos(a), 1.95 * Math.sin(a)); w.rotation.y = Math.PI / 2; stator.add(w); }
  stator.position.x = 2.4; add(stator, 6.6, 'Stator windings');

  const gears = new THREE.Group();
  const big = new THREE.Mesh(ext(gearShape(36, 1.9, .3), .5), steel); const pin = new THREE.Mesh(ext(gearShape(12, .62, .15), .5), copper);
  big.position.set(0, -.5, 0); pin.position.set(.6, 2.05, 0); gears.add(big, pin); gears.position.x = 3.9; add(gears, 10.4, 'Reduction 9 : 1');

  const pack = new THREE.Group(); pack.add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 3.4, 5.2), dark));
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) { const ce = new THREE.Mesh(new THREE.BoxGeometry(.2, .62, .68), cell); ce.position.set(.62, -1.2 + r * .8, -2.1 + c * .84); pack.add(ce); }
  pack.position.x = 5.2; add(pack, 14.6, 'Battery pack');

  let spin = 0;
  return {
    root, parts, discMat, magnet, cell,
    // e: 0 assembled → 1 fully dissected. t: time, for idle spin and glows.
    update(e, t, heat = 0) {
      spin = t * .6;
      parts.forEach((p, i) => {
        const k = Math.min(1, Math.max(0, e * 1.6 - i * .07)), s = k * k * (3 - 2 * k);
        p.obj.position.x = p.x0 + (p.ex * 1.3 - p.x0) * s; p.obj.position.y = p.y0 + p.ey * s;
        if (p.label !== 'Caliper' && p.label !== 'Battery pack' && p.label !== 'Stator windings') p.obj.rotation.x = spin;
        if (p.label === 'Reduction 9 : 1') { p.obj.children[0].rotation.x = -spin / 3; p.obj.children[1].rotation.x = spin; p.obj.rotation.x = 0; }
      });
      discMat.emissiveIntensity = heat * 5;
      magnet.emissiveIntensity = 1.6 + .8 * Math.sin(t * 3);
      cell.emissiveIntensity = .4 + .6 * (.5 + .5 * Math.sin(t * 2));
    },
  };
}
