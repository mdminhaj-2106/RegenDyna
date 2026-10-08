// The EV and its longitudinal dynamics. Every parameter comes from config/vehicle.json and
// config/limits.json (window.DECK); the regen limit is eq. 6 from python/regen/limits.py.
import * as THREE from 'three';

const D = window.DECK, VE = D.vehicle.vehicle, MO = D.vehicle.motor, BA = D.vehicle.battery, LI = D.limits;
const interp = (xs, ys, v) => { if (v <= xs[0]) return ys[0]; for (let i = 1; i < xs.length; i++) if (v <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (v - xs[i - 1]) / (xs[i] - xs[i - 1]); return ys[ys.length - 1]; };

// ------------------------------------------------------------------ physics
export class Sim {
  constructor() { this.L = 12000; this.grade = .07; this.reset(); }
  reset(policy = 'regen') {
    // test case T3: ghat descent, 30 °C, SOC 0.85
    Object.assign(this, { policy, s: 0, v: 30 / 3.6, soc: .85, Tb: 30, Tamb: 30, Td: 30, Erec: 0, Efric: 0, Pr: 0, Pf: 0, Treq: 0, Trg: 0, lim: 0, t: 0 });
  }
  regenLimit(vms) {           // wheel-side N·m
    const ww = vms / VE.wheel_radius_m, wm = ww * VE.gear_ratio;
    const motor = Math.min(MO.peak_torque_Nm, MO.peak_power_W / Math.max(wm, 1e-6)) * VE.gear_ratio * VE.driveline_eff;
    const I = LI.i_chg_max_C * LI.q_nom_Ah * interp(LI.f_soc.x, LI.f_soc.y, this.soc) * interp(LI.f_temp.x, LI.f_temp.y, this.Tb);
    const batt = LI.v_nom * I / (Math.max(ww, 1e-6) * LI.eta_regen_limit);
    return interp(LI.f_speed_kmh.x, LI.f_speed_kmh.y, vms * 3.6) * Math.min(motor, batt);
  }
  step(dt) {
    if (this.s >= this.L) { this.Pr = this.Pf = 0; return; }
    const m = VE.curb_mass_kg + 150, g = VE.g_m_s2, th = Math.atan(this.grade), r = VE.wheel_radius_m, v = this.v;
    const Fd = .5 * VE.air_density_kg_m3 * VE.cd * VE.frontal_area_m2 * v * v, Fr = VE.crr * m * g * Math.cos(th), Fg = m * g * Math.sin(th);
    const vt = 50 / 3.6;      // the driver holds 50 km/h on the descent
    const Fneed = Fg - Fd - Fr + m * .6 * (v - vt);
    let Fb = 0, Ftr = 0;
    if (Fneed > 0) Fb = Fneed; else Ftr = Math.min(-Fneed, 3000);
    this.Treq = Fb * r; this.lim = this.regenLimit(v);
    const u = this.policy === 'regen' ? 1 : 0;
    this.Trg = Math.min(u * this.Treq, this.lim);
    const Tf = this.Treq - this.Trg;
    const ww = v / r;
    this.Pr = this.Trg * ww * LI.eta_regen_limit;          // into the battery, W
    this.Pf = Tf * ww;                                      // into the discs, W
    const I = this.Pr / LI.v_nom;
    const R0 = BA.R0_25C_ohm * interp(BA.R0_temp_factor.x_C, BA.R0_temp_factor.y, this.Tb);
    this.soc += I * dt / (3600 * BA.q_nom_Ah);
    this.Tb += (I * I * R0 - BA.hA_W_per_K * (this.Tb - this.Tamb)) * dt / BA.C_th_J_per_K;
    this.Td += (this.Pf * .95 - (20 + 2.2 * v) * (this.Td - this.Tamb)) * dt / (4 * 7 * 460);   // 4 discs, 7 kg steel each
    this.Erec += this.Pr * dt / 3600; this.Efric += this.Pf * dt / 3600;
    const a = (Ftr - Fb + Fg - Fd - Fr) / m;
    this.v = Math.max(0, v + a * dt); this.s += this.v * dt; this.t += dt;
  }
}

// ------------------------------------------------------------------ model
const PROFILE = [[-385, -58], [-385, -132], [-372, -160], [-335, -168], [-205, -182], [-140, -246], [-40, -258], [105, -258], [185, -252], [262, -186], [362, -168], [402, -150], [408, -118], [408, -58]];
export function makeCar() {
  const k = 4.4 / 793, car = new THREE.Group(), body = new THREE.Group(); car.add(body);
  const sh = new THREE.Shape(); PROFILE.forEach(([x, y], i) => { const X = x * k, Y = -y * k; i ? sh.lineTo(X, Y) : sh.moveTo(X, Y); });
  // wheel arches
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 1.7, bevelEnabled: true, bevelThickness: .08, bevelSize: .06, bevelSegments: 3 });
  geo.translate(0, 0, -.85);
  const paint = new THREE.MeshPhysicalMaterial({ color: 0x2f5fd0, roughness: .3, metalness: .45, clearcoat: 1, clearcoatRoughness: .12 });
  const shell = new THREE.Mesh(geo, paint); shell.castShadow = true; body.add(shell);
  // glasshouse
  const gs = new THREE.Shape(); [[-178, -184], [-118, -232], [-36, -238], [95, -238], [150, -234], [212, -186]].forEach(([x, y], i) => i ? gs.lineTo(x * k, -y * k) : gs.moveTo(x * k, -y * k));
  const gg = new THREE.ExtrudeGeometry(gs, { depth: 1.76, bevelEnabled: false }); gg.translate(0, .01, -.88);
  body.add(new THREE.Mesh(gg, new THREE.MeshPhysicalMaterial({ color: 0x0b1626, roughness: .05, metalness: .2, clearcoat: 1 })));
  // lights
  const head = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeaf4ff, emissiveIntensity: 3 });
  const tail = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff2a2a, emissiveIntensity: 1 });
  for (const z of [-.6, .6]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(.06, .1, .38), head); h.position.set(408 * k + .04, 112 * k, z); body.add(h);
    const t = new THREE.Mesh(new THREE.BoxGeometry(.06, .1, .42), tail); t.position.set(-385 * k - .04, 125 * k, z); body.add(t);
  }
  const beam = new THREE.SpotLight(0xdfeaff, 60, 45, .45, .5, 1.6); beam.position.set(2.2, .6, 0); beam.target.position.set(12, -1, 0); body.add(beam, beam.target);
  // regen glow strip under the floor (the pack)
  const packMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0 });
  const packGlow = new THREE.Mesh(new THREE.BoxGeometry(3.2, .05, 1.5), packMat); packGlow.position.y = .14; body.add(packGlow);
  // wheels with discs that glow with temperature
  const wheels = [], discMats = [];
  const tyre = new THREE.CylinderGeometry(.34, .34, .26, 28); tyre.rotateX(Math.PI / 2);
  const rim = new THREE.CylinderGeometry(.22, .22, .27, 10); rim.rotateX(Math.PI / 2);
  const disc = new THREE.CylinderGeometry(.18, .18, .03, 24); disc.rotateX(Math.PI / 2);
  for (const [x, z] of [[-248, -1], [-248, 1], [248, -1], [248, 1]]) {
    const w = new THREE.Group(); w.position.set(x * k, .34, z * .82);
    const ty = new THREE.Mesh(tyre, new THREE.MeshStandardMaterial({ color: 0x121418, roughness: .9 })); ty.castShadow = true;
    const ri = new THREE.Mesh(rim, new THREE.MeshStandardMaterial({ color: 0x8a96a8, metalness: .8, roughness: .3 }));
    const spin = new THREE.Group(); spin.add(ty, ri);
    for (let i = 0; i < 5; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(.04, .2, .28), new THREE.MeshStandardMaterial({ color: 0x2a3140 })); sp.rotation.z = i * 1.2566; sp.position.set(Math.sin(i * 1.2566) * .1, Math.cos(i * 1.2566) * .1, 0); spin.add(sp); }
    const dm = new THREE.MeshStandardMaterial({ color: 0x555b66, metalness: .6, roughness: .4, emissive: 0xff2a10, emissiveIntensity: 0 }); discMats.push(dm);
    const dd = new THREE.Mesh(disc, dm); dd.position.z = -.14 * z; w.add(spin, dd); body.add(w); wheels.push(spin);
  }
  // energy sparks flowing from the wheels into the pack
  const N = 60, pp = new Float32Array(N * 3), pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const sparks = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffd23f, size: .12, transparent: true, opacity: 0 })); body.add(sparks);
  return {
    group: car,
    update(sim, t) {
      const roll = sim.s / .34; wheels.forEach(w => { w.rotation.z = -roll; });
      const heat = Math.min(1, Math.max(0, (sim.Td - 120) / 330));
      discMats.forEach(m => { m.emissiveIntensity = heat * 6; });
      tail.emissiveIntensity = sim.Treq > 50 ? 4 : 1;
      const pr = Math.min(1, sim.Pr / 15000); packMat.opacity = .25 + pr * .75; sparks.material.opacity = pr;
      for (let i = 0; i < N; i++) { const wi = i % 4, u = ((t * 1.4 + i / N) % 1), [wx, wz] = [[-1.38, -.82], [-1.38, .82], [1.38, -.82], [1.38, .82]][wi];
        pp[i * 3] = wx * (1 - u); pp[i * 3 + 1] = .34 - u * .2; pp[i * 3 + 2] = wz * (1 - u); }
      pg.attributes.position.needsUpdate = true;
    },
  };
}
