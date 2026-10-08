// The floating voxel island: a mountain with a ghat road spiralling down it, trees, clouds, sky.
// Heights are a cone matched to the road, so the road sits in the terrain; voxels are 2 units wide.
import * as THREE from 'three';

export const PAL = {
  skyTop: 0x040a16, skyHorizon: 0x1b3a66, fog: 0x0c1f3a,
  grass: 0x2f7a6d, grass2: 0x3d8f78, rock: 0x56637a, rock2: 0x3b4558, snow: 0xe6eefb, dirt: 0x2a2630,
  road: 0x1a222d, line: 0xffd23f, leaf: 0x2c8a63, leaf2: 0x1f6b52, trunk: 0x4a3a33, cloud: 0xdfe9f7,
};
const V = 2, N = 52;                          // voxel size, grid half-width (columns)
const MC = new THREE.Vector2(-8, -6);          // mountain centre
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y) {                         // value noise
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1, y * 2.1) * .3 + noise(x * 4.3, y * 4.3) * .15;
const cone = r => Math.max(3, 50 - .62 * r);

// ghat road: spiral from the summit outwards and down; height follows the cone
export const ROAD = (() => {
  const pts = [];
  for (let i = 0; i <= 600; i++) {
    const u = i / 600, r = 9 + 60 * u, a = 0.4 + 1.85 * Math.PI * u;
    pts.push(new THREE.Vector3(MC.x + r * Math.cos(a), cone(r) + .02, MC.y + r * Math.sin(a)));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  curve.arcLengthDivisions = 2000;
  return curve;
})();

export function buildWorld(scene) {
  // sky dome + stars
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(PAL.skyTop) }, hor: { value: new THREE.Color(PAL.skyHorizon) } },
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top, hor; varying vec3 p; void main(){ float h = p.y; vec3 c = mix(hor, top, smoothstep(-.05, .55, h)); c = mix(c, hor * .35, smoothstep(0., -.4, h)); gl_FragColor = vec4(c, 1.); }',
  }));
  scene.add(sky);
  const sp = [];
  for (let i = 0; i < 1600; i++) { const th = hash(i, 1) * 6.283, ph = Math.acos(1 - hash(i, 2) * 1.1); sp.push(800 * Math.sin(ph) * Math.cos(th), 800 * Math.cos(ph), 800 * Math.sin(ph) * Math.sin(th)); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xcfe0ff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: .75 })));

  // road lookup for carving
  const samples = ROAD.getSpacedPoints(900);
  const nearestRoad = (x, z) => { let best = 1e9, bi = 0; for (let i = 0; i < samples.length; i += 1) { const d = (samples[i].x - x) ** 2 + (samples[i].z - z) ** 2; if (d < best) { best = d; bi = i; } } return [Math.sqrt(best), samples[bi]]; };

  const cols = [];
  for (let i = -N; i < N; i++) for (let j = -N; j < N; j++) {
    const x = i * V + V / 2, z = j * V + V / 2, rr = Math.hypot(x, z);
    const edge = 100 + fbm(x * .03, z * .03) * 14;
    if (rr > edge) continue;
    const rm = Math.hypot(x - MC.x, z - MC.y);
    let h = cone(rm) + (fbm(x * .05, z * .05) - .5) * 9;
    h = Math.max(2, Math.min(h, cone(rm) + 6));
    h *= Math.min(1, (edge - rr) / 10 + .35);
    const [dr, sp2] = nearestRoad(x, z);
    let kind = 'land';
    if (dr < 4.6) { h = sp2.y; kind = 'road'; }
    else if (dr < 9) h = sp2.y + (h - sp2.y) * ((dr - 4.6) / 4.4);   // shoulder blends road into slope
    if (kind === 'land') h = Math.max(1, Math.round(h));
    const depth = 6 + (edge - rr) * .5 + fbm(x * .08, z * .08) * 10;
    cols.push({ x, z, h, kind, depth, rr });
  }

  // body columns (rock and dirt) + top caps (grass / rock / snow / road)
  const box = new THREE.BoxGeometry(V, 1, V); box.translate(0, -.5, 0);
  const bodyMat = new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0, flatShading: true });
  const capMat = new THREE.MeshStandardMaterial({ roughness: .85, metalness: 0, flatShading: true });
  const body = new THREE.InstancedMesh(box, bodyMat, cols.length), cap = new THREE.InstancedMesh(box, capMat, cols.length);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  cols.forEach((o, k) => {
    m.makeScale(1, o.h - 1 + o.depth, 1); m.setPosition(o.x, o.h - 1, o.z); body.setMatrixAt(k, m);
    c.set(o.h > 30 ? PAL.rock2 : PAL.dirt).lerp(new THREE.Color(PAL.rock2), hash(o.x, o.z) * .4); body.setColorAt(k, c);
    m.makeScale(1, 1, 1); m.setPosition(o.x, o.h, o.z); cap.setMatrixAt(k, m);
    const n = hash(o.z, o.x);
    if (o.kind === 'road') c.set(PAL.road);
    else if (o.h > 40) c.set(PAL.snow).lerp(new THREE.Color(PAL.rock), n * .25);
    else if (o.h > 27) c.set(PAL.rock).lerp(new THREE.Color(PAL.rock2), n * .5);
    else c.set(n > .5 ? PAL.grass : PAL.grass2).lerp(new THREE.Color(PAL.rock), Math.max(0, (o.h - 18) / 12) * .6);
    cap.setColorAt(k, c);
  });
  for (const im of [body, cap]) { im.castShadow = true; im.receiveShadow = true; scene.add(im); }

  // centre line: glowing dashes along the road
  const dashes = ROAD.getSpacedPoints(160), dg = new THREE.BoxGeometry(.35, .08, 1.8);
  const dl = new THREE.InstancedMesh(dg, new THREE.MeshBasicMaterial({ color: PAL.line }), dashes.length);
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  dashes.forEach((p, k) => { const t = ROAD.getTangentAt(k / (dashes.length - 1)); q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(t.x, 0, t.z).normalize()); m.compose(p.clone().add(new THREE.Vector3(0, .05, 0)), q, new THREE.Vector3(1, 1, 1)); dl.setMatrixAt(k, m); });
  scene.add(dl);

  // trees on mid slopes away from the road
  const trees = cols.filter(o => o.kind === 'land' && o.h > 4 && o.h < 26 && hash(o.x * 3, o.z * 7) > .9 && o.rr < 95);
  const crown = new THREE.ConeGeometry(1.5, 4.2, 6); crown.translate(0, 3.6, 0);
  const trunk = new THREE.BoxGeometry(.5, 1.6, .5); trunk.translate(0, .8, 0);
  const tc = new THREE.InstancedMesh(crown, new THREE.MeshStandardMaterial({ flatShading: true, roughness: .9 }), trees.length);
  const tt = new THREE.InstancedMesh(trunk, new THREE.MeshStandardMaterial({ color: PAL.trunk, roughness: 1 }), trees.length);
  trees.forEach((o, k) => { const s = .7 + hash(o.x, o.z * 2) * .7; m.compose(new THREE.Vector3(o.x, o.h, o.z), q.setFromAxisAngle(up, hash(o.z, o.x) * 6), new THREE.Vector3(s, s, s)); tc.setMatrixAt(k, m); tt.setMatrixAt(k, m); tc.setColorAt(k, c.set(hash(o.x, 9) > .5 ? PAL.leaf : PAL.leaf2)); });
  for (const im of [tc, tt]) { im.castShadow = true; im.receiveShadow = true; scene.add(im); }

  // drifting voxel clouds
  const clouds = new THREE.Group();
  const cm = new THREE.MeshStandardMaterial({ color: PAL.cloud, roughness: 1, transparent: true, opacity: .85, flatShading: true });
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group(), a = hash(i, 3) * 6.283, r = 70 + hash(i, 4) * 60;
    for (let k = 0; k < 3 + (i % 3); k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(4 + hash(i, k) * 5, 2 + hash(k, i) * 2, 3 + hash(i + k, 2) * 4), cm); b.position.set(k * 4 - 6, hash(i * k, 1) * 2, hash(k, i * 3) * 4 - 2); g.add(b); }
    g.position.set(r * Math.cos(a), 66 + hash(i, 5) * 12, r * Math.sin(a)); g.userData = { a, r, s: .004 + hash(i, 6) * .006 }; clouds.add(g);
  }
  scene.add(clouds);

  // charger kiosk at the bottom of the road
  const end = ROAD.getPointAt(1), kiosk = new THREE.Group();
  const km = new THREE.MeshStandardMaterial({ color: 0x2b3a55, roughness: .6 });
  const k1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3, 1), km); k1.position.y = 1.5; kiosk.add(k1);
  const k2 = new THREE.Mesh(new THREE.BoxGeometry(1.1, .8, .05), new THREE.MeshBasicMaterial({ color: 0x3fd0ff })); k2.position.set(0, 2.2, .53); kiosk.add(k2);
  kiosk.position.copy(end).add(new THREE.Vector3(5, 0, 3)); kiosk.traverse(o => { o.castShadow = true; }); scene.add(kiosk);

  return {
    tick(t) { clouds.children.forEach(g => { const d = g.userData; const a = d.a + t * d.s; g.position.x = d.r * Math.cos(a); g.position.z = d.r * Math.sin(a); }); },
    heightAt(x, z) { const rm = Math.hypot(x - MC.x, z - MC.y); return cone(rm); },
    summit: new THREE.Vector3(MC.x, 52, MC.y),
  };
}
