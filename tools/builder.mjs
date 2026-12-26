// Building blocks for the level recipes. Coordinates are board units, y down.
import { PIECES, mirrorPiece, round1, sliderPhase, curvePoints } from '../web/js/level.js';

const TAU = Math.PI * 2;

// Outlines in a -1..1 box. Anything a marble could sit in is either sloped or
// listed under NOTCH, where a bumper goes to throw it back out.
const dome = (n, y = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI + (Math.PI * i) / n; return [Math.cos(a), y + Math.sin(a) * (1 + y)]; });
export const SHAPES = {
  diamond: [[0, -1], [1, 0], [0, 1], [-1, 0]],
  hex: [[0, -1], [1, -0.5], [1, 0.5], [0, 1], [-1, 0.5], [-1, -0.5]],
  lantern: [[0, -1], [0.62, -0.72], [1, -0.1], [0.75, 0.6], [0.3, 0.9], [0, 1], [-0.3, 0.9], [-0.75, 0.6], [-1, -0.1], [-0.62, -0.72]],
  kite: [[0, -1], [1, -0.25], [0, 1], [-1, -0.25]],
  star: [[0, -1], [0.3, -0.3], [1, 0], [0.3, 0.3], [0, 1], [-0.3, 0.3], [-1, 0], [-0.3, -0.3]],
  gem: [[0, -1], [0.62, -0.7], [1, -0.25], [0, 1], [-1, -0.25], [-0.62, -0.7]],
  tree: [[0, -1], [0.5, -0.35], [0.32, -0.32], [0.75, 0.25], [0.5, 0.28], [1, 0.8], [0.18, 0.8], [0.18, 1], [-0.18, 1], [-0.18, 0.8], [-1, 0.8], [-0.5, 0.28], [-0.75, 0.25], [-0.32, -0.32], [-0.5, -0.35]],
  acorn: [[0, -1], [0.55, -0.82], [0.95, -0.45], [1, -0.15], [0.8, -0.1], [0.7, 0.4], [0.35, 0.85], [0, 1], [-0.35, 0.85], [-0.7, 0.4], [-0.8, -0.1], [-1, -0.15], [-0.95, -0.45], [-0.55, -0.82]],
  drop: [[0, -1], [0.45, -0.2], [0.85, 0.3], [0.8, 0.7], [0.45, 0.95], [0, 1], [-0.45, 0.95], [-0.8, 0.7], [-0.85, 0.3], [-0.45, -0.2]],
  spade: [[0, -1], [0.45, -0.45], [0.95, 0.05], [0.9, 0.45], [0.5, 0.6], [0.14, 0.42], [0.35, 1], [-0.35, 1], [-0.14, 0.42], [-0.5, 0.6], [-0.9, 0.45], [-0.95, 0.05], [-0.45, -0.45]],
  heart: [[0, -0.42], [0.22, -0.82], [0.55, -0.95], [0.9, -0.7], [1, -0.3], [0.7, 0.3], [0, 1], [-0.7, 0.3], [-1, -0.3], [-0.9, -0.7], [-0.55, -0.95], [-0.22, -0.82]],
  crown: [[0, -1], [0.36, -0.42], [0.88, -0.8], [0.95, 0.7], [0.5, 0.95], [-0.5, 0.95], [-0.95, 0.7], [-0.88, -0.8], [-0.36, -0.42]],
  rocket: [[0, -1], [0.28, -0.66], [0.4, -0.2], [0.4, 0.25], [0.95, 0.75], [0.9, 1], [0.35, 0.72], [0, 0.95], [-0.35, 0.72], [-0.9, 1], [-0.95, 0.75], [-0.4, 0.25], [-0.4, -0.2], [-0.28, -0.66]],
  turtle: [[-0.05, -0.75], [0.3, -0.62], [0.55, -0.3], [0.66, 0.08], [0.98, 0.22], [0.9, 0.46], [0.62, 0.42], [0.55, 0.8], [0.3, 0.8], [0.22, 0.5], [-0.35, 0.5], [-0.42, 0.8], [-0.68, 0.8], [-0.72, 0.42], [-1, 0.5], [-0.76, 0.1], [-0.65, -0.3], [-0.4, -0.62]],
  bolt: [[0.35, -1], [0.75, -0.9], [0.32, -0.22], [0.95, -0.05], [-0.4, 1], [-0.02, 0.18], [-0.75, 0.0]],
  mushroom: [...dome(10, 0.12), [0.32, 0.26], [0.42, 0.92], [0, 1], [-0.42, 0.92], [-0.32, 0.26]],
  ghost: [...dome(8, -0.2), [1, 0.85], [0.66, 0.68], [0.33, 1], [0, 0.72], [-0.33, 1], [-0.66, 0.68], [-1, 0.85]],
  bell: [[0, -1], [0.3, -0.85], [0.52, -0.5], [0.62, 0.2], [1, 0.62], [0.95, 0.75], [0.22, 0.78], [0, 1], [-0.22, 0.78], [-0.95, 0.75], [-1, 0.62], [-0.62, 0.2], [-0.52, -0.5], [-0.3, -0.85]],
  cone: [...dome(8, -0.35), [0.85, -0.1], [0, 1], [-0.85, -0.1]],
  house: [[0, -1], [1, -0.1], [0.78, 0], [0.78, 0.9], [-0.78, 0.9], [-0.78, 0], [-1, -0.1]],
};
const NOTCH = { heart: [[0, -0.6, 0.38]] };

const clone = (p) => JSON.parse(JSON.stringify(p));

export class Builder {
  constructor(W, H, R, random) {
    Object.assign(this, { W, H, R, random, P: [], later: [], mid: W / 2, gap: 2 * R + 7 });
  }

  // ---------- randomness ----------
  r(a, b) { return a + this.random() * (b - a); }
  i(a, b) { return Math.floor(this.r(a, b + 1)); }
  pick(...a) { return a[Math.floor(this.random() * a.length)]; }

  // ---------- single pieces ----------
  add(...ps) { this.P.push(...ps.flat()); return this; }
  /** Add pieces and their mirror images. */
  sym(...ps) {
    for (const p of ps.flat()) { const q = clone(p); mirrorPiece(q, this.mid); this.P.push(p, q); }
    return this;
  }
  peg(x, y, r = 7, o = {}) { return { type: 'peg', x: round1(x), y: round1(y), r, ...o }; }
  bar(x1, y1, x2, y2, r = 7, o = {}) { return { type: 'bar', x1: round1(x1), y1: round1(y1), x2: round1(x2), y2: round1(y2), r, ...o }; }
  curve(x1, y1, mx, my, x2, y2, r = 8, o = {}) { return { type: 'curve', x1: round1(x1), y1: round1(y1), mx: round1(mx), my: round1(my), x2: round1(x2), y2: round1(y2), r, ...o }; }
  bumper(x, y, r = 28, kick = 430) { return { type: 'bumper', x: round1(x), y: round1(y), r: round1(r), kick }; }
  spin(x, y, arms, len, speed, o = {}) { return { type: 'spinner', x: round1(x), y: round1(y), arms, len: round1(len), r: 6, speed: round1(speed), angle: Math.round(this.r(0, 1) * 1000) / 1000, free: false, ...o }; }
  wheel(x, y, arms, len, o = {}) { return this.spin(x, y, arms, len, 0, { free: true, ...o }); }
  belt(x1, y1, x2, y2, speed, r = 12) { return { type: 'belt', x1: round1(x1), y1: round1(y1), x2: round1(x2), y2: round1(y2), r, speed: Math.round(speed) }; }
  slider(x1, y1, x2, y2, dx, dy, period, phase = 0, o = {}) { return { type: 'slider', x1: round1(x1), y1: round1(y1), x2: round1(x2), y2: round1(y2), r: 8, dx: Math.round(dx), dy: Math.round(dy), period: round1(period), phase: Math.round(phase * 100) / 100, ...o }; }
  fan(x, y, deg, w, len, force) { return { type: 'fan', x: round1(x), y: round1(y), angle: Math.round((deg * Math.PI / 180) * 1000) / 1000, w: Math.round(w), len: Math.round(len), force: Math.round(force) }; }
  portal(x1, y1, x2, y2, r = 24, o = {}) { return { type: 'portal', x1: round1(x1), y1: round1(y1), x2: round1(x2), y2: round1(y2), r, ...o }; }

  /** A solid block, cut off flush where it runs past a side rail. */
  block(pts, o = {}) {
    for (const [lim, keep] of [[-6, 1], [this.W + 6, -1]]) {
      const out = [];
      pts.forEach((p, i) => {
        const q = pts[(i + 1) % pts.length], a = (p[0] - lim) * keep >= 0, b = (q[0] - lim) * keep >= 0;
        if (a) out.push(p);
        if (a !== b) { const t = (lim - p[0]) / (q[0] - p[0]); out.push([lim, p[1] + t * (q[1] - p[1])]); }
      });
      pts = out;
    }
    return { type: 'block', pts: pts.map(([x, y]) => [round1(x), round1(y)]), ...o };
  }
  shape(kind, x, y, a, b, o = {}) {
    for (const [nx, ny, r] of NOTCH[kind] || []) this.P.push(this.bumper(x + nx * a, y + ny * b, Math.max(14, a * r), 540));
    return this.block(SHAPES[kind].map(([u, v]) => [x + u * a, y + v * b]), o);
  }

  // ---------- arrangements ----------
  /** Rows of n evenly spaced spots: rows([2,3,2], 150, 700, (x, y, i, row, n) => piece) */
  rows(counts, y0, y1, fn) {
    counts.forEach((n, row) => {
      const y = counts.length > 1 ? y0 + ((y1 - y0) * row) / (counts.length - 1) : y0;
      for (let i = 0; i < n; i++) { const p = fn(((i + 0.5) * this.W) / n, y, i, row, n); if (p) this.add(p); }
    });
    return this;
  }
  /** Staggered solid shapes. Odd rows shift by half and are cut at the rails. */
  lattice(kind, n, rows, y0, y1, a, b, o = {}) {
    const pitch = this.W / n;
    for (let row = 0; row < rows; row++) {
      const y = y0 + ((y1 - y0) * row) / Math.max(1, rows - 1), odd = row % 2;
      for (let i = 0; i < n + odd; i++) {
        const x = (i + (odd ? 0 : 0.5)) * pitch, k = typeof kind === 'function' ? kind(row, i) : kind;
        this.add(this.shape(k, x, y, a, b, typeof o === 'function' ? o(row, i) : o));
      }
    }
    return this;
  }
  /** Wedges on both rails, so nothing runs straight down the side. */
  teeth(ys, size = 80, o = {}) {
    for (const y of [ys].flat()) this.sym(this.block([[-6, y - size * 0.75], [size, y], [-6, y + size * 0.75]], o));
    return this;
  }
  /**
   * Long tilted floors, alternating sides. The steep part by the rail gets
   * marbles up to speed, otherwise they queue up along the ramp.
   */
  ramps(y0, pitch, n, { slope = 0.15, gap = 95, t = 22, first = 0, kick = 70, len = this.W - gap, last = len, ...o } = {}) {
    for (let k = 0; k < n; k++) {
      const y = y0 + k * pitch, l = k === n - 1 ? last : len;
      const p = this.block([[-6, y - kick], [kick * 0.9, y + kick * 0.9 * slope], [l, y + l * slope], [l - 6, y + l * slope + t], [-6, y + t + 12]], { ...o, ...(k % 2 && o.paint === undefined ? { paint: 1 } : {}) });
      if ((k + first) % 2) mirrorPiece(p, this.mid);
      this.add(p);
    }
    return this;
  }
  /** One tilted floor across the whole board, with holes in it. */
  sieve(y, slope, holes, { width = 50, t = 22, flip = false, end = 80, ...o } = {}) {
    const at = (x) => y + x * slope, parts = [], cuts = [...holes].sort((a, b) => a - b);
    let x = -6;
    for (const c of [...cuts, null]) {
      const stop = c === null ? this.W - end : c - width / 2;
      if (stop - x > 14) parts.push(this.block([[x, at(x)], [stop, at(stop)], [stop - 4, at(stop) + t], [x < 0 ? x : x + 4, at(x) + t]], o));
      x = c + width / 2;
    }
    if (flip) parts.forEach((p) => mirrorPiece(p, this.mid));
    return this.add(parts);
  }
  /** Big teeth from alternating sides. */
  zip(y0, y1, n, len, { up = 0.5, down = 0.35, ...o } = {}) {
    for (let k = 0; k < n; k++) {
      const y = y0 + ((y1 - y0) * k) / Math.max(1, n - 1), l = len * this.r(0.94, 1.06);
      const p = this.block([[-6, y - l * up], [l, y], [-6, y + l * down]], { ...o, ...(k % 2 && !o.surface ? { paint: 1 } : {}) });
      if (k % 2) mirrorPiece(p, this.mid);
      this.add(p);
    }
    return this;
  }
  /** Two slopes that squeeze everyone through a gap. */
  funnel(y0, y1, gate, { out = 0.55, o = {} } = {}) {
    const x = this.mid - gate / 2;
    return this.sym(this.block([[-6, y0], [x, y1 - 36], [x, y1], [-6, y1 + x * out]], o));
  }
  /** Upright walls with pointed tops. */
  walls(xs, y0, y1, o = {}, t = 8) {
    for (const x of xs) this.add(this.block([[x, y0 - t * 1.6], [x + t, y0], [x + t, y1], [x, y1 + t], [x - t, y1], [x - t, y0]], o));
    return this;
  }
  /** Short tilted slats. lean(row, i) gives the angle in degrees. */
  slats(y0, y1, sx, sy, len, lean, o = {}, r = 6) {
    let row = 0;
    for (let y = y0; y <= y1 + 0.1; y += sy, row++) {
      const n = Math.floor((this.W - 60) / sx) - (row % 2), x0 = this.mid - ((n - 1) * sx) / 2;
      for (let i = 0; i < n; i++) {
        const a = (lean(row, i, n) * Math.PI) / 180, x = x0 + i * sx, c = (Math.cos(a) * len) / 2, s = (Math.sin(a) * len) / 2;
        if (x - Math.abs(c) - r < this.gap || x + Math.abs(c) + r > this.W - this.gap) continue;
        this.add(this.bar(x - c, y - s, x + c, y + s, r, typeof o === 'function' ? o(row, i) : o));
      }
    }
    return this;
  }
  /** Loose rocks that keep a marble's width apart. */
  rocks(y0, y1, count, r0, r1, { mirror = true, o = () => ({}) } = {}) {
    const put = [];
    for (let tries = 0; put.length < count && tries < 900; tries++) {
      const r = this.r(r0, r1), x = mirror ? this.r(0, this.mid) : this.r(0, this.W), y = this.r(y0 + r, y1 - r);
      const g = this.gap + 5;
      if (x < r + g || (!mirror && x > this.W - r - g)) continue;
      const centred = mirror && this.mid - x < r + g / 2;
      if (centred && this.mid - x > 1 && tries % 4) continue;
      const cx = centred ? this.mid : x;
      if (put.some((q) => Math.hypot(q.x - cx, q.y - y) < q.r + r + g) || !this.clear(cx, y, r, g)) continue;
      const n = this.i(6, 8), turn = this.r(0, 1), pts = Array.from({ length: n }, (_, k) => { const a = ((k + turn) / n) * TAU, q = r * this.r(0.8, 1); return [cx + Math.cos(a) * q, y + Math.sin(a) * q]; });
      if (centred) { const half = pts.filter((p) => p[0] >= cx).sort((a, b) => a[1] - b[1]); pts.length = 0; pts.push([cx, y - r], ...half, [cx, y + r], ...half.map(([u, v]) => [2 * cx - u, v]).reverse()); }
      put.push({ x: cx, y, r });
      const p = this.block(pts, o(put.length));
      if (mirror && !centred) this.sym(p); else this.add(p);
    }
    return this;
  }
  /** Pegs at the given points, skipping any that would crowd something solid. */
  dots(points, r = 7, o = {}) {
    for (const [x, y, q = r, extra] of points) {
      if (x - q < this.gap - 2 || x + q > this.W - this.gap + 2 || y < 60 || y > this.H - 108) continue;
      if (this.clear(x, y, q)) this.add(this.peg(x, y, q, { ...o, ...extra }));
    }
    return this;
  }
  ring(x, y, radius, n, r = 7, o = {}, turn = 0) {
    return this.dots(Array.from({ length: n }, (_, i) => { const a = ((i + turn) / n) * TAU - Math.PI / 2; return [x + Math.cos(a) * radius, y + Math.sin(a) * radius]; }), r, o);
  }
  /** Staggered peg field, laid after everything else so it fits around it. */
  pegs(y0, y1, { sx = 76, sy = 56, r = 7, inset = 40, ...o } = {}) {
    this.later.push(() => {
      let row = 0;
      const n = Math.floor((this.W - inset * 2) / sx), x0 = this.mid - (n * sx) / 2, pts = [];
      for (let y = y0; y <= y1 + 0.1; y += sy, row++) for (let i = 0; i <= n - (row % 2); i++) pts.push([x0 + i * sx + (row % 2 ? sx / 2 : 0), y]);
      this.dots(pts, r, o);
    });
    return this;
  }

  /** Is there room for a circle here, with a marble's gap all round? */
  clear(x, y, r, gap = this.gap) {
    return this.P.every((p) => {
      if (p.type === 'fan') return PIECES.fan.dist(p, x, y) - r > gap;
      if (p.type === 'slider') {
        for (let t = 0; t < 1; t += 1 / 24) {
          const { k } = sliderPhase({ ...p, phase: 0, period: 1 }, t);
          if (PIECES.slider.dist(p, x - p.dx * k, y - p.dy * k) - r < gap) return false;
        }
        return true;
      }
      return PIECES[p.type].dist(p, x, y) - r >= gap - 0.05;
    });
  }

  finish() { this.later.forEach((f) => f()); return this.P; }
}
export { curvePoints };
