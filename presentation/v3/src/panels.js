// Content panels made of cubes. A v2 plate is drawn into a canvas and mapped across a 48×27 grid of
// cubes; prog 1 = assembled (a flat sheet), 0 = dissected and flung towards the camera.
import * as THREE from 'three';

const GX = 48, GY = 27, CELL = 1 / 3;   // 16 × 9 units

const VS = /* glsl */`
attribute vec2 aCell; attribute vec4 aRnd;
uniform float uProg, uTime; uniform vec2 uGrid; uniform float uCell;
varying vec2 vUv; varying float vFront; varying float vShade;
mat3 rot(vec3 a, float an){ a = normalize(a); float s = sin(an), c = cos(an), o = 1. - c;
  return mat3(o*a.x*a.x+c, o*a.x*a.y+a.z*s, o*a.z*a.x-a.y*s, o*a.x*a.y-a.z*s, o*a.y*a.y+c, o*a.y*a.z+a.x*s, o*a.z*a.x+a.y*s, o*a.y*a.z-a.x*s, o*a.z*a.z+c); }
void main(){
  float d = clamp(uProg * 1.8 - aRnd.w * .8, 0., 1.); float k = 1. - d; k = k * k * (3. - 2. * k);
  vec2 cc = (aCell + .5 - uGrid * .5) * uCell;
  vec3 local = position * uCell * vec3(1., 1., mix(.35, 1., k)) * mix(1., .55 + aRnd.x * .9, k);
  mat3 R = rot(aRnd.xyz - .5 + 1e-3, k * (2.5 + aRnd.y * 7.));
  vec3 p = R * local + vec3(cc, 0.);
  vec3 off = vec3(normalize(cc + 1e-3) * (4. + aRnd.z * 16.), 6. + aRnd.x * 26.);
  off.xy += vec2(sin(aRnd.y * 40. + uTime * .6), cos(aRnd.z * 40. + uTime * .5)) * 2.5 * k;
  p += off * k;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  vUv = (aCell + position.xy + .5) / uGrid;
  vFront = step(.5, normal.z);
  vShade = .45 + .55 * max(0., dot(normalize(R * normal), normalize(vec3(.3, .6, 1.))));
}`;
const FS = /* glsl */`
uniform sampler2D uMap; uniform float uHas;
varying vec2 vUv; varying float vFront; varying float vShade;
void main(){
  vec3 base = vec3(.012, .045, .09);
  vec3 c = uHas > .5 ? texture2D(uMap, vUv).rgb : base;
  vec3 col = vFront > .5 ? c : c * .3 + vec3(.02, .06, .12) * vShade;
  gl_FragColor = vec4(col, 1.);
  #include <colorspace_fragment>
}`;

export class Panels {
  constructor(scene, specs, place) {
    this.specs = specs;
    const geo = new THREE.InstancedBufferGeometry().copy(new THREE.BoxGeometry(1, 1, 1));
    const cell = new Float32Array(GX * GY * 2), rnd = new Float32Array(GX * GY * 4);
    let k = 0;
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++, k++) {
      cell[k * 2] = i; cell[k * 2 + 1] = GY - 1 - j;
      const h = n => { const s = Math.sin((k + 1) * 12.9898 + n * 78.233) * 43758.5453; return s - Math.floor(s); };
      // stagger: assemble from the centre outward with some noise
      const dc = Math.hypot(i / GX - .5, j / GY - .5);
      rnd.set([h(1), h(2), h(3), Math.min(1, dc * 1.2 + h(4) * .35)], k * 4);
    }
    geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 2));
    geo.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 4));
    geo.instanceCount = GX * GY;
    // a few canvases shared by the panels near the camera
    this.slots = Array.from({ length: 4 }, () => { const c = document.createElement('canvas'); c.width = 1600; c.height = 900; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; return { c, ctx: c.getContext('2d'), tex: t, owner: -1 }; });
    this.items = specs.map((sp, i) => {
      const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { uMap: { value: null }, uHas: { value: 0 }, uProg: { value: 0 }, uTime: { value: 0 }, uGrid: { value: new THREE.Vector2(GX, GY) }, uCell: { value: CELL } } });
      const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
      const { pos, out } = place(i); mesh.position.copy(pos); mesh.lookAt(pos.clone().add(out));
      scene.add(mesh); return { mesh, mat, pos, out, slot: null, drawnAt: -1 };
    });
  }
  // camera pose that frames panel i
  pose(i) { const it = this.items[i]; return { p: it.pos.clone().add(it.out.clone().multiplyScalar(12.6)), l: it.pos.clone() }; }
  // prog per panel from the scroll position q (in panel-index units); lt: seconds since the panel became current
  update(q, lt, time, draw) {
    this.items.forEach((it, i) => {
      const st = this.specs[i].st, d = Math.abs(q - st), prog = Math.min(1, Math.max(0, 1 - (d - .08) / .62));
      it.mesh.visible = d < 2.2;
      it.mat.uniforms.uProg.value = prog; it.mat.uniforms.uTime.value = time;
      if (!it.mesh.visible) return;
      if (d < 1.4) {
        if (!it.slot) { const s = this.slots.find(s => s.owner < 0 || Math.abs(q - this.specs[s.owner].st) > 1.5) || this.slots[0]; if (s.owner >= 0) { const o = this.items[s.owner]; o.slot = null; o.mat.uniforms.uHas.value = 0; } s.owner = i; it.slot = s; it.drawnAt = -1; }
        const live = Math.round(q) === st, tt = live ? lt : 30;
        if (live || it.drawnAt < 0) {
          const src = draw(this.specs[i], tt);
          it.slot.ctx.drawImage(src, 0, 0, 1600, 900); it.slot.tex.needsUpdate = true; it.drawnAt = tt;
          it.mat.uniforms.uMap.value = it.slot.tex; it.mat.uniforms.uHas.value = 1;
        }
      }
    });
  }
}
