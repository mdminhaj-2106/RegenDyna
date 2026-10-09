// Driving on the circuit: the car follows a closed track; in corners the body yaws past the path
// (drift slip angle grows with speed and curvature), rear tyres smoke and mark the asphalt. Braking
// telemetry uses the regen limit (eq. 6) and vehicle parameters from config via window.DECK.
import * as T from 'three';

const D = window.DECK, VE = D.vehicle.vehicle, MO = D.vehicle.motor, LI = D.limits;
const interp = (xs, ys, v) => { if (v <= xs[0]) return ys[0]; for (let i = 1; i < xs.length; i++) if (v <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (v - xs[i - 1]) / (xs[i] - xs[i - 1]); return ys[ys.length - 1]; };
export function regenLimit(vms, soc = .6, Tb = 28) {
  const ww = vms / VE.wheel_radius_m, wm = ww * VE.gear_ratio;
  const motor = Math.min(MO.peak_torque_Nm, MO.peak_power_W / Math.max(wm, 1e-6)) * VE.gear_ratio * VE.driveline_eff;
  const I = LI.i_chg_max_C * LI.q_nom_Ah * interp(LI.f_soc.x, LI.f_soc.y, soc) * interp(LI.f_temp.x, LI.f_temp.y, Tb);
  return interp(LI.f_speed_kmh.x, LI.f_speed_kmh.y, vms * 3.6) * Math.min(motor, LI.v_nom * I / (Math.max(ww, 1e-6) * LI.eta_regen_limit));
}

// rounded-rectangle circuit, 116 m × 76 m, 18 m corners
const PATH = (() => {
  const pts = [], a = 40, b = 20, r = 18;
  for (let i = 0; i < 4; i++) {
    const cx = i === 0 || i === 3 ? a : -a, cz = i < 2 ? b : -b, a0 = [0, Math.PI / 2, Math.PI, Math.PI * 1.5][i];
    for (let k = 0; k <= 16; k++) { const t = a0 + k / 16 * Math.PI / 2; pts.push(new T.Vector3(cx + r * Math.cos(t), 0, cz + r * Math.sin(t))); }
  }
  const c = new T.CatmullRomCurve3(pts, true, 'centripetal'); c.arcLengthDivisions = 3000; return c;
})();
export const TRACK_LEN = PATH.getLength();

export function makeDriver(machine, stage) {
  const wheels = machine.plates.filter(p => p.wheel).map(p => { const o = p.obj.children[0]; return { p, o, q0: o.quaternion.clone(), front: p.home.clone().sub(machine.ctr).dot(machine.fwd) > 0, rear: p.home.clone().sub(machine.ctr).dot(machine.fwd) < 0 }; });
  const fwdYaw = Math.atan2(machine.fwd.x, machine.fwd.z);
  const st = { s: 0, v: 0, yaw: 0, beta: 0, spin: 0, Pr: 0, Pf: 0, Er: 0, Ef: 0, T: 0, braking: false, soc: .62, Td: 30, mode: 'idle', lat: 0, u: 1 };
  const tmp = new T.Vector3();
  function curvature(s) { const L = TRACK_LEN, a = PATH.getTangentAt(((s / L) % 1 + 1) % 1), b = PATH.getTangentAt((((s + 2) / L) % 1 + 1) % 1); return Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z) / 2; }
  return {
    st,
    reset(mode) { Object.assign(st, { s: 0, v: mode === 'drift' ? 16 : 0, beta: 0, Er: 0, Ef: 0, mode, Td: 30, t: 0 }); stage.clearSkids(); },
    // speedAt(t) optional: replay speeds (m/s) and braking flags
    step(dt, now, opt = {}) {
      const m = VE.curb_mass_kg + 150, r = VE.wheel_radius_m;
      let vt, brake = 0;
      if (st.mode === 'drift') vt = 13.5 + 1.5 * Math.sin(now * .3);
      else if (st.mode === 'brake') { const ph = (now % 9); vt = ph < 4.5 ? 31 : 7; }
      else if (st.mode === 'replay' && opt.v) { vt = opt.v; }
      else vt = 0;
      const dv = vt - st.v, acc = dv > 0 ? Math.min(dv / dt, 4.5) : Math.max(dv / dt, -8.5);
      if (acc < -.3) brake = -acc * m;                       // braking force needed at the wheels
      st.v = Math.max(0, st.v + acc * dt); st.s += st.v * dt;
      const Treq = brake * r, lim = regenLimit(st.v, st.soc), u = st.mode === 'replay' && opt.u != null ? opt.u : 1;
      const Trg = Math.min(u * Treq, lim), Tf = Treq - Trg, ww = st.v / r;
      st.Pr = Trg * ww * LI.eta_regen_limit; st.Pf = Tf * ww; st.braking = Treq > 50; st.u = u;
      st.Er += st.Pr * dt / 3600; st.Ef += st.Pf * dt / 3600;
      st.Td += (st.Pf * .9 - (20 + 2 * st.v) * (st.Td - 30)) * dt / 4000;
      st.T += dt;
      // pose on the track
      const L = TRACK_LEN, u01 = ((st.s / L) % 1 + 1) % 1, p = PATH.getPointAt(u01), tg = PATH.getTangentAt(u01);
      const k = curvature(st.s), betaT = st.mode === 'drift' ? Math.sign(k) * Math.min(.6, Math.abs(k) * st.v * 3.2) : 0;
      st.beta += (betaT - st.beta) * Math.min(1, dt * 2.2); st.lat = st.v * st.v * Math.abs(k) / 9.81;
      st.yaw = Math.atan2(tg.x, tg.z) + st.beta;
      machine.root.position.set(p.x, 0, p.z); machine.root.rotation.set(0, st.yaw - fwdYaw, 0);
      st.spin += st.v / .34 * dt * (st.mode === 'drift' ? 1.6 : 1);
      wheels.forEach(w => { const steer = w.front ? (-st.beta * .9 + k * 2) : 0; w.o.quaternion.copy(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), steer)).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), st.spin)).multiply(w.q0); });
      // smoke and skids from the rear tyres while sliding, discs glow with friction heat
      if (Math.abs(st.beta) > .14 || (st.mode === 'brake' && st.Pf > 4000)) wheels.filter(w => w.rear || st.mode === 'brake').forEach(w => {
        w.p.obj.getWorldPosition(tmp); tmp.y = .25;
        if (Math.random() < .9) stage.puff(tmp.clone().add(new T.Vector3((Math.random() - .5) * .4, 0, (Math.random() - .5) * .4)), new T.Vector3(-tg.x * 2 + (Math.random() - .5), .4 + Math.random() * .5, -tg.z * 2 + (Math.random() - .5)));
        tmp.y = 0; stage.skid(tmp, st.yaw);
      });
      return st;
    },
  };
}
