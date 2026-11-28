// RegenDyna v3: one continuous 3D world. Scroll (or arrow keys / a clicker) moves a float q through
// the stations; the camera flies between them, panels of cubes assemble and dissect, the car drives
// the ghat on real dynamics. Keys: ←/→ stations, r replay station, f friction-only drive, h hide UI.
// URL: ?s=12 jump to station 12, ?t=5 freeze local time at 5 s (stills).
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildWorld, ROAD, PAL } from './world.js';
import { Sim, makeCar } from './car.js';
import { makeHub } from './hub.js';
import { Panels } from './panels.js';
import { makeSources, makeTowers } from './props.js';

const Q = new URLSearchParams(location.search), FREEZE = Q.has('t') ? +Q.get('t') : null;
const $ = s => document.querySelector(s);
const sm = x => x * x * (3 - 2 * x), cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// ------------------------------------------------------------------ stations
const ACTS = { I: ['Hook', 'Where braking energy goes'], II: ['Literature', 'What exists, what is missing'], III: ['Physics', 'Forces, motor, limits, battery'], IV: ['Method', 'Decision, reward, learning'], V: ['Building it', 'Six things that broke'], VI: ['Results', '20 unseen dev scenarios'], VII: ['Prototype', 'Replay, bench rig, test set'] };
const P = (plate, src, data = {}) => ({ kind: 'panel', plate, src, data });
const ST = [
  { kind: 'cover' }, { kind: 'title' }, { kind: 'hub' },
  { kind: 'act', n: 'I' }, { kind: 'drive' }, P('stops', '½·m·v² at 60 km/h vs m·g·Δh · config/vehicle.json'),
  { kind: 'act', n: 'II' }, { kind: 'sources' }, P('criteria', 'Literature review §1'), P('matrix', 'Literature review §3 · comparison matrix'), P('gap', ''), P('reqs', 'Literature review §5'), P('ps', 'Literature review §6'),
  { kind: 'act', n: 'III' }, P('fbd', 'config/vehicle.json · values at 60 km/h'), P('gears', 'config/vehicle.json · G = 9, η = 0.97'), P('motor', 'config/vehicle.json · motor'), P('limits', 'eq. 6 · limits.py · config/limits.json'), P('derate', 'config/limits.json'), P('blend', 'illustration from config lags'), P('safety', 'build_model.m · PRD D6 · K5'), P('circuit', 'config/vehicle.json · battery'), P('heat', 'config/vehicle.json · PRD D2'), P('stress', 'config/reward.yaml'),
  { kind: 'act', n: 'IV' }, P('dial', 'PRD D4, D6'), P('reward', 'config/reward.yaml · PRD D7'), P('chain', 'PRD §2 · γ = 0.99'), P('qnet', 'models/qnet.py'), P('dyna', 'PRD D9, D10'), P('worlds', 'PRD D1, D11'),
  P('slot', 'recording V9', { title: 'The Simulink model, running one episode.', file: 'media/v9_simulink_tour.mp4', note: 'recording V9 · P6' }),
  { kind: 'act', n: 'V' }, P('hurdles', 'docs/STATUS.md sessions 8–9'), P('qblow', 'docs/CLARIFICATION_NOTE.md'), P('caliper', 'docs/STATUS.md 6 Oct'),
  { kind: 'act', n: 'VI' }, { kind: 'towers' }, P('planning', 'dev_metrics.csv · 600k run from STATUS.md'), P('replay', 'data/eval · scenario 5010'), P('score', 'K6 pending T1–T5'), P('hypo', 'CLAUDE.md H1–H4'),
  { kind: 'act', n: 'VII' }, P('slot', 'live demo', { title: 'RegenDyna Replay: the agent driving.', file: 'replay/index.html', note: 'live demo' }), P('rig', 'playbook §3'), P('tests', 'config/scenarios.yaml'), P('next', 'docs/STATUS.md'),
  { kind: 'thanks' },
];
let act = 'RegenDyna';
ST.forEach((s, i) => { s.i = i; if (s.kind === 'act') act = s.n + ' · ' + ACTS[s.n][0].toUpperCase(); s.act = act; });
const RING = ST.filter(s => ['panel', 'sources', 'towers'].includes(s.kind));
RING.forEach((s, j) => { s.j = j; });

// ------------------------------------------------------------------ renderer and scene
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.prepend(renderer.domElement);
let lite = Q.has('lite');
function setLite(v) { lite = v; renderer.setPixelRatio(lite ? 1 : Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = !lite; scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); }
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(PAL.fog, .0026);
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, .1, 2000);

scene.add(new THREE.HemisphereLight(0x9cc0ff, 0x10151f, 1.25));
const moon = new THREE.DirectionalLight(0xdbe8ff, 2.4); moon.position.set(90, 140, 60); moon.castShadow = true;
moon.shadow.mapSize.set(4096, 4096); Object.assign(moon.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 10, far: 400 }); moon.shadow.bias = -.0004; moon.shadow.normalBias = .4;
scene.add(moon);
const rim = new THREE.DirectionalLight(0x3fd0ff, .6); rim.position.set(-120, 40, -90); scene.add(rim);

const world = buildWorld(scene);
const sim = new Sim(), car = makeCar(); scene.add(car.group);
const hub = makeHub(), HUBP = new THREE.Vector3(0, 96, 0); hub.root.position.copy(HUBP); hub.root.rotation.y = -.5; scene.add(hub.root);
const hubLight = new THREE.PointLight(0xbcd6ff, 600, 60, 1.6); hubLight.position.copy(HUBP).add(new THREE.Vector3(6, 14, 16)); scene.add(hubLight);

// ring of stations around the island
const RR = 165, ringPlace = j => { const a = -2.2 + j * (2 * Math.PI / (RING.length + 2)); const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); return { pos: out.clone().multiplyScalar(RR).add(new THREE.Vector3(0, 54 + 7 * Math.sin(j * .7), 0)), out }; };
const panelSpecs = RING.filter(s => s.kind === 'panel').map(s => ({ ...s, st: s.i }));
const sheet = s => ({ act: s.act, dwg: 'RD-' + String(s.i + 1).padStart(2, '0'), sheet: `SHEET ${s.i + 1} / ${ST.length}`, src: s.src });
const panels = new Panels(scene, panelSpecs, i => ringPlace(panelSpecs[i].j));
const sources = makeSources(), towers = makeTowers(window.DECK.dev);
for (const [obj, kind] of [[sources, 'sources'], [towers, 'towers']]) {
  const s = ST.find(x => x.kind === kind), { pos, out } = ringPlace(s.j); obj.group.position.copy(pos); obj.group.lookAt(pos.clone().add(out)); scene.add(obj.group); s.obj = obj;
}

// ------------------------------------------------------------------ camera poses
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const roadAt = u => ROAD.getPointAt(cl(u)), roadT = u => ROAD.getTangentAt(cl(u));
const ACTCAM = {
  I: () => ({ p: V3(135, 50, -115), l: V3(-8, 22, -6) }),
  II: () => ({ p: V3(-150, 62, 120), l: V3(-10, 22, 0) }),
  III: () => ({ p: HUBP.clone().add(V3(-26, 8, 26)), l: HUBP.clone().add(V3(4, 0, 0)) }),
  IV: () => ({ p: V3(10, 250, 60), l: V3(0, 0, 0) }),
  V: () => ({ p: V3(95, 14, 55), l: world.summit }),
  VI: () => { const s = ST.find(x => x.kind === 'towers'), { pos, out } = ringPlace(s.j); return { p: pos.clone().add(out.clone().multiplyScalar(70)).add(V3(0, 30, 0)), l: V3(0, 20, 0) }; },
  VII: () => { const e = roadAt(1); return { p: e.clone().add(V3(14, 7, 16)), l: e.clone().add(V3(0, 2, 0)) }; },
};
function carPose() {
  const u = sim.s / sim.L, p = roadAt(u), t = roadT(u), up = V3(0, 1, 0);
  const x = t.clone().normalize(), y = up.clone().sub(x.clone().multiplyScalar(x.dot(up))).normalize(), z = new THREE.Vector3().crossVectors(x, y);
  car.group.position.copy(p); car.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  return { p, x };
}
function pose(s, time) {
  switch (s.kind) {
    case 'cover': { const a = .6 + time * .035; return { p: V3(210 * Math.cos(a), 110, 210 * Math.sin(a)), l: V3(-40 * Math.sin(a), 18, 40 * Math.cos(a)) }; }
    case 'title': return { p: HUBP.clone().add(V3(-1, 4, 21)), l: HUBP.clone().add(V3(-5, 0, 0)) };
    case 'hub': return { p: HUBP.clone().add(V3(5, 10, 44)), l: HUBP.clone().add(V3(2, -1, 0)) };
    case 'act': return ACTCAM[s.n]();
    case 'drive': { const { p, x } = carPose(), side = new THREE.Vector3().crossVectors(x, V3(0, 1, 0)).normalize(); return { p: p.clone().sub(x.clone().multiplyScalar(7.5)).add(side.multiplyScalar(-6)).add(V3(0, 3.6, 0)), l: p.clone().add(x.clone().multiplyScalar(3)).add(V3(0, .8, 0)) }; }
    case 'thanks': { const a = 2.4 + time * .03; return { p: V3(230 * Math.cos(a), 150, 230 * Math.sin(a)), l: V3(0, 22, 0) }; }
    default: { const { pos, out } = ringPlace(s.j); const d = s.kind === 'panel' ? 12.6 : s.kind === 'towers' ? 33 : 24, up = s.kind === 'towers' ? 3 : s.kind === 'panel' ? 0 : 1; return { p: pos.clone().add(out.clone().multiplyScalar(d)).add(V3(0, up, 0)), l: pos.clone().add(V3(0, s.kind === 'towers' ? 1.5 : s.kind === 'panel' ? 0 : -.5, 0)) }; }
  }
}

// ------------------------------------------------------------------ post: bloom on HDR emitters only, grain, vignette
const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .55, .35, 1.0); composer.addPass(bloom);
const grain = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; varying vec2 vUv;
    float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; vec2 d = vUv - .5; c *= mix(1., smoothstep(.95, .25, length(d * vec2(1., .8))), .5);
      c += (h(gl_FragCoord.xy + fract(uTime * 7.) * 500.) - .5) * .028; gl_FragColor = vec4(c, 1.); }`,
}); composer.addPass(grain); composer.addPass(new OutputPass());
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); });

// ------------------------------------------------------------------ input: scroll, keys, clicker, touch
let q = Q.has('s') ? +Q.get('s') : 0, target = q, idle = 0;
const N = ST.length - 1, go = d => { target = cl(Math.round(target) + d, 0, N); };
addEventListener('wheel', e => { e.preventDefault(); target = cl(target + e.deltaY / 1100, 0, N); idle = 0; }, { passive: false });
addEventListener('keydown', e => {
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); go(1); }
  else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); go(-1); }
  else if (e.key === 'Home') target = 0; else if (e.key === 'End') target = N;
  else if (e.key === 'r') enter[cur] = performance.now() / 1000;
  else if (e.key === 'f') { sim.reset(sim.policy === 'regen' ? 'friction' : 'regen'); enter[cur] = performance.now() / 1000; }
  else if (e.key === 'h') document.body.classList.toggle('bare');
  else if (e.key === 'q') setLite(!lite);
});
let ty = null; addEventListener('touchstart', e => { ty = e.touches[0].clientY; }); addEventListener('touchmove', e => { if (ty == null) return; target = cl(target + (ty - e.touches[0].clientY) / 500, 0, N); ty = e.touches[0].clientY; idle = 0; });
addEventListener('touchend', () => { ty = null; });
const mouse = new THREE.Vector2(); addEventListener('pointermove', e => { mouse.set(e.clientX / innerWidth - .5, e.clientY / innerHeight - .5); });

// ------------------------------------------------------------------ overlays
const ov = {}; document.querySelectorAll('[data-ov]').forEach(el => { ov[el.dataset.ov] = el; });
const actEl = $('#act'), hudEl = $('#hud'), labelsEl = $('#labels'), progEl = $('#progress i'), numEl = $('#stnum');
const hubLabels = hub.parts.map(p => { const d = document.createElement('div'); d.className = 'plabel'; d.textContent = p.label; labelsEl.appendChild(d); return d; });
const fmt = (v, d = 0) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
function setHud() {
  const s = sim, g = (k, v) => { hudEl.querySelector(`[data-k="${k}"]`).textContent = v; }, bar = (k, f) => { hudEl.querySelector(`[data-b="${k}"]`).style.transform = `scaleX(${cl(f)})`; };
  g('v', fmt(s.v * 3.6)); g('pr', fmt(s.Pr / 1000, 1)); g('pf', fmt(s.Pf / 1000, 1)); g('er', fmt(s.Erec / 1000, 2)); g('ef', fmt(s.Efric / 1000, 2));
  g('soc', fmt(s.soc * 100, 1)); g('tb', fmt(s.Tb, 1)); g('td', fmt(s.Td)); g('km', fmt(s.s / 1000, 1)); g('pol', s.policy === 'regen' ? 'REGEN FIRST  ·  u = 1' : 'FRICTION ONLY  ·  u = 0');
  bar('pr', s.Pr / 25000); bar('pf', s.Pf / 25000); bar('soc', (s.soc - .8) / .2); bar('td', s.Td / 600);
  hudEl.classList.toggle('full', s.soc > .9 && s.policy === 'regen');
}

// ------------------------------------------------------------------ loop
const enter = new Array(ST.length).fill(0); let cur = -1, last = performance.now() / 1000, simDone = 0;
const drawPanel = (sp, t) => MO.drawTo(sp.plate, t, sp.data, sheet(sp));
function frame() {
  const now = performance.now() / 1000, dt = Math.min(.05, now - last); last = now;
  idle += dt; if (idle > .25 && Math.abs(target - Math.round(target)) > 1e-3 && FREEZE == null) target += (Math.round(target) - target) * Math.min(1, dt * 6);
  q = FREEZE != null && Q.has('s') ? +Q.get('s') : q + (target - q) * (1 - Math.exp(-dt * 4.2));
  const ci = Math.round(q);
  if (ci !== cur) { cur = ci; enter[ci] = now; const s = ST[ci]; if (s.kind === 'drive') { sim.reset(sim.policy); simDone = 0; } if (s.obj && s.obj.reset) s.obj.reset(); }
  const lt = FREEZE ?? (now - enter[ci]);
  const s = ST[ci];

  // car: parked at the summit before the drive, at the bottom after it
  const di = ST.findIndex(x => x.kind === 'drive');
  if (s.kind === 'drive') { const want = lt * 40; while (simDone < want && sim.s < sim.L) { sim.step(.05); simDone += .05; } }
  else if (ci < di && sim.s !== 0) sim.reset(sim.policy);
  else if (ci > di && sim.s < sim.L) { while (sim.s < sim.L) sim.step(.5); }
  carPose(); car.update(sim, now);
  if (s.kind === 'drive') setHud();

  // camera: fly between the two stations around q
  const i0 = Math.floor(cl(q, 0, N)), i1 = Math.min(N, i0 + 1), f = sm(cl(q - i0)), A = pose(ST[i0], now), B = pose(ST[i1], now);
  const dist = A.p.distanceTo(B.p), lift = Math.min(75, dist * .45) * Math.sin(Math.PI * f);
  camera.position.lerpVectors(A.p, B.p, f).add(V3(0, lift, 0));
  const look = new THREE.Vector3().lerpVectors(A.l, B.l, f);
  camera.position.x += mouse.x * 1.2; camera.position.y -= mouse.y * .8;
  camera.lookAt(look);

  // hub: dissects as you scroll from the title to the hub station
  const ti = ST.findIndex(x => x.kind === 'title');
  hub.update(sm(cl(q - ti)), now, .25 + .25 * Math.sin(now * 2));
  hub.parts.forEach((p, k) => {
    const v = p.obj.getWorldPosition(new THREE.Vector3()).add(V3(0, 5.3 + (k % 2) * 2.4, 0)).project(camera), el = hubLabels[k];
    const vis = Math.abs(q - (ti + 1)) < .45 && v.z < 1;
    el.style.opacity = vis ? 1 : 0; el.style.transform = `translate(${(v.x * .5 + .5) * innerWidth}px, ${(-v.y * .5 + .5) * innerHeight}px) translate(-50%, -100%)`;
  });

  // panels and physical stations
  panels.update(q, lt, now, drawPanel);
  for (const k of ['sources', 'towers']) { const st = ST.find(x => x.kind === k); if (Math.abs(q - st.i) < 1.5) st.obj.update(Math.round(q) === st.i ? lt : 30); }
  world.tick(now);

  // overlays: each fades with distance from its station
  for (const [k, el] of Object.entries(ov)) { const idx = ST.findIndex(x => x.kind === k); el.style.opacity = cl(1 - Math.abs(q - idx) * 2.4); el.style.pointerEvents = Math.abs(q - idx) < .3 ? 'auto' : 'none'; }
  if (s.kind === 'act') { const [nm, sub] = ACTS[s.n]; if (actEl.dataset.n !== s.n) { actEl.dataset.n = s.n; actEl.querySelector('.num').textContent = s.n; actEl.querySelector('h2').textContent = nm; actEl.querySelector('p').textContent = sub; actEl.classList.remove('in'); void actEl.offsetWidth; actEl.classList.add('in'); } }
  actEl.style.opacity = s.kind === 'act' ? cl(1 - Math.abs(q - ci) * 2.4) : 0;
  progEl.style.transform = `scaleX(${q / N})`; numEl.textContent = `${String(ci + 1).padStart(2, '0')} / ${ST.length}`;

  grain.uniforms.uTime.value = now;
  composer.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
if (lite) setLite(true);
