// Endless mode: level number n is always the same level, built on demand.
//
// Each one stacks the top of one recipe on the bottom of another (sometimes
// with a third between), nudges sizes and spacing, then has to pass the same
// checks as the main levels. No DOM here, so it runs in a worker and in Node.
import { normalizeLevel, blankLevel, cup, bounds, getPoints, translate, scalePiece, mirrorPiece, curvePoints, sliderPhase } from '../level.js';
import { rng } from '../physics.js';
import { stressTest } from '../stress.js';
import { THEMES } from '../themes.js';
import { Builder } from './builder.js';
import { RECIPES } from './recipes.js';
import { trial } from './grade.js';

const W = 800, MAX_H = 1320;
// Recipes made for another board width or marble size do not stack.
const POOL = RECIPES.filter(([, , , , , o = {}]) => !o.w && !o.ballRadius);
const N = POOL.length;
export const PAIRS = N * N;
const LOOKS = Object.keys(THEMES);

/** Which two recipes level n uses. Every pairing comes up once before any repeats. */
export function pairing(n) {
  const i = (n * (37 * N + 41)) % PAIRS;
  return [i % N, Math.floor(i / N)];
}

const seedOf = (n, k) => (Math.imul(n, 0x9e3779b1) ^ Math.imul(k + 1, 0x85ebca6b)) >>> 0;

// How recipe names combine: [as a first half, as a last word], where the plain
// split into "all but the last word" and "last word" reads badly.
const WORDS = { 'Lift Off': ['Rocket', 'Rocket'], 'Hot Air': ['Hot Air', 'Balloon'], Heartbreaker: ['Heartbreak', 'Heartbreaker'], 'Mind the Gap': ['Mind the', 'Gap'], 'Heavy Metal': ['Heavy', 'Metal'] };
function nameOf(a, b) {
  if (a === b) return `${a} Remix`;
  const split = (s) => { const w = s.replace(/^The /, '').split(' '); return [w.slice(0, -1).join(' ') || w[0], w.at(-1)]; };
  return `${(WORDS[a] || split(a))[0]} ${(WORDS[b] || split(b))[1]}`;
}

/** Points along a piece's outline, wherever it moves to. */
function outline(p) {
  const out = [], r = p.r || 0;
  const round = (x, y, q) => { for (let a = 0; a < 6.28; a += 0.5) out.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); };
  const along = (x1, y1, x2, y2) => {
    const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 14)), l = Math.hypot(x2 - x1, y2 - y1) || 1, nx = (-(y2 - y1) / l) * r, ny = ((x2 - x1) / l) * r;
    for (let i = 0; i <= n; i++) { const x = x1 + ((x2 - x1) * i) / n, y = y1 + ((y2 - y1) * i) / n; out.push([x + nx, y + ny], [x - nx, y - ny]); }
  };
  if (p.type === 'block') p.pts.forEach((a, i) => { const b = p.pts[(i + 1) % p.pts.length]; along(...a, ...b); });
  else if (p.type === 'spinner') round(p.x, p.y, p.len + p.r);
  else if (p.type === 'bumper' || p.type === 'peg') round(p.x, p.y, p.r);
  else if (p.type === 'portal') { round(p.x1, p.y1, p.r); round(p.x2, p.y2, p.r); }
  else if (p.type === 'fan') round(p.x, p.y, p.w / 2);
  else if (p.type === 'curve') { const c = curvePoints(p); c.slice(1).forEach((b, i) => along(...c[i], ...b)); }
  else if (p.type === 'slider') {
    for (let t = 0; t < 1; t += 1 / 12) { const { k } = sliderPhase({ ...p, phase: 0, period: 1 }, t); along(p.x1 + p.dx * k, p.y1 + p.dy * k, p.x2 + p.dx * k, p.y2 + p.dy * k); }
  } else along(p.x1, p.y1, p.x2, p.y2);
  return out;
}

const middle = (p) => { const b = bounds(p); return (b.y0 + b.y1) / 2; };

/** The slice of a recipe between two heights (0 to 1), loosened up a little. */
function slice(recipe, lo, hi, R, rand) {
  const [, , , , make, o = {}] = recipe, h = o.h || 1000;
  const g = new Builder(W, h, R, rand);
  make(g);
  const flip = rand() < 0.5, size = g.r(0.9, 1.05), wide = g.r(0.95, 1.02), tall = g.r(0.95, 1.07);
  const inside = g.finish().filter((p) => { const y = middle(p); return y > lo * h && y <= hi * h; });
  for (const p of inside) {
    if (flip) mirrorPiece(p, W / 2);
    const b = bounds(p), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, free = b.x0 > 12 && b.x1 < W - 12;
    if (p.type !== 'peg' && p.type !== 'portal' && p.type !== 'fan' && free) scalePiece(p, cx, cy, size);
    translate(p, free ? (W / 2 - cx) * (1 - wide) : 0, (cy - lo * h) * (tall - 1));
  }
  return { solids: inside.filter((p) => p.type !== 'peg'), pegs: inside.filter((p) => p.type === 'peg'), top: lo * h, bottom: lo * h + (hi - lo) * h * tall, rest: h * (1 - hi) };
}

/** One attempt at level n. Null when the parts cannot be made to fit. */
function compose(n, k) {
  const rand = rng(seedOf(n, k)), pick = (...a) => a[Math.floor(rand() * a.length)];
  let [a, b] = pairing(n);
  // A pairing that keeps failing gives way to another one.
  if (k >= 12) { a = Math.floor(rand() * N); b = Math.floor(rand() * N); }
  const plan = [POOL[a], POOL[b]];
  if (a !== b && rand() < 0.28) { const c = Math.floor(rand() * N); if (c !== a && c !== b) plan.splice(1, 0, POOL[c]); }
  const R = pick(10, 10, 10, 10, 9, 8, 11), count = plan.length;

  const g = new Builder(W, MAX_H, R, rand), seams = [], pegs = [];
  let floor = 0;
  for (let i = 0; i < count; i++) {
    const s = slice(plan[i], i / count, (i + 1) / count, R, rand);
    let off = floor - s.top;
    if (i) {
      // Slide the part down until a marble fits between it and what is above.
      const edge = s.solids.flatMap(outline), room = g.gap + 4;
      while (!edge.every(([x, y]) => g.clear(x, y + off, 0, room))) { off += 14; if (off + s.bottom > MAX_H) return null; }
      seams.push(off + s.top);
    }
    for (const p of [...s.solids, ...s.pegs]) translate(p, 0, off);
    g.add(s.solids);
    pegs.push(...s.pegs);
    floor = off + s.bottom + (i === count - 1 ? s.rest : 0);
  }
  if (floor > MAX_H) return null;
  g.H = Math.round(Math.max(820, floor));
  const ends = (p) => getPoints(p).every(([x, y]) => x > -40 && x < W + 40 && y > 10 && y < g.H - 80);
  if (!g.P.every((p) => (p.type === 'portal' ? ends(p) : bounds(p).y1 < g.H - 84))) return null;
  g.dots(pegs.map((p) => [p.x, p.y, p.r, p.paint ? { paint: p.paint } : {}]));
  // Pegs over each join, so there is no bare strip where two parts meet.
  for (const y of seams) g.pegs(y - 70, y + 75, { sx: 76, sy: 56 });

  const opts = plan.map((r) => r[5] || {}), names = plan.map((r) => r[0]);
  const level = normalizeLevel({
    ...blankLevel(nameOf(names[0], names.at(-1))),
    theme: LOOKS[(n * 7 + Math.floor(n / LOOKS.length) * 4) % LOOKS.length],
    blurb: a === b ? 'A familiar board, with everything moved around.' : count === 3 ? `${names[0]}, then ${names[1]}, then ${names[2]}.` : `${names[0]} on top, ${names[1]} below.`,
    board: { w: W, h: g.H }, ballRadius: R,
    gravity: rand() < 0.3 ? Math.round(g.r(560, 1350) / 10) * 10 : 900,
    spawn: { x: W / 2, spread: Math.round(W * (opts[0].spread ?? 0.3)) },
    cups: Array.from({ length: pick(7, 9, 9, 9, 11) }, () => cup(1)),
    pieces: g.finish(),
  });
  return { level, pay: pick('steady', 'steady', 'spread', 'spread', 'even', 'jackpot', 'jackpot', 'mega'), lopsided: opts.some((o) => o.lopsided) };
}

/** Level number n (from 1), tested and ready to play. */
export function endlessLevel(n, stats = {}) {
  let best = null, passed = 0;
  stats.fails = {};
  for (let k = 0; k < 60; k++) {
    stats.tries = k + 1;
    const c = compose(n, k);
    if (!c) { stats.fails.fit = (stats.fails.fit || 0) + 1; continue; }
    const { why, score, r } = trial(c.level, c);
    if (why.length) { for (const w of why) { const f = w.replace(/[\d./%]+/g, '').trim(); stats.fails[f] = (stats.fails[f] || 0) + 1; } continue; }
    // One good run can be luck, so it has to hold up with different marbles too.
    const again = stressTest(c.level, { seed: 99 });
    if (again.rescued > 3 || again.nudged > 40 || again.cups.some((x, i) => x + r.cups[i] < (again.finished + r.finished) * 0.011)) { stats.fails.again = (stats.fails.again || 0) + 1; continue; }
    if (!best || score > best.score) best = { score, level: c.level };
    // The better of two good versions is worth the wait; more is not.
    if (++passed === 2) break;
  }
  return best && best.level;
}
