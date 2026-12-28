// Race rules: who scores, who is out, when the next level starts.
// Also DOM-free, so whole tournaments can be simulated in tests.

import { World } from './physics.js';

// `key` matches the names used in wins.json by the original game.
const BASE = [
  ['Red', '#d92d2f'], ['Blue', '#2459d6'], ['Green', '#1f9a48'], ['Yellow', '#f2bd12'],
  ['Purple', '#8433bd'], ['Orange', '#f0761b'], ['Cyan', '#14abb8'], ['Pink', '#ec5f9f'],
];
export const MARBLES = [
  ...BASE.map(([n, color]) => ({ key: n, name: n, color, style: 'plain' })),
  ...BASE.map(([n, color]) => ({ key: `S.${n}`, name: `Sparkle ${n}`, color, style: 'sparkle' })),
  { key: 'Rainbow', name: 'Rainbow', color: '#ff4d4d', style: 'rainbow' },
  { key: 'B&W', name: 'Black & White', color: '#8b8b8b', style: 'bw' },
];

const INTRO = 1.6, OUT = 3.4, PODIUM = 14;

export class Race {
  /**
   * @param getLevel (index) => level, or null if it is not ready yet
   * @param count how many levels the playlist holds, Infinity for no end
   * @param start the level the first race begins on
   */
  constructor(getLevel, count, { seed, start = 0 } = {}) {
    this.getLevel = getLevel;
    this.count = count;
    this.seed = seed;
    this.events = [];
    this.#newRace(start);
  }

  /** Everyone back in, scores at zero, from the level given. */
  #newRace(index) {
    this.start = index;
    this.scores = MARBLES.map(() => 0);
    this.outOrder = [];
    this.round = 0;
    this.winner = null;
    this.#begin(index);
  }

  /** Run this race again from the level it began on. */
  restart() { this.#newRace(this.start); }
  /** After a win: the list carries on where it was, with every marble back in. */
  next() { this.#newRace(this.levelIndex + 1); }

  isOut(t) { return this.outOrder.includes(t); }
  get active() { return MARBLES.map((_, i) => i).filter((i) => !this.isOut(i)); }

  /** Everyone still in, best first, then the eliminated, most recent first. */
  get standings() {
    return [...this.active.sort((a, b) => this.scores[b] - this.scores[a] || a - b), ...[...this.outOrder].reverse()];
  }

  #begin(index) {
    this.levelIndex = this.count === Infinity ? Math.max(0, index) : ((index % this.count) + this.count) % this.count;
    const level = this.getLevel(this.levelIndex);
    if (!level) {
      // Still being built: step() tries again until it turns up.
      if (this.phase !== 'wait') this.events.push({ kind: 'wait' });
      this.phase = 'wait';
      return;
    }
    this.level = level;
    this.world = new World(this.level, this.seed === undefined ? undefined : this.seed + this.round);
    this.cupHits = this.level.cups.map(() => 0);
    this.queue = [];
    this.gap = 0;
    this.phase = 'intro';
    this.clock = 0;
    this.roundClock = 0;
    // Keep the board busy as the field shrinks: late rounds start with
    // several marbles per colour instead of one.
    const per = Math.max(1, Math.round(26 / this.active.length));
    for (let i = 0; i < per; i++) this.#wave();
    this.events.push({ kind: 'level', index: this.levelIndex });
  }

  #wave() {
    const a = this.active;
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.world.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    for (const t of a) if (this.onBoard < this.level.ballLimit) this.queue.push(t);
  }

  get onBoard() { return this.world.balls.length + this.queue.length; }
  /** 0..1, how close the next elimination is. */
  get progress() {
    return Math.min(1, Math.max(this.roundClock / this.level.roundTime, this.onBoard / this.level.ballLimit));
  }

  addWave() { if (this.phase === 'run') this.#wave(); }
  drop(type, x) {
    if (this.phase === 'run' && !this.isOut(type) && this.onBoard < this.level.ballLimit) this.world.addBall(type, x);
  }
  skip() {
    if (this.phase === 'over') this.next();
    else if (this.phase !== 'out' && this.phase !== 'wait') this.goTo(this.levelIndex + 1);
  }
  goTo(index) {
    if (this.winner !== null) this.#newRace(index);
    else { this.round++; this.#begin(index); }
  }

  step(dt) {
    if (this.phase === 'wait') { this.#begin(this.levelIndex); return; }
    this.clock += dt;
    if (this.phase === 'intro' && this.clock > INTRO) { this.phase = 'run'; this.clock = 0; }
    if (this.phase === 'out' && this.clock > OUT) { this.round++; this.#begin(this.levelIndex + 1); return; }
    if (this.phase === 'over' && this.clock > PODIUM) { this.next(); return; }
    if (this.phase === 'intro') return;

    if (this.phase === 'run') {
      this.roundClock += dt;
      this.gap -= dt;
      while (this.queue.length && this.gap <= 0) {
        this.world.addBall(this.queue.shift());
        this.gap += 0.09;
      }
      if (this.gap < 0) this.gap = 0;
    }

    this.world.step(dt);
    const scoring = this.phase === 'run';
    for (const e of this.world.drainEvents()) {
      if (e.kind === 'cup') {
        const c = this.level.cups[e.cup];
        e.extra = c.kind === 'extra';
        e.score = c.score;
        e.counted = scoring && !this.isOut(e.type);
        if (e.counted) {
          this.cupHits[e.cup]++;
          this.scores[e.type] += c.score;
          this.queue.push(e.type);
          if (e.extra) this.queue.push(e.type);
        }
      } else if (e.kind === 'rescue' && scoring) this.queue.push(e.type);
      this.events.push(e);
    }

    if (scoring && (this.onBoard >= this.level.ballLimit || this.roundClock >= this.level.roundTime)) this.#eliminate();
  }

  #eliminate() {
    const a = this.active;
    // Lowest score goes. Ties are broken at random so list order never decides.
    const low = Math.min(...a.map((i) => this.scores[i]));
    const tied = a.filter((i) => this.scores[i] === low);
    const loser = tied[Math.floor(this.world.random() * tied.length)];
    const spots = this.world.balls.filter((b) => b.type === loser).map((b) => [b.x, b.y]);
    this.world.removeType(loser);
    this.queue = [];
    this.outOrder.push(loser);
    this.lastOut = loser;
    this.clock = 0;
    this.phase = 'out';
    this.events.push({ kind: 'out', type: loser, place: a.length, spots });
    if (a.length === 2) {
      this.winner = this.active[0];
      this.phase = 'over';
      this.events.push({ kind: 'win', type: this.winner });
    }
  }

  drainEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }
}
