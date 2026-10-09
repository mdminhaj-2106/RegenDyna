// Two sets. STUDIO: black mirror floor, overhead light strips that power on, rect area lights on the
// paint, room-environment reflections. CIRCUIT: the CC0 track photo projected onto ground and sky,
// a shadow catcher, tyre smoke and skid marks.
import * as T from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { GroundedSkybox } from 'three/examples/jsm/objects/GroundedSkybox.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import trackBytes from '../assets/track.hdr';

export function makeStage(renderer, scene) {
  RectAreaLightUniformsLib.init();
  const pmrem = new T.PMREMGenerator(renderer);
  const room = new RoomEnvironment(); const studioEnv = pmrem.fromScene(room, .03).texture; room.dispose();
  const hdr = new RGBELoader().parse(trackBytes.buffer);
  const tex = new T.DataTexture(hdr.data, hdr.width, hdr.height, T.RGBAFormat, T.HalfFloatType);
  Object.assign(tex, { mapping: T.EquirectangularReflectionMapping, colorSpace: T.LinearSRGBColorSpace, flipY: true, minFilter: T.LinearFilter, magFilter: T.LinearFilter, needsUpdate: true });
  const trackEnv = pmrem.fromEquirectangular(tex).texture; pmrem.dispose();

  // ---------------------------------------------------------------- studio
  const studio = new T.Group(); scene.add(studio);
  const mirror = new Reflector(new T.CircleGeometry(40, 64), { textureWidth: 1024, textureHeight: 1024, color: 0x3a3f45 });
  mirror.rotation.x = -Math.PI / 2; studio.add(mirror);
  const veil = new T.Mesh(new T.CircleGeometry(40, 64), new T.MeshStandardMaterial({ color: 0x010102, roughness: .22, metalness: .1, transparent: true, opacity: .93 }));
  veil.rotation.x = -Math.PI / 2; veil.position.y = .002; veil.receiveShadow = true; studio.add(veil);
  const strips = [], rects = [];
  for (let i = 0; i < 5; i++) {
    const z = -4 + i * 2;
    const m = new T.Mesh(new T.BoxGeometry(7, .04, .22), new T.MeshBasicMaterial({ color: 0xffffff })); m.position.set(0, 5.2, z); studio.add(m); strips.push(m);
    const r = new T.RectAreaLight(0xe8eef7, 0, 7, .5); r.position.set(0, 5.15, z); r.lookAt(0, 0, z); studio.add(r); rects.push(r);
  }
  const key = new T.SpotLight(0xffffff, 0, 30, .42, .7, 1.2); key.position.set(4, 8, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0002; studio.add(key, key.target);
  const rimL = new T.SpotLight(0x8fd4ff, 0, 25, .5, .8, 1.5); rimL.position.set(-7, 2.4, -5); studio.add(rimL, rimL.target);
  const rimR = new T.SpotLight(0xffffff, 0, 25, .5, .8, 1.5); rimR.position.set(7, 2.4, -5); studio.add(rimR, rimR.target);

  // ---------------------------------------------------------------- circuit
  const circuit = new T.Group(); scene.add(circuit); circuit.visible = false;
  const sky = new GroundedSkybox(tex, 3.2, 90); sky.position.y = 3.2 - .01; circuit.add(sky);
  const catcher = new T.Mesh(new T.PlaneGeometry(200, 200), new T.ShadowMaterial({ opacity: .55 })); catcher.rotation.x = -Math.PI / 2; catcher.position.y = .005; catcher.receiveShadow = true; circuit.add(catcher);
  const sun = new T.DirectionalLight(0xfff1dc, 2.4); sun.position.set(30, 40, 18); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 120 }); circuit.add(sun, sun.target);

  // tyre smoke: soft sprites, pooled
  const sc = document.createElement('canvas'); sc.width = sc.height = 128; const sx = sc.getContext('2d');
  const gr = sx.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(235,238,242,.55)'); gr.addColorStop(.5, 'rgba(220,224,230,.22)'); gr.addColorStop(1, 'rgba(220,224,230,0)');
  sx.fillStyle = gr; sx.fillRect(0, 0, 128, 128);
  const smokeTex = new T.CanvasTexture(sc), SM = 260, smoke = [];
  for (let i = 0; i < SM; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; circuit.add(s); smoke.push({ s, life: 0, v: new T.Vector3() }); }
  let smI = 0;
  // skid marks: a ring buffer of thin dark quads
  const SK = 900, skG = new T.PlaneGeometry(.22, .5); skG.rotateX(-Math.PI / 2);
  const skids = new T.InstancedMesh(skG, new T.MeshBasicMaterial({ color: 0x0a0a0a, transparent: true, opacity: .22, depthWrite: false }), SK); skids.count = 0; skids.position.y = .012; circuit.add(skids); let skI = 0;

  const api = {
    studioEnv, trackEnv, studio, circuit, strips, rects,
    set(which) {
      const s = which === 'studio'; studio.visible = s; circuit.visible = !s;
      scene.environment = s ? studioEnv : trackEnv; scene.background = s ? new T.Color(0x030405) : null;
      scene.fog = s ? new T.FogExp2(0x030405, .045) : null;
    },
    // studio light rig level 0..1, with the strips powering on one after another
    lights(k, t) {
      strips.forEach((m, i) => { const on = Math.min(1, Math.max(0, k * 6 - i * .9)); const fl = on > 0 && on < 1 ? (Math.sin(t * 60 + i) > 0 ? 1 : .2) : 1; m.material.color.setScalar(on * fl * 1.7); rects[i].intensity = on * 2; });
      key.intensity = k * 55; rimL.intensity = k * 90; rimR.intensity = k * 70;
    },
    puff(at, vel) { const p = smoke[smI++ % SM]; p.s.position.copy(at); p.v.copy(vel); p.life = 1; p.s.visible = true; p.s.scale.setScalar(.6); },
    skid(at, yaw) { const m = new T.Matrix4().compose(at, new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw), new T.Vector3(1, 1, 1)); skids.setMatrixAt(skI++ % SK, m); skids.count = Math.min(SK, skI); skids.instanceMatrix.needsUpdate = true; },
    clearSkids() { skI = 0; skids.count = 0; smoke.forEach(p => { p.life = 0; p.s.visible = false; }); },
    tick(dt) {
      smoke.forEach(p => { if (p.life <= 0) return; p.life -= dt * .32; p.s.position.addScaledVector(p.v, dt); p.v.multiplyScalar(1 - dt * .8); p.v.y += dt * .25; p.s.scale.setScalar(.6 + (1 - p.life) * 5.5); p.s.material.opacity = Math.max(0, p.life) * .55; if (p.life <= 0) p.s.visible = false; });
    },
  };
  return api;
}
