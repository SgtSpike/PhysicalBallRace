// Small synthesised sounds: glass on wood, cup chimes, elimination, fanfare.

let ctx = null, out = null, noise = null, budget = 0;
export const sound = {
  on: localStorage.getItem('ballrace.sound') !== 'off',
  toggle() {
    this.on = !this.on;
    localStorage.setItem('ballrace.sound', this.on ? 'on' : 'off');
    if (this.on) unlock();
    return this.on;
  },
};

export function unlock() {
  if (!sound.on) return;
  if (!ctx) {
    ctx = new AudioContext();
    const comp = ctx.createDynamicsCompressor();
    out = ctx.createGain();
    out.gain.value = 0.5;
    out.connect(comp).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.05, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 4;
  }
  if (ctx.state === 'suspended') ctx.resume();
}

const ready = () => sound.on && ctx && ctx.state === 'running';
/** Call once a frame: caps how many impact sounds can start. */
export function tickAudio(dt) { budget = Math.min(4, budget + dt * 45); }

function tone(freq, vol, len, { type = 'sine', at = 0, to = freq, pan = 0 } = {}) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to !== freq) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  p.pan.value = pan;
  o.connect(g).connect(p).connect(out);
  o.start(t); o.stop(t + len);
}

export function playHit(speed, pan, glass) {
  if (!ready() || budget < 1) return;
  budget--;
  const v = Math.min(1, speed / 700) ** 1.5 * 0.22;
  if (v < 0.006) return;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
  s.buffer = noise;
  s.playbackRate.value = 0.8 + Math.random() * 0.5;
  f.type = 'bandpass'; f.Q.value = 5;
  f.frequency.value = (glass ? 3400 : 1150) * (0.85 + Math.random() * 0.4);
  g.gain.value = v * 4; p.pan.value = pan;
  s.connect(f).connect(g).connect(p).connect(out);
  s.start();
}
export const playKick = (pan) => { if (ready() && budget >= 1) { budget--; tone(190, 0.22, 0.16, { type: 'triangle', to: 420, pan }); } };
export const playWarp = (pan) => { if (ready()) tone(300, 0.08, 0.3, { to: 1100, pan }); };
export function playCup(score, extra, pan) {
  if (!ready()) return;
  if (extra) { tone(660, 0.1, 0.25, { pan }); tone(990, 0.1, 0.3, { at: 0.07, pan }); return; }
  const f = 330 * 2 ** (Math.min(4, Math.log2(1 + score)) / 3);
  tone(f, 0.05 + Math.min(0.1, score / 200), 0.22, { type: 'triangle', pan });
  if (score >= 20) tone(f * 1.5, 0.09, 0.45, { at: 0.06, type: 'triangle', pan });
}
export const playOut = () => { if (ready()) [392, 330, 262, 196].forEach((f, i) => tone(f, 0.16, 0.32, { at: i * 0.13, type: 'triangle' })); };
export const playWin = () => { if (ready()) [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.17, 0.6, { at: i * 0.12, type: 'triangle' })); };
