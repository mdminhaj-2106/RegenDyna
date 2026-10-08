// Physical stations: the 26 literature sources fall and stack (cannon-es rigid bodies), and the
// leaderboard is built as towers of cubes, one cube per 6 points of dev return (reports/tables).
import * as THREE from 'three';
import * as CANNON from 'cannon-es';

export function label(text, o = {}) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), fs = o.size || 64;
  x.font = `${o.weight || 700} ${fs}px ${o.font || 'Merriweather'}`;
  const w = Math.ceil(x.measureText(text).width) + 24; c.width = w; c.height = fs * 1.5;
  x.font = `${o.weight || 700} ${fs}px ${o.font || 'Merriweather'}`; x.fillStyle = o.color || '#e9f1fb'; x.textBaseline = 'middle'; x.fillText(text, 12, c.height / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(w / c.height * (o.h || 1), o.h || 1, 1);
  if (o.anchor === 'left') s.center.set(0, .5);
  return s;
}
function faceTex(letter, col) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#0b1a2e'; x.fillRect(0, 0, 128, 128); x.strokeStyle = col; x.lineWidth = 6; x.strokeRect(6, 6, 116, 116);
  x.fillStyle = col; x.font = '900 72px Merriweather'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(letter, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function makeSources() {
  const g = new THREE.Group();
  const slab = new THREE.Mesh(new THREE.BoxGeometry(19, .8, 5), new THREE.MeshStandardMaterial({ color: 0x1a2a40, roughness: .8 })); slab.position.y = -4.4; slab.receiveShadow = true; g.add(slab);
  const groups = [['A', 5, 'reviews', '#9fb6d8'], ['B', 8, 'classical · MPC', '#9fb6d8'], ['C', 6, 'learning-based', '#ffd23f'], ['D', 7, 'industry · battery', '#9fb6d8']];
  const S = 1.5, bodies = [], meshes = [];
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -30, 0) });
  world.defaultContactMaterial.friction = .6; world.defaultContactMaterial.restitution = .12;
  const ground = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(9.5, .4, 2.5)) }); ground.position.set(0, -4.4, 0); world.addBody(ground);
  groups.forEach(([L, n, lab, col], gi) => {
    const mat = new THREE.MeshStandardMaterial({ map: faceTex(L, col), roughness: .6, emissive: L === 'C' ? 0x3a2e00 : 0, emissiveIntensity: 1 });
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(S, S * .55, S), mat); m.castShadow = m.receiveShadow = true; g.add(m); meshes.push(m);
      const b = new CANNON.Body({ mass: 1, shape: new CANNON.Box(new CANNON.Vec3(S / 2, S * .275, S / 2)) }); bodies.push({ b, gi, i }); world.addBody(b);
    }
    const s1 = label(L + '  ·  ' + n, { color: col, h: 1.1 }); s1.position.set(-6.75 + gi * 4.5, -5.6, 2.6); g.add(s1);
    const s2 = label(lab, { font: 'Ubuntu', weight: 400, color: '#86a6cf', h: .7 }); s2.position.set(-6.75 + gi * 4.5, -6.5, 2.6); g.add(s2);
  });
  const reset = () => bodies.forEach(({ b, gi, i }, k) => {
    b.position.set(-6.75 + gi * 4.5 + Math.sin(k * 7) * .15, 4 + i * 2.2 + gi * 1.5, Math.cos(k * 5) * .15);
    b.quaternion.setFromEuler(Math.sin(k) * .3, k * .7, Math.cos(k) * .3); b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0); b.wakeUp();
  });
  reset();
  let simT = 0;
  return {
    group: g, reset() { reset(); simT = 0; },
    update(lt) {   // advance physics to local time lt (deterministic fixed steps)
      while (simT < lt && simT < 8) { world.step(1 / 120); simT += 1 / 120; }
      bodies.forEach(({ b }, k) => { meshes[k].position.copy(b.position); meshes[k].quaternion.copy(b.quaternion); });
    },
  };
}

export function makeTowers(dev) {
  const g = new THREE.Group();
  const rows = [['B1 max-regen', 'B1 max regen'], ['B3 myopic', 'B3 one-step'], ['DQN k=0 + AL', 'Our agent'], ['Dyna k=5 + AL', '+ imagined'], ['B2 rule-based', 'B2 rule'], ['B0 friction', 'B0 friction']];
  const slab = new THREE.Mesh(new THREE.BoxGeometry(20, .6, 4), new THREE.MeshStandardMaterial({ color: 0x1a2a40, roughness: .8 })); slab.position.y = -5.3; slab.receiveShadow = true; g.add(slab);
  const S = .9, towers = [];
  rows.forEach(([k, lab], i) => {
    const v = dev[k].return, ours = k === 'DQN k=0 + AL', n = Math.max(1, Math.round(Math.abs(v) / 8));
    const mat = new THREE.MeshStandardMaterial({ color: ours ? 0x5a4500 : v < 0 ? 0x5a1410 : 0x7f9cc6, emissive: ours ? 0xffd23f : v < 0 ? 0xff3d2e : 0x2c4670, emissiveIntensity: ours ? 1.4 : .8, roughness: .45, metalness: .2 });
    const x = -7.5 + i * 3, cubes = [];
    for (let j = 0; j < n; j++) { const m = new THREE.Mesh(new THREE.BoxGeometry(S * 1.8, S * .92, S * 1.8), mat); m.castShadow = true; g.add(m); cubes.push(m); }
    const top = label(v.toFixed(1), { color: ours ? '#ffd23f' : '#e9f1fb', h: 1.1 }); g.add(top);
    const nm = label(lab, { font: 'Ubuntu', weight: ours ? 500 : 400, color: ours ? '#ffd23f' : '#86a6cf', h: .62 }); nm.position.set(x, -6.3, 2.2); g.add(nm);
    towers.push({ x, n, cubes, top, neg: v < 0 });
  });
  return {
    group: g,
    update(lt) {
      towers.forEach((tw, i) => {
        let h = 0;
        tw.cubes.forEach((m, j) => {
          const t0 = .4 + i * .12 + j * .07, k = Math.min(1, Math.max(0, (lt - t0) / .45));
          const bounce = k < 1 ? (1 - k) * (1 - k) * 12 : 0, y = tw.neg ? -5.0 - S * .92 * (j + .5) : -5.0 + S * .92 * (j + .5);
          m.position.set(tw.x, y + bounce, 0); m.visible = lt > t0; m.rotation.y = (1 - k) * 2; if (k > 0) h = y;
        });
        tw.top.position.set(tw.x, (tw.neg ? -5 : h) + 1.3, 0); tw.top.material.opacity = Math.min(1, Math.max(0, (lt - (.4 + i * .12 + tw.n * .07)) * 3));
      });
    },
  };
}
