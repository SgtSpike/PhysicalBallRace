// Marble physics. No DOM, no rendering: runs the same in the browser and in Node.
//
// Marbles are solid spheres moving in the board plane. Statics live in a grid;
// moving pieces are checked by bounding box. Fixed substeps keep the fastest
// marble under half its radius per step, so nothing tunnels through a piece.

import { SURFACES, curvePoints, pointInPoly, segDist, sliderPhase, cupLayout, clamp } from './level.js';

const H = 1 / 240;
const MAX_SPEED = 1150;
const CELL = 40;
const REST_SPEED = 45; // below this approach speed a hit does not bounce
const ROLL = 0.4; // moment of inertia factor of a solid sphere
const STUCK_RADIUS = 22;
const STUCK_TIME = 2.2;
const MAX_LIFE = 75;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class World {
  constructor(level, seed = (Math.random() * 2 ** 32) >>> 0) {
    this.random = rng(seed);
    this.balls = [];
    this.events = [];
    this.time = 0;
    this.acc = 0;
    this.nextId = 1;
    this.setLevel(level);
  }

  /** Swap in new geometry. Marbles already on the board stay where they are. */
  setLevel(level) {
    this.level = level;
    this.W = level.board.w;
    this.Hgt = level.board.h;
    this.R = level.ballRadius;
    this.statics = [];
    this.polys = [];
    this.movers = [];
    this.fans = [];
    this.portals = [];
    const old = this.wheelState || new Map();
    this.wheelState = new Map();
    level.pieces.forEach((p, i) => this.#compile(p, i, old));

    this.cups = cupLayout(level);
    const top = this.Hgt - level.cupHeight;
    for (let i = 1; i < this.cups.length; i++) {
      this.statics.push({ x1: this.cups[i].x0, y1: top, x2: this.cups[i].x0, y2: this.Hgt + 40, r: 4, e: 0.25, f: 0.2, ref: -1 });
    }

    // Broadphase grid for statics.
    this.cols = Math.ceil(this.W / CELL) + 2;
    this.rows = Math.ceil(this.Hgt / CELL) + 4;
    this.grid = Array.from({ length: this.cols * this.rows }, () => []);
    const R = this.R + 1;
    for (const s of this.statics) {
      s.stamp = 0;
      const c0 = this.#col(Math.min(s.x1, s.x2) - s.r - R), c1 = this.#col(Math.max(s.x1, s.x2) + s.r + R);
      const r0 = this.#row(Math.min(s.y1, s.y2) - s.r - R), r1 = this.#row(Math.max(s.y1, s.y2) + s.r + R);
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          // Skip cells the segment does not actually come near.
          const cx = (c - 0.5) * CELL, cy = (r - 0.5) * CELL;
          if (segDist(cx, cy, s.x1, s.y1, s.x2, s.y2) > s.r + R + CELL * 0.72) continue;
          this.grid[r * this.cols + c].push(s);
        }
      }
    }
    this.stamp = 0;
  }

  #col(x) { return clamp(Math.floor(x / CELL) + 1, 0, this.cols - 1); }
  #row(y) { return clamp(Math.floor(y / CELL) + 1, 0, this.rows - 1); }

  #compile(p, ref, old) {
    const s = SURFACES[p.surface] || SURFACES.solid;
    const e = p.type === 'peg' && !p.surface ? 0.46 : s.e;
    const f = s.f;
    const seg = (x1, y1, x2, y2, r, extra) => this.statics.push({ x1, y1, x2, y2, r, e, f, ref, ...extra });
    switch (p.type) {
      case 'peg': seg(p.x, p.y, p.x, p.y, p.r); break;
      case 'bar': seg(p.x1, p.y1, p.x2, p.y2, p.r); break;
      case 'belt': seg(p.x1, p.y1, p.x2, p.y2, p.r, { belt: p.speed, e: 0.1, f: 0.9 }); break;
      case 'bumper': seg(p.x, p.y, p.x, p.y, p.r, { kick: p.kick, e: 0.6 }); break;
      case 'curve': {
        const c = curvePoints(p);
        for (let i = 1; i < c.length; i++) seg(c[i - 1][0], c[i - 1][1], c[i][0], c[i][1], p.r);
        break;
      }
      case 'block': {
        const n = p.pts.length;
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (let i = 0; i < n; i++) {
          const [ax, ay] = p.pts[i], [bx, by] = p.pts[(i + 1) % n];
          seg(ax, ay, bx, by, 0);
          x0 = Math.min(x0, ax); y0 = Math.min(y0, ay); x1 = Math.max(x1, ax); y1 = Math.max(y1, ay);
        }
        this.polys.push({ pts: p.pts, x0, y0, x1, y1 });
        break;
      }
      case 'spinner': {
        // Keep a wheel's current angle when the editor rebuilds around it.
        const key = `${p.x},${p.y}`;
        const was = old.get(key);
        const m = { kind: 'spin', p, ref, ang: was ? was.ang : p.angle, om: p.free ? (was ? was.om : 0) : p.speed, reach: p.len + p.r };
        m.inertia = 0.9 * p.arms * (p.len / 40) ** 2 * 1600;
        this.wheelState.set(key, m);
        this.movers.push(m);
        break;
      }
      case 'slider': this.movers.push({ kind: 'slide', p, ref, ox: 0, oy: 0, vx: 0, vy: 0 }); break;
      case 'fan': this.fans.push({ p, c: Math.cos(p.angle), s: Math.sin(p.angle) }); break;
      case 'portal':
        this.portals.push({ x: p.x1, y: p.y1, tx: p.x2, ty: p.y2, r: p.r, ref });
        if (p.twoWay) this.portals.push({ x: p.x2, y: p.y2, tx: p.x1, ty: p.y1, r: p.r, ref });
        break;
    }
  }

  addBall(type, x, y) {
    const { spawn } = this.level;
    const R = this.R, rnd = this.random;
    const bx = clamp(x ?? spawn.x + (rnd() * 2 - 1) * spawn.spread, R + 1, this.W - R - 1);
    const by = y ?? -R - 4;
    const b = {
      id: this.nextId++, type, x: bx, y: by, px: bx, py: by,
      vx: (rnd() - 0.5) * 70, vy: 40, w: 0, ang: rnd() * 6.28, pang: 0,
      age: 0, ax: bx, ay: by, still: 0, nudges: 0, warp: 0, dead: false,
    };
    b.pang = b.ang;
    this.balls.push(b);
    return b;
  }

  removeType(type) {
    this.balls = this.balls.filter((b) => b.type !== type);
  }

  /** Advance by dt seconds. Leftover time is kept for interpolation (alpha). */
  step(dt) {
    this.acc += dt;
    let guard = 0;
    while (this.acc >= H && guard++ < 400) {
      this.#sub();
      this.acc -= H;
    }
    if (guard >= 400) this.acc = 0;
  }

  get alpha() { return this.acc / H; }

  #sub() {
    this.time += H;
    const { balls, R, W } = this;
    const g = this.level.gravity * H;

    for (const m of this.movers) {
      if (m.kind === 'spin') {
        if (m.p.free) m.om = clamp(m.om * (1 - 0.35 * H), -9, 9);
        m.ang += m.om * H;
      } else {
        const { k, v } = sliderPhase(m.p, this.time);
        m.ox = m.p.dx * k; m.oy = m.p.dy * k;
        m.vx = m.p.dx * v; m.vy = m.p.dy * v;
      }
    }

    for (const b of balls) {
      b.px = b.x; b.py = b.y; b.pang = b.ang;
      b.age += H;
      b.vy += g;
      for (const f of this.fans) {
        const dx = b.x - f.p.x, dy = b.y - f.p.y;
        const a = dx * f.c + dy * f.s;
        if (a < 0 || a > f.p.len) continue;
        if (Math.abs(-dx * f.s + dy * f.c) > f.p.w / 2) continue;
        const push = f.p.force * (1 - 0.6 * (a / f.p.len)) * H;
        b.vx += f.c * push; b.vy += f.s * push;
        b.vx *= 1 - 0.7 * H; b.vy *= 1 - 0.7 * H;
      }
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > MAX_SPEED) { b.vx *= MAX_SPEED / sp; b.vy *= MAX_SPEED / sp; }
      b.x += b.vx * H; b.y += b.vy * H;
      b.w *= 1 - 0.25 * H;
      b.ang += b.w * H;
    }

    this.#ballPairs();

    for (const b of balls) {
      for (const m of this.movers) this.#mover(b, m);

      const cell = this.grid[this.#row(b.y) * this.cols + this.#col(b.x)];
      for (let i = 0; i < cell.length; i++) {
        const s = cell[i];
        const ex = s.x2 - s.x1, ey = s.y2 - s.y1;
        const l2 = ex * ex + ey * ey;
        let t = l2 ? ((b.x - s.x1) * ex + (b.y - s.y1) * ey) / l2 : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = b.x - s.x1 - t * ex, dy = b.y - s.y1 - t * ey;
        const d2 = dx * dx + dy * dy, min = R + s.r;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2);
        const nx = d > 1e-6 ? dx / d : 0, ny = d > 1e-6 ? dy / d : -1;
        let svx = 0, svy = 0;
        if (s.belt) { svx = -ny * s.belt; svy = nx * s.belt; }
        this.#hit(b, nx, ny, min - d, s.e, s.f, svx, svy, s, null);
      }

      // Side rails.
      if (b.x < R) this.#hit(b, 1, 0, R - b.x, 0.45, 0.2, 0, 0, null, null);
      else if (b.x > W - R) this.#hit(b, -1, 0, b.x - W + R, 0.45, 0.2, 0, 0, null, null);

      if (b.warp > 0) b.warp -= H;
      else {
        for (const p of this.portals) {
          const dx = b.x - p.x, dy = b.y - p.y;
          if (dx * dx + dy * dy > p.r * p.r * 0.7) continue;
          this.events.push({ kind: 'warp', x: p.x, y: p.y, tx: p.tx, ty: p.ty, type: b.type });
          b.x = b.px = p.tx; b.y = b.py = p.ty;
          b.warp = 0.5;
          const sp = Math.hypot(b.vx, b.vy);
          if (sp > 420) { b.vx *= 420 / sp; b.vy *= 420 / sp; }
          break;
        }
      }
    }

    this.#housekeeping();
  }

  /** Resolve one contact. n points from the surface to the marble. */
  #hit(b, nx, ny, pen, e, f, svx, svy, s, m) {
    b.x += nx * pen; b.y += ny * pen;
    const rvx = b.vx - svx, rvy = b.vy - svy;
    const vn = rvx * nx + rvy * ny;
    let jn = 0;
    if (vn < 0) {
      jn = -(1 + (vn < -REST_SPEED ? e : 0)) * vn;
      b.vx += nx * jn; b.vy += ny * jn;
      if (vn < -120) this.events.push({ kind: 'hit', x: b.x - nx * this.R, y: b.y - ny * this.R, speed: -vn, ref: s ? s.ref : m ? m.ref : -1 });
      const tx = -ny, ty = nx;
      const vt = rvx * tx + rvy * ty - b.w * this.R;
      const jt = clamp(-vt * (ROLL / (1 + ROLL)), -f * jn, f * jn);
      b.vx += tx * jt; b.vy += ty * jt;
      b.w -= jt / (ROLL * this.R);
      // Rolling resistance on moving floors. Without it a marble can spin in
      // place on a belt forever, which is correct for ideal spheres only.
      if (ny < -0.3 && ((s && s.belt) || (m && m.kind === 'slide'))) {
        const pull = clamp(((svx - b.vx) * tx + (svy - b.vy) * ty) * 5 * H, -4, 4);
        b.vx += tx * pull; b.vy += ty * pull;
        b.w += pull / this.R;
      }
    }
    if (s && s.kick) {
      const out = b.vx * nx + b.vy * ny;
      if (out < s.kick) {
        b.vx += nx * (s.kick - out); b.vy += ny * (s.kick - out);
        this.events.push({ kind: 'kick', x: b.x, y: b.y, ref: s.ref, type: b.type });
      }
    }
    return jn;
  }

  #capsule(b, x1, y1, x2, y2, r) {
    const ex = x2 - x1, ey = y2 - y1;
    const l2 = ex * ex + ey * ey;
    const t = l2 ? clamp(((b.x - x1) * ex + (b.y - y1) * ey) / l2, 0, 1) : 0;
    const dx = b.x - x1 - t * ex, dy = b.y - y1 - t * ey;
    const d = Math.hypot(dx, dy);
    if (d >= this.R + r || d < 1e-6) return null;
    return { nx: dx / d, ny: dy / d, pen: this.R + r - d };
  }

  #mover(b, m) {
    const p = m.p;
    if (m.kind === 'slide') {
      const c = this.#capsule(b, p.x1 + m.ox, p.y1 + m.oy, p.x2 + m.ox, p.y2 + m.oy, p.r);
      if (c) this.#hit(b, c.nx, c.ny, c.pen, 0.25, 0.5, m.vx, m.vy, null, m);
      return;
    }
    const dx = b.x - p.x, dy = b.y - p.y;
    const reach = m.reach + this.R;
    if (dx * dx + dy * dy > reach * reach) return;
    for (let i = 0; i < p.arms; i++) {
      const a = m.ang + (i * Math.PI * 2) / p.arms;
      const c = this.#capsule(b, p.x, p.y, p.x + Math.cos(a) * p.len, p.y + Math.sin(a) * p.len, p.r);
      if (!c) continue;
      const cx = b.x - c.nx * (this.R - c.pen) - p.x, cy = b.y - c.ny * (this.R - c.pen) - p.y;
      const jn = this.#hit(b, c.nx, c.ny, c.pen, 0.25, 0.4, -m.om * cy, m.om * cx, null, m);
      if (p.free && jn) m.om -= ((cx * c.ny - cy * c.nx) * jn) / m.inertia;
    }
  }

  #ballPairs() {
    const { balls, R } = this;
    const D = 2 * R;
    // Sweep along y: cheap and good enough for a couple of hundred marbles.
    balls.sort((a, b) => a.y - b.y);
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        const dy = b.y - a.y;
        if (dy > D) break;
        const dx = b.x - a.x;
        if (dx > D || dx < -D) continue;
        const d2 = dx * dx + dy * dy;
        if (d2 >= D * D || d2 < 1e-9) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
        const push = (D - d) * 0.45;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (vn < 0) {
          const jn = -0.5 * (1 + (vn < -REST_SPEED ? 0.55 : 0)) * vn;
          a.vx -= nx * jn; a.vy -= ny * jn;
          b.vx += nx * jn; b.vy += ny * jn;
          if (vn < -160) this.events.push({ kind: 'clack', x: a.x + nx * R, y: a.y + ny * R, speed: -vn });
        }
      }
    }
  }

  #housekeeping() {
    const floor = this.Hgt - 6;
    let gone = false;
    for (const b of this.balls) {
      if (b.y > floor) {
        let i = this.cups.findIndex((c) => b.x < c.x1);
        if (i < 0) i = this.cups.length - 1;
        this.events.push({ kind: 'cup', cup: i, type: b.type, x: b.x, y: b.y, age: b.age });
        b.dead = gone = true;
        continue;
      }
      if (!(Math.abs(b.x - b.ax) < STUCK_RADIUS && Math.abs(b.y - b.ay) < STUCK_RADIUS)) {
        b.ax = b.x; b.ay = b.y; b.still = 0;
        if (b.nudges && Math.abs(b.y - b.ny) > 60) b.nudges = 0;
        continue;
      }
      b.still += H;
      if (b.still < STUCK_TIME && b.age < MAX_LIFE) continue;
      b.still = 0;
      b.ny = b.y;
      if (b.nudges++ >= 4 || b.age >= MAX_LIFE) {
        this.events.push({ kind: 'rescue', type: b.type, x: b.x, y: b.y });
        b.dead = gone = true;
      } else {
        const k = 1 + b.nudges * 0.5;
        b.vx += (this.random() * 2 - 1) * 170 * k;
        b.vy -= (60 + this.random() * 130) * k;
        this.events.push({ kind: 'nudge', type: b.type, x: b.x, y: b.y });
      }
    }
    // Safety net: anything that ends up inside a solid block is pushed back out.
    if ((this.tick = (this.tick || 0) + 1) % 6 === 0) {
      for (const p of this.polys) {
        for (const b of this.balls) {
          if (b.x < p.x0 || b.x > p.x1 || b.y < p.y0 || b.y > p.y1 || !pointInPoly(b.x, b.y, p.pts)) continue;
          let best = Infinity, bx = 0, by = 0;
          for (let i = 0, j = p.pts.length - 1; i < p.pts.length; j = i++) {
            const [ax, ay] = p.pts[j], ex = p.pts[i][0] - ax, ey = p.pts[i][1] - ay;
            const t = clamp(((b.x - ax) * ex + (b.y - ay) * ey) / (ex * ex + ey * ey || 1), 0, 1);
            const qx = ax + t * ex, qy = ay + t * ey, d = Math.hypot(b.x - qx, b.y - qy);
            if (d < best) { best = d; bx = qx; by = qy; }
          }
          const d = best || 1;
          b.x = bx + ((bx - b.x) / d) * this.R; b.y = by + ((by - b.y) / d) * this.R;
          b.px = b.x; b.py = b.y;
        }
      }
    }
    if (gone) this.balls = this.balls.filter((b) => !b.dead);
  }

  drainEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }
}
