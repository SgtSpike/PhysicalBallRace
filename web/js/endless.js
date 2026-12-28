// Keeps Endless mode supplied: asks the worker for levels ahead of time, and
// remembers the next few between visits so the game can start straight away.
import { normalizeLevel } from './level.js';

const KEY = 'ballrace.endless', AHEAD = 3, KEEP = 30;

export const endless = {
  levels: new Map(), // level number -> level
  building: null, // the number the worker is busy with
  at: 1,
  failed: false,

  /** The level with this number, or null while it is still being built. */
  get(n) {
    if (n !== this.at) { this.at = n; this.tidy(); }
    this.build();
    return this.levels.get(n) || null;
  },

  /** Start on the nearest missing level. One at a time, so a jump to another number is not stuck behind old work. */
  build() {
    if (this.building !== null || this.failed) return;
    let n = this.at;
    while (this.levels.has(n)) if (++n > this.at + AHEAD) return;
    if (!this.worker) {
      this.worker = new Worker(new URL('./gen/worker.js', import.meta.url), { type: 'module' });
      this.worker.onmessage = ({ data }) => {
        this.building = null;
        this.levels.set(data.n, normalizeLevel(data.level));
        this.store();
        this.build();
      };
      this.worker.onerror = (e) => { console.error('Endless levels stopped:', e.message); this.failed = true; };
    }
    this.building = n;
    this.worker.postMessage(n);
  },

  /** Forget levels far from the current one, so a month of play stays small. */
  tidy() {
    for (const n of this.levels.keys()) if (n < this.at - KEEP || n > this.at + KEEP) this.levels.delete(n);
  },

  /** Levels already seen, newest first. */
  recent() { return [...this.levels.keys()].filter((n) => n <= this.at).sort((a, b) => b - a); },

  store() {
    const next = [...this.levels].filter(([n]) => n >= this.at && n <= this.at + AHEAD);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage full: they get built again next time */ }
  },
  load() {
    try { for (const [n, level] of JSON.parse(localStorage.getItem(KEY)) || []) this.levels.set(n, normalizeLevel(level)); } catch { this.levels.clear(); }
  },
};
endless.load();
