// Synthesised mechanical sound for the transformations: a low impact when the plates unlock, a
// servo whine while they travel, metallic clanks as each one locks. WebAudio only, no files.
// Browsers start audio after the first key press; `m` mutes.
let ctx = null, master = null, muted = false, lastClank = 0;
function init() {
  if (ctx) return; ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = .55;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 6;
  master.connect(comp).connect(ctx.destination);
}
addEventListener('keydown', init, { once: false });
addEventListener('pointerdown', init, { once: false });
const noise = (dur) => { const b = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ctx.createBufferSource(); s.buffer = b; return s; };
const env = (g, t, a, peak, d) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };

export const sfx = {
  toggle() { muted = !muted; if (master) master.gain.value = muted ? 0 : .55; return muted; },
  // the big one: sub drop + air release, then servos
  transform(dur = 3.4) {
    if (!ctx || muted) return; const t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(32, t + .7); env(g, t, .01, .9, .9); o.connect(g).connect(master); o.start(t); o.stop(t + 1.2);
    const n = noise(.9), f = ctx.createBiquadFilter(), ng = ctx.createGain(); f.type = 'bandpass'; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(500, t + .8); f.Q.value = .7; env(ng, t, .005, .35, .8); n.connect(f).connect(ng).connect(master); n.start(t);
    for (let k = 0; k < 3; k++) {    // servo whine, three motors slightly detuned
      const s = ctx.createOscillator(), sg = ctx.createGain(), lp = ctx.createBiquadFilter(); s.type = 'sawtooth';
      const t0 = t + .35 + k * .18, base = 110 + k * 37;
      s.frequency.setValueAtTime(base, t0); s.frequency.exponentialRampToValueAtTime(base * 3.2, t0 + dur * .45); s.frequency.exponentialRampToValueAtTime(base * 1.4, t0 + dur * .9);
      lp.type = 'lowpass'; lp.frequency.value = 900; sg.gain.setValueAtTime(0, t0); sg.gain.linearRampToValueAtTime(.05, t0 + .2); sg.gain.linearRampToValueAtTime(.04, t0 + dur * .8); sg.gain.linearRampToValueAtTime(0, t0 + dur);
      s.connect(lp).connect(sg).connect(master); s.start(t0); s.stop(t0 + dur + .1);
    }
  },
  clank(pitch = 1) {
    if (!ctx || muted) return; const t = ctx.currentTime; if (t - lastClank < .045) return; lastClank = t;
    const n = noise(.12), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = 1800 * pitch; f.Q.value = 3; env(g, t, .002, .4, .1); n.connect(f).connect(g).connect(master); n.start(t);
    for (const fr of [2100, 3270, 5180]) { const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.value = fr * pitch * (.9 + Math.random() * .2); env(og, t, .001, .06, .18); o.connect(og).connect(master); o.start(t); o.stop(t + .25); }
    const th = ctx.createOscillator(), tg = ctx.createGain(); th.frequency.setValueAtTime(140 * pitch, t); th.frequency.exponentialRampToValueAtTime(55, t + .12); env(tg, t, .002, .5, .14); th.connect(tg).connect(master); th.start(t); th.stop(t + .2);
  },
  // tyre screech for drifts, kept quiet
  screech(level) {
    if (!ctx || muted || level < .05 || Math.random() > .25) return; const t = ctx.currentTime;
    const n = noise(.25), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = 1100 + Math.random() * 500; f.Q.value = 8; env(g, t, .02, .05 * level, .2); n.connect(f).connect(g).connect(master); n.start(t);
  },
};
