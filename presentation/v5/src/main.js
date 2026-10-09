// RegenDyna v5: a single car tells the story. Between beats its armour unlocks, travels on pistons
// and locks into a new formation while the camera flies a slow curve; the overlay arrives once the
// metal has settled. Keys: → / space / PageDown next, ← / PageUp back, r replay beat, m mute,
// q lite GPU, h hide text, f fullscreen. URL: ?b=12 start at beat 12, ?t=6 freeze time for stills.
import * as T from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { makeStage } from './stage.js';
import { makeMachine, MAT } from './car.js';
import { makeDriver } from './drive.js';
import { sfx } from './audio.js';
import { BEATS, CHAPTERS } from './beats.js';

(async () => {
const URLQ = new URLSearchParams(location.search), FREEZE = URLQ.has('t') ? +URLQ.get('t') : null;
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), eio = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
const $ = s => document.querySelector(s);

// ------------------------------------------------------------------ renderer, scene, post
const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.outputColorSpace = T.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, innerWidth / innerHeight, .05, 600);
const composer = new EffectComposer(renderer, new T.WebGLRenderTarget(innerWidth, innerHeight, { type: T.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new T.Vector2(innerWidth, innerHeight), .32, .4, .95); composer.addPass(bloom);
const film = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uCA: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uCA; varying vec2 vUv;
    float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main(){ vec2 d = vUv - .5; float r = dot(d, d); vec2 o = d * r * (.004 + uCA);
      vec3 c = vec3(texture2D(tDiffuse, vUv + o).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - o).b);
      c *= mix(1., smoothstep(.85, .2, length(d * vec2(1., .85))), .55);
      c += (h(gl_FragCoord.xy + fract(uTime * 9.) * 400.) - .5) * .022; gl_FragColor = vec4(c, 1.); }`,
}); composer.addPass(film); composer.addPass(new OutputPass());
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); });
let lite = URLQ.has('lite');
function setLite(v) { lite = v; renderer.setPixelRatio(lite ? 1 : Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = !lite; stage.studio.children[0].visible = !lite; scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); composer.setSize(innerWidth, innerHeight); }

const stage = makeStage(renderer, scene);
document.documentElement.dataset.stage = 'stage';
const machine = await makeMachine(scene);
document.documentElement.dataset.stage = 'machine';
const driver = makeDriver(machine, stage);
document.documentElement.dataset.stage = 'driver';
const F = machine.fwd.clone(), S = new T.Vector3().crossVectors(UP, F).normalize(), C0 = machine.ctr.clone();

// ------------------------------------------------------------------ force arrows (free-body beat)
const forces = new T.Group(); scene.add(forces); forces.visible = false;
function arrow(from, dir, len, color, w = .045) {
  const g = new T.Group(), m = new T.MeshBasicMaterial({ color }), shaft = new T.Mesh(new T.CylinderGeometry(w, w, 1, 12).translate(0, .5, 0), m), head = new T.Mesh(new T.ConeGeometry(w * 3, w * 7, 16).translate(0, w * 3.5, 0), m);
  g.add(shaft, head); g.position.copy(from); g.quaternion.setFromUnitVectors(UP, dir.clone().normalize()); g.userData = { shaft, head, len }; forces.add(g); return g;
}
const wh = machine.plates.filter(p => p.wheel).map(p => p.home.clone()), nearSide = wh.filter(w => w.clone().sub(C0).dot(S) > 0);
const frontW = nearSide.sort((a, b) => b.clone().sub(C0).dot(F) - a.clone().sub(C0).dot(F))[0] || wh[0], rearW = nearSide[nearSide.length - 1] || wh[1];
const FA = [
  { a: arrow(C0.clone().addScaledVector(F, 1.2).addScaledVector(S, .9).setY(1.25), F.clone().negate(), 1.4, 0xe9f1fb), label: 'Drag ½ρC<sub>d</sub>Av²', calc: 'drag60' },
  { a: arrow(frontW.clone().addScaledVector(S, .3).setY(.05), F.clone().negate(), 1.5, 0xff3d2e, .07), label: 'Brake force', calc: null },
  { a: arrow(rearW.clone().addScaledVector(S, .3).setY(.05), F.clone().negate(), .7, 0xe9f1fb), label: 'Rolling C<sub>rr</sub>·m·g', calc: 'roll' },
  { a: arrow(C0.clone().addScaledVector(S, .9).setY(.55), F.clone(), 1.6, 0x3fd0ff, .055), label: 'Gravity on −7 %', calc: 'grade7' },
  { a: arrow(C0.clone().addScaledVector(S, .9).setY(2.1), V(0, -1, 0), 1.1, 0xe9f1fb), label: 'Weight m·g', calc: 'weight' },
];
const fLabels = FA.map(f => { const d = document.createElement('div'); d.className = 'flabel'; d.innerHTML = `<b>${f.label}</b>${f.calc ? `<span>${(window.RD && RD.CALC[f.calc]) || ''}</span>` : ''}`; $('#labels').appendChild(d); return d; });

// ------------------------------------------------------------------ camera shots
const plate = k => machine.plates.find(p => p.key === k);
const shots = {
  hero: t => ({ p: C0.clone().addScaledVector(F, 4.6).addScaledVector(S, 3.3).setY(.8), l: V(C0.x, .55, C0.z), fov: 30 }),
  wide: t => ({ p: C0.clone().addScaledVector(F, 8).addScaledVector(S, 6.2).setY(3.8), l: V(0, 1.2, 0), fov: 34 }),
  side: t => ({ p: C0.clone().addScaledVector(S, 7.4).addScaledVector(F, .6).setY(1.25), l: V(0, .75, 0), fov: 30 }),
  profile: t => ({ p: C0.clone().addScaledVector(S, 9.5).setY(1.05), l: V(0, .85, 0), fov: 30 }),
  low: t => ({ p: C0.clone().addScaledVector(F, 6).addScaledVector(S, -2.4).setY(.3), l: V(0, 1.35, 0), fov: 34 }),
  orbit: t => { const a = .8 + t * .045, R = 9; return { p: V(R * Math.cos(a), 2.6, R * Math.sin(a)), l: V(0, 1.6, 0), fov: 36 }; },
  wall: t => ({ p: V(-3.4 + Math.sin(t * .05) * .5, 2.3, 8.2), l: V(-1.3, 1.7, -1.2), fov: 40 }),
  wallLeft: t => ({ p: V(3.4 + Math.sin(t * .05) * .4, 2.3, 8.2), l: V(1.3, 1.7, -1.2), fov: 40 }),
  motor: t => { const a = machine.drivetrain.axle.getWorldPosition(new T.Vector3()); return { p: a.clone().addScaledVector(S, 3.8).addScaledVector(F, -1.6).setY(1.5), l: a.clone().addScaledVector(F, .6), fov: 32 }; },
  liftWide: t => ({ p: C0.clone().addScaledVector(F, 5.5).addScaledVector(S, 5).setY(2.9), l: V(0, 1.15, 0), fov: 34 }),
  pack: t => ({ p: C0.clone().addScaledVector(F, 3.4).addScaledVector(S, 3.4).setY(1.05), l: V(0, .3, 0), fov: 34 }),
  wheel: t => { const w = (plate('wheel_fl') || plate('wheel_fr')).home, side = w.clone().sub(C0).dot(S) > 0 ? 1 : -1; return { p: w.clone().addScaledVector(S, side * 1.9).addScaledVector(F, 1.1).setY(.45), l: w.clone(), fov: 30 }; },
  columns: t => ({ p: V(Math.sin(t * .05) * .6, 2.7, 8.6), l: V(0, 1.7, -.6), fov: 36 }),
  outro: t => ({ p: C0.clone().addScaledVector(F, -9.5 + t * .08).addScaledVector(S, 2.4).setY(1.1), l: V(0, .6, 0), fov: 28 }),
  // circuit: follow the car
  chase: t => { const c = machine.root.position, h = V(Math.sin(driver.st.yaw), 0, Math.cos(driver.st.yaw)), s = new T.Vector3().crossVectors(UP, h); return { p: c.clone().addScaledVector(h, -8).addScaledVector(s, 2.6).setY(1.6), l: c.clone().addScaledVector(h, 3).setY(.6), fov: 38, follow: true }; },
  heli: t => { const c = machine.root.position, a = t * .12; return { p: c.clone().add(V(11 * Math.cos(a), 7.5, 11 * Math.sin(a))), l: c.clone().setY(.4), fov: 36, follow: true }; },
  trackside: t => ({ p: V(0, 1.4, 19), l: machine.root.position.clone().setY(.6), fov: 26, follow: true }),
};

// ------------------------------------------------------------------ beat engine
const sections = [...document.querySelectorAll('[data-beat]')];
let beat = -1, tEnter = 0, set = null, camFrom = null, camT0 = -99, fade = 0, fadeT = -99, pendingSet = null;
const clock = () => FREEZE != null ? FREEZE + 1000 : performance.now() / 1000;
const chapterOf = i => { for (let k = i; k >= 0; k--) if (BEATS[k].ch) return BEATS[k].ch; return null; };
function go(i, now) {
  i = cl(i, 0, BEATS.length - 1); if (i === beat) return;
  const b = BEATS[i], prev = BEATS[beat];
  beat = i; tEnter = FREEZE != null ? now - FREEZE : now; history.replaceState(null, '', `?b=${i}${lite ? '&lite' : ''}`);
  sections.forEach((s, k) => s.classList.toggle('on', false));
  camFrom = { p: camera.position.clone(), l: camLook.clone(), fov: camera.fov }; camT0 = now;
  if ((!prev || prev.set !== b.set) && FREEZE == null) { pendingSet = b; fadeT = now; }
  else if (!prev || prev.set !== b.set) { snapSet(b, now); fade = 0; fadeT = -99; }
  else applyForm(b, now);
  if (b.drive && (!prev || prev.drive !== b.drive)) driver.reset(b.drive);
  // overlay arrives after the metal settles
  const delay = (!prev || prev.set !== b.set) ? 1100 : (machine.form === b.form ? 700 : 2300);
  clearTimeout(go.tm); go.tm = setTimeout(() => { if (beat !== i) return; sections[i].classList.add('on'); window.RD && RD.ink(sections[i]); }, FREEZE != null ? 0 : delay);
  if (FREEZE != null) { sections[i].classList.add('on'); }
  // chapter rail
  const ch = chapterOf(i); document.querySelectorAll('#rail li').forEach(li => li.classList.toggle('on', li.dataset.ch === ch));
  $('#count').textContent = `${String(i + 1).padStart(2, '0')} — ${BEATS.length}`;
}
function applyForm(b, now) {
  const moved = machine.to(b.form, now, { data: b.data, seed: [Math.sin(now) * 3, 1, 3] });
  if (moved) { sfx.transform(3.4); document.body.classList.add('cine'); setTimeout(() => document.body.classList.remove('cine'), 3300); }
}
function snapSet(b, now) {
  set = b.set; stage.set(b.set);
  if (b.set === 'studio') { machine.root.position.set(0, 0, 0); machine.root.rotation.set(0, 0, 0); }
  machine.to(b.form, now - 10, { force: true, data: b.data });    // already settled: no choreography across a cut
  const s = shots[b.shot](0); camera.position.copy(s.p); camLook.copy(s.l); camera.fov = s.fov; camera.updateProjectionMatrix(); camFrom = null;
}

// ------------------------------------------------------------------ input
addEventListener('keydown', e => {
  const now = clock();
  if (['ArrowRight', 'PageDown', ' ', 'Enter', 'ArrowDown'].includes(e.key)) { e.preventDefault(); go(beat + 1, now); }
  else if (['ArrowLeft', 'PageUp', 'Backspace', 'ArrowUp'].includes(e.key)) { e.preventDefault(); go(beat - 1, now); }
  else if (e.key === 'Home') go(0, now); else if (e.key === 'End') go(BEATS.length - 1, now);
  else if (e.key === 'r') { const i = beat; beat = -1; machine.to('car', now - 10, { force: true }); go(i, now); }
  else if (e.key === 'm') $('#mute').textContent = sfx.toggle() ? 'sound off' : '';
  else if (e.key === 'q') setLite(!lite);
  else if (e.key === 'h') document.body.classList.toggle('bare');
  else if (e.key === 'f') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
});
let wheelLock = 0;
addEventListener('wheel', e => { const now = clock(); if (now < wheelLock || Math.abs(e.deltaY) < 8) return; wheelLock = now + 1.2; go(beat + (e.deltaY > 0 ? 1 : -1), now); }, { passive: true });

// ------------------------------------------------------------------ per-frame
const camLook = V(0, .6, 0), tmpV = new T.Vector3();
const hud = $('#hud'), towerEls = [...document.querySelectorAll('.tower')];
let last = clock();
const startBeat = URLQ.has('b') ? +URLQ.get('b') : 0;
snapSet(BEATS[startBeat], clock()); go(startBeat, clock()); applyForm(BEATS[startBeat], clock() - (FREEZE != null ? 10 : 0));
try { if (FREEZE != null && BEATS[startBeat].drive) for (let k = 0; k < FREEZE * 50; k++) driver.step(.02, k * .02, replayAt(k * .02)); } catch (e) { console.warn(e); }   // stills only
if (lite) setLite(true);

function replayAt(t) {
  const r = window.DECK.replay; if (!r || BEATS[beat]?.drive !== 'replay') return {};
  const i = Math.floor(t) % r.t.length; return { v: r.v_kmh[i] / 3.6, u: r.u_agent[i] };
}
function frame() { try { frame_(); } catch (e) { document.documentElement.dataset.err = e.stack; throw e; } }
function frame_() {
  const now = clock(), dt = Math.min(.05, now - last); last = now;
  const b = BEATS[beat], lt = now - tEnter;
  // cuts between sets: dip to black, swap, come back
  if (pendingSet) { const k = (now - fadeT) / .55; fade = cl(k); if (k >= 1) { snapSet(pendingSet, now); pendingSet = null; fadeT = now; } }
  else fade = cl(1 - (now - fadeT) / .7);
  $('#black').style.opacity = fade;

  if (set === 'studio') stage.lights(b.intro ? cl((lt - .3) / 2.4) : b.outro ? b.light * (1 - cl((lt - 4) / 6) * .6) : b.light ?? 1, now);
  if (b.drive && set === 'circuit') {
    const st = driver.step(dt, now, replayAt(driver.st.T));
    sfx.screech(Math.abs(st.beta));
    hud.querySelector('[data-k="v"]').textContent = (st.v * 3.6).toFixed(0);
    hud.querySelector('[data-k="pr"]').textContent = (st.Pr / 1000).toFixed(1);
    hud.querySelector('[data-k="pf"]').textContent = (st.Pf / 1000).toFixed(1);
    hud.querySelector('[data-k="er"]').textContent = st.Er.toFixed(0);
    hud.querySelector('[data-k="ef"]').textContent = st.Ef.toFixed(0);
    hud.querySelector('[data-k="g"]').textContent = st.lat.toFixed(2);
    hud.querySelector('[data-k="b"]').textContent = (Math.abs(st.beta) * 57.3).toFixed(0);
    hud.querySelector('[data-k="u"]').textContent = st.braking ? st.u.toFixed(1) : '—';
    hud.querySelector('[data-b="pr"]').style.transform = `scaleX(${cl(st.Pr / 60000)})`;
    hud.querySelector('[data-b="pf"]').style.transform = `scaleX(${cl(st.Pf / 60000)})`;
    MAT.disc.emissiveIntensity = cl((st.Td - 120) / 300) * 6;
  } else MAT.disc.emissiveIntensity = b.disc ? 2.5 + 2 * Math.sin(now * 3) : 0;
  hud.classList.toggle('on', !!b.drive && set === 'circuit' && !pendingSet);

  // pack: cold pulse or heat creeping across the modules
  machine.drivetrain.cells.forEach((c, k) => {
    if (b.pack === 'heat') { const h = cl(lt / 8 - (k % 6) * .06); c.material.emissive.setRGB(.25 + h * .75, .82 - h * .6, 1 - h * .9); c.material.emissiveIntensity = .4 + h * 1.6; }
    else if (b.pack === 'cold') { c.material.emissive.set(0x3fd0ff); c.material.emissiveIntensity = .5 + .5 * Math.sin(now * 2 + k * .4); }
    else { c.material.emissive.set(0x3fd0ff); c.material.emissiveIntensity = .2; }
  });

  const moving = machine.update(now, dt, (i, p) => { sfx.clank(.8 + p.h * .5); });
  film.uniforms.uCA.value = moving > 4 ? .006 : 0;

  // force arrows grow in one after another
  forces.visible = !!b.forces && set === 'studio';
  FA.forEach((f, k) => { const g = cl((lt - 1 - k * .45) / .8), s = 1 - Math.pow(1 - g, 3), u = f.a.userData; u.shaft.scale.y = Math.max(.001, u.len * s); u.head.position.y = u.len * s; u.head.visible = g > .05;
    const tip = f.a.localToWorld(V(0, u.len * s * .5, 0)).add(V(0, .28, 0)).project(camera); fLabels[k].style.opacity = b.forces && g > .6 ? 1 : 0; fLabels[k].style.transform = `translate(${(tip.x * .5 + .5) * innerWidth}px,${(-tip.y * .5 + .5) * innerHeight}px)`; });

  // tower labels above the leaderboard columns
  towerEls.forEach((el, k) => { const d = b.data || [1, 1, 1, 1, 1, 1]; tmpV.set((k - 2.5) * 1.35, .28 + d[k] * .3 + .35, -.6); machine.root.localToWorld(tmpV); const v = tmpV.project(camera);
    el.style.opacity = b.towers && lt > 3.6 ? 1 : 0; el.style.transform = `translate(${(v.x * .5 + .5) * innerWidth}px,${(-v.y * .5 + .5) * innerHeight}px) translate(-50%,-100%)`; });

  // camera: slow curved flight to the new shot, then a gentle drift
  const s = shots[b.shot](lt);
  if (camFrom && !pendingSet) {
    const k = eio(cl((now - camT0) / 3.8)), lift = camFrom.p.distanceTo(s.p) * .3;
    const mid = camFrom.p.clone().lerp(s.p, .5).addScaledVector(UP, lift).add(camFrom.p.clone().lerp(s.p, .5).setY(0).normalize().multiplyScalar(lift * .6));
    const p = new T.Vector3().copy(camFrom.p).multiplyScalar((1 - k) * (1 - k)).addScaledVector(mid, 2 * k * (1 - k)).addScaledVector(s.p, k * k);
    camera.position.copy(p); camLook.lerpVectors(camFrom.l, s.l, k); camera.fov = camFrom.fov + (s.fov - camFrom.fov) * k;
    if (k >= 1) camFrom = null;
  } else if (!pendingSet) {
    const a = FREEZE != null ? 1 : s.follow ? 1 - Math.exp(-dt * 3) : 1 - Math.exp(-dt * 1.5);
    camera.position.lerp(s.p, a); camLook.lerp(s.l, a); camera.fov += (s.fov - camera.fov) * a;
  }
  camera.updateProjectionMatrix(); camera.lookAt(camLook);

  stage.tick(dt); film.uniforms.uTime.value = now;
  composer.render(); document.documentElement.dataset.frames = (+document.documentElement.dataset.frames || 0) + 1; document.documentElement.dataset.cam = camera.position.toArray().map(v => v.toFixed(1)).join(',') + ' car ' + machine.root.position.toArray().map(v => v.toFixed(1)).join(',') + ' v ' + driver.st.v;
}
function loop() { frame(); requestAnimationFrame(loop); }
requestAnimationFrame(loop);
document.body.classList.add('ready'); if (FREEZE != null) document.body.classList.add('still');
})();
