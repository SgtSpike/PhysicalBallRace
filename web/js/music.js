// Background music: chill electronic tracks, played live by Web Audio.
//
// Nothing is recorded. Each track is a set of chords, a groove and a tempo, and
// the melodies are written fresh every time it comes round. Notes are queued a
// fraction of a second ahead, so a busy frame never makes the beat stumble.

const hz = (n) => 440 * 2 ** ((n - 69) / 12);

// Chords are [bass note, ...pad notes] as MIDI numbers; `pent` is the root of
// the minor pentatonic scale the melodies (and the cup chimes) use.
const TRACKS = [
  { name: 'Slow Orbit', bpm: 100, bars: 2, pent: 62, swing: 0.1, kick: 'x...x...x...x...', bass: 'x..x..x...x.x...', arp: [0, 2, 1, 3, 2, 4, 3, 1],
    chords: [[38, 53, 57, 60, 64], [34, 50, 53, 57, 60], [41, 52, 55, 57, 60], [36, 52, 55, 60, 62]] },
  { name: 'Glass Rain', bpm: 92, bars: 1, pent: 57, swing: 0.16, kick: 'x.....x...x.....', bass: 'x.....x...x...x.', arp: [4, 2, 3, 1, 2, 0, 1, 3],
    chords: [[41, 57, 60, 64, 67], [36, 55, 59, 62, 64], [43, 55, 59, 62, 69], [33, 55, 60, 64, 67]] },
  { name: 'Night Drive', bpm: 108, bars: 2, pent: 64, swing: 0.04, kick: 'x...x...x...x...', bass: '..x...x...x...x.', arp: [0, 1, 2, 3, 4, 3, 2, 1],
    chords: [[36, 55, 59, 62, 64], [38, 54, 57, 62, 64], [40, 55, 59, 62, 66], [35, 54, 57, 62, 66]] },
  { name: 'Warm Current', bpm: 96, bars: 2, pent: 54, swing: 0.14, kick: 'x...x...x...x.x.', bass: 'x...x.x...x.x...', arp: [2, 0, 3, 1, 4, 2, 3, 0],
    chords: [[42, 57, 61, 64, 68], [38, 57, 61, 64, 66], [33, 56, 59, 61, 64], [40, 56, 59, 64, 66]] },
  { name: 'Paper Boats', bpm: 88, bars: 1, pent: 60, swing: 0.18, kick: 'x.....x.x.......', bass: 'x.......x.x.....', arp: [0, 3, 1, 4, 2, 3, 1, 2],
    chords: [[32, 55, 58, 60, 63], [39, 55, 58, 62, 65], [34, 53, 58, 60, 62], [36, 51, 55, 58, 62]] },
  { name: 'After Hours', bpm: 104, bars: 2, pent: 55, swing: 0.08, kick: 'x...x...x...x...', bass: 'x.x...x.x.x...x.', arp: [4, 3, 1, 2, 0, 2, 1, 3],
    chords: [[43, 50, 53, 58, 65], [39, 50, 55, 58, 65], [34, 50, 53, 57, 60], [41, 53, 57, 60, 67]] },
];

// Eight bars each: how loud every part is, and how open the filters are.
const FORM = [
  { pad: 1, arp: 0.5, open: 0.15 },
  { pad: 0.9, arp: 0.8, bass: 0.8, hat: 0.5, open: 0.35 },
  { pad: 0.8, arp: 0.9, bass: 1, kick: 1, hat: 0.8, open: 0.5 },
  { pad: 0.8, arp: 0.8, bass: 1, kick: 1, hat: 1, clap: 1, lead: 0.9, open: 0.7 },
  { pad: 1, arp: 0.35, lead: 0.7, open: 0.3, rise: 1 },
  { pad: 0.8, arp: 1, bass: 1, kick: 1, hat: 1, clap: 1, lead: 1, open: 0.9 },
  { pad: 0.9, arp: 0.9, bass: 0.9, kick: 0.9, hat: 0.7, clap: 0.7, open: 0.55 },
  { pad: 1, arp: 0.5, bass: 0.5, open: 0.2 },
];
const STEPS = 16, BARS = 8, PENT = [0, 3, 5, 7, 10];

export class Music {
  /** Works on a live AudioContext or an OfflineAudioContext. */
  constructor(ctx, dest, random = Math.random) {
    this.ctx = ctx;
    this.random = random;
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };

    // Last stop before the speakers: catches the odd peak so nothing clips.
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -5; limit.knee.value = 3; limit.ratio.value = 20; limit.attack.value = 0.002; limit.release.value = 0.12;
    limit.connect(gain(0.8, dest));
    this.out = gain(0, limit);
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -16; glue.ratio.value = 3; glue.attack.value = 0.01; glue.release.value = 0.2;
    glue.connect(this.out);
    this.drums = gain(1, glue);
    // Everything but the drums dips on each kick, which gives the slow pulse.
    this.pump = gain(1, glue);

    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.#room(2.6);
    this.reverb.connect(gain(0.5, this.pump));
    const beat = ctx.createDelay(1.5), feed = gain(0.38), soft = ctx.createBiquadFilter();
    soft.type = 'lowpass'; soft.frequency.value = 2600;
    beat.connect(soft).connect(feed).connect(beat);
    soft.connect(gain(0.5, this.pump)); soft.connect(gain(0.25, this.reverb));
    this.echo = beat;

    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass'; this.padFilter.Q.value = 0.6; this.padFilter.frequency.value = 500;
    this.padFilter.connect(gain(0.75, this.pump)); this.padFilter.connect(gain(0.45, this.reverb));

    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = random() * 2 - 1;

    this.track = Math.floor(random() * TRACKS.length);
    this.#begin(ctx.currentTime + 0.1);
  }

  /** A soft room: filtered noise dying away, different in each ear. */
  #room(len) {
    const { ctx } = this, n = Math.floor(ctx.sampleRate * len), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let low = 0;
      for (let i = 0; i < n; i++) { low += (this.random() * 2 - 1 - low) * (0.45 - 0.35 * (i / n)); d[i] = low * (1 - i / n) ** 2.6; }
    }
    return b;
  }

  #begin(time) {
    const t = TRACKS[this.track];
    this.step = 0;
    this.time = time;
    this.sixteenth = 15 / t.bpm;
    this.echo.delayTime.setValueAtTime(this.sixteenth * 3, time);
    this.motif = this.#phrase(); this.answer = this.#phrase();
  }

  /** Two bars of melody: [step, position in the scale, length]. */
  #phrase() {
    const r = this.random, notes = [], top = TRACKS[this.track].pent >= 60 ? 8 : 10;
    let at = r() < 0.5 ? 0 : 2, p = 5 + Math.floor(r() * 3);
    while (at < 28) {
      const len = [2, 3, 3, 4, 6, 8][Math.floor(r() * 6)];
      notes.push([at, p, len]);
      at += len + (r() < 0.35 ? 4 : 0);
      p = Math.max(3, Math.min(top, p + [-2, -1, -1, 1, 1, 2][Math.floor(r() * 6)]));
    }
    return notes;
  }

  /** Frequency of the nth note of the current scale, for sounds that should fit. */
  scale(n) { return hz(TRACKS[this.track].pent + 12 * Math.floor(n / 5) + PENT[((n % 5) + 5) % 5]); }

  /** Queue everything that starts before `until` (in context time). */
  schedule(until) {
    // After a pause, pick the beat up again now rather than rushing through it.
    if (this.time < this.ctx.currentTime - 0.05) this.time = this.ctx.currentTime + 0.05;
    while (this.time < until) {
      this.#play(this.step, this.time);
      this.time += this.sixteenth;
      if (++this.step >= FORM.length * BARS * STEPS) {
        this.track = (this.track + 1) % TRACKS.length;
        this.#begin(this.time);
      }
    }
  }

  /** Fade to a volume, 0 to 1. */
  volume(v, secs = 0.8) {
    const g = this.out.gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(v, t, secs / 3);
  }

  #play(step, t0) {
    const tr = TRACKS[this.track], part = Math.floor(step / (BARS * STEPS)), f = FORM[part];
    const bar = Math.floor(step / STEPS) % BARS, s = step % STEPS, six = this.sixteenth;
    const t = t0 + (s % 2 ? six * tr.swing : 0);
    const chord = tr.chords[Math.floor(bar / tr.bars) % tr.chords.length], tones = chord.slice(1);
    const human = 0.85 + this.random() * 0.3;

    if (s === 0 && bar % tr.bars === 0) this.#pad(chord, t, six * STEPS * tr.bars, f, bar);
    if (f.kick && tr.kick[s] === 'x' && !(part === 2 && bar < 1)) this.#kick(t, f.kick);
    if (f.clap && (s === 4 || s === 12)) this.#clap(t, f.clap);
    if (f.hat) {
      if (s % 4 === 2) this.#hat(t, 0.1 * f.hat * human, 0.09);
      else if (this.random() < 0.6) this.#hat(t, 0.028 * f.hat * human, 0.03);
    }
    if (f.bass && tr.bass[s] === 'x') this.#bass(chord[0], t, six * 1.8, f.bass, f.open);
    if (f.arp && (s % 2 === 0 || this.random() < 0.45 * f.arp)) {
      const k = tr.arp[(step >> (part % 2)) % tr.arp.length];
      this.#pluck(tones[k % tones.length] + 12 + (k >= tones.length ? 12 : 0), t, 0.095 * f.arp * human * (s % 4 ? 0.75 : 1), f.open, ((s % 8) - 3.5) / 7);
    }
    if (f.lead) {
      // Call, call, answer, call: enough repeats to feel like a tune.
      const line = [this.motif, this.motif, this.answer, this.motif][bar >> 1], here = (bar % 2) * STEPS + s;
      for (const [at, p, len] of line) if (at === here) this.#lead(this.#fit(p, tones, len), t, len * six, 0.085 * f.lead);
    }
    if (f.rise && bar === 6 && s === 0) this.#rise(t, six * STEPS * 2);
  }

  /** Long notes settle on the chord, short ones may pass through. */
  #fit(p, tones, len) {
    const n = TRACKS[this.track].pent + 12 * Math.floor(p / 5) + PENT[p % 5];
    if (len < 4) return n;
    let best = n, gap = 99;
    for (const c of tones) for (const o of [0, 12, 24]) if (Math.abs(c + o - n) < gap) { gap = Math.abs(c + o - n); best = c + o; }
    return gap <= 3 ? best : n;
  }

  // ---------- instruments ----------

  #voice(type, freq, t, len, to, detune = 0) {
    const o = this.ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = detune;
    o.connect(to); o.start(t); o.stop(t + len);
    return o;
  }
  #env(t, points, ...to) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    for (const [at, v] of points) g.gain.linearRampToValueAtTime(v, t + at);
    for (const d of to) g.connect(d);
    return g;
  }
  #hiss(t, len, type, freq, q, to) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter();
    s.buffer = this.noise; s.loop = true;
    f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    s.connect(f).connect(to);
    s.start(t, this.random() * 0.9); s.stop(t + len);
    return f;
  }

  #pad(chord, t, len, f, bar) {
    const top = 350 + 1500 * f.open * (0.8 + 0.4 * (bar / BARS));
    this.padFilter.frequency.setTargetAtTime(top, t, len / 3);
    // Louder when it carries the section alone, tucked under when there are drums.
    const soft = f.kick ? 0.7 : 1.1;
    const g = this.#env(t, [[Math.min(0.9, len * 0.3), 0.095 * f.pad * soft], [len * 0.85, 0.08 * f.pad * soft], [len + 1, 0]], this.padFilter);
    chord.slice(1).forEach((n) => { this.#voice('sawtooth', hz(n), t, len + 1.1, g, -7); this.#voice('sawtooth', hz(n), t, len + 1.1, g, 7); });
  }
  #kick(t, v) {
    const o = this.#voice('sine', 125, t, 0.34, this.#env(t, [[0.003, 0.38 * v], [0.08, 0.26 * v], [0.32, 0]], this.drums));
    o.frequency.exponentialRampToValueAtTime(46, t + 0.1);
    const p = this.pump.gain;
    p.setValueAtTime(1, t);
    p.linearRampToValueAtTime(1 - 0.5 * v, t + 0.02);
    p.linearRampToValueAtTime(1, t + Math.min(0.34, this.sixteenth * 1.9));
  }
  #clap(t, v) {
    const g = this.#env(t, [[0.002, 0.13 * v], [0.012, 0.04 * v], [0.02, 0.12 * v], [0.16, 0]], this.drums, this.reverb);
    this.#hiss(t, 0.17, 'bandpass', 1500, 0.9, g);
  }
  #hat(t, v, len) { this.#hiss(t, len + 0.01, 'highpass', 7800, 0.5, this.#env(t, [[0.002, v], [len, 0]], this.drums)); }
  #bass(n, t, len, v, open) {
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(260 + 420 * open, t); lp.frequency.exponentialRampToValueAtTime(150, t + len); lp.Q.value = 2;
    lp.connect(this.#env(t, [[0.012, 0.17 * v], [len * 0.7, 0.12 * v], [len, 0]], this.pump));
    this.#voice('sine', hz(n), t, len + 0.02, lp); this.#voice('triangle', hz(n + 12), t, len + 0.02, lp);
  }
  #pluck(n, t, v, open, pan) {
    const lp = this.ctx.createBiquadFilter(), p = this.ctx.createStereoPanner();
    lp.type = 'lowpass'; lp.Q.value = 3;
    lp.frequency.setValueAtTime(900 + 3000 * open, t); lp.frequency.exponentialRampToValueAtTime(420, t + 0.22);
    p.pan.value = pan * 0.6;
    const g = this.#env(t, [[0.004, v], [0.09, v * 0.35], [0.3, 0]], p);
    p.connect(this.pump); p.connect(this.echo);
    lp.connect(g);
    this.#voice('square', hz(n), t, 0.32, lp, 4);
  }
  #lead(n, t, len, v) {
    const g = this.#env(t, [[0.03, v], [Math.max(0.05, len * 0.6), v * 0.7], [len + 0.25, 0]], this.pump, this.echo, this.reverb);
    const o = this.#voice('triangle', hz(n), t, len + 0.3, g);
    this.#voice('sine', hz(n + 12), t, len + 0.3, this.#env(t, [[0.03, 0.2], [len + 0.25, 0]], g));
    if (len > 0.45) {
      const wob = this.ctx.createGain();
      wob.gain.setValueAtTime(0, t); wob.gain.linearRampToValueAtTime(9, t + len);
      wob.connect(o.detune);
      this.#voice('sine', 5.2, t, len + 0.3, wob);
    }
  }
  #rise(t, len) {
    const f = this.#hiss(t, len, 'bandpass', 500, 1.2, this.#env(t, [[len * 0.95, 0.045], [len, 0]], this.pump, this.reverb));
    f.frequency.exponentialRampToValueAtTime(6000, t + len);
  }
}
/** Length of each track in seconds. */
export const trackLength = (i) => (FORM.length * BARS * STEPS * 15) / TRACKS[i].bpm;
