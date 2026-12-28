// Turns a recipe into a level, scores its cups and judges how it plays.
// Shared by tools/make-levels.mjs and Endless mode, so no DOM and no Node here.
import { blankLevel, normalizeLevel, cup } from '../level.js';
import { rng } from '../physics.js';
import { stressTest } from '../stress.js';
import { Builder } from './builder.js';

/** One version of a recipe, with placeholder cups. */
export function build(recipe, seed) {
  const [name, , theme, blurb, make, o = {}] = recipe;
  const w = o.w || 800, h = o.h || 1000, R = o.ballRadius || 10;
  const g = new Builder(w, h, R, rng(seed));
  make(g);
  return normalizeLevel({
    ...blankLevel(name), theme: theme || 'birch', blurb, board: { w, h },
    ...(o.gravity && { gravity: o.gravity }), ballRadius: R,
    spawn: { x: w / 2, spread: Math.round(w * (o.spread ?? 0.3)) },
    cups: Array.from({ length: o.cups || 9 }, () => cup(1)),
    pieces: g.finish(),
  });
}

const VALUES = {
  steady: [10, 5, 3, 1, 1], spread: [20, 8, 3, 1, 1], even: [8, 5, 4, 2, 2],
  jackpot: [50, 8, 3, 1, 1], mega: [100, 5, 2, 1, 1],
};

/** Score the cups by how often marbles reached them: rare pays more. */
export function priceCups(level, r, style, mirrored) {
  const n = level.cups.length, share = r.cups.map((c) => c / r.finished);
  const groups = [];
  if (mirrored) for (let i = 0; i < n / 2; i++) groups.push(i === n - 1 - i ? [i] : [i, n - 1 - i]);
  else for (let i = 0; i < n; i++) groups.push([i]);
  const total = (g) => g.reduce((a, i) => a + share[i], 0);
  // The extra-marble cups are the group closest to a fifth of all marbles.
  const extras = [];
  const want = mirrored ? 1 : 2;
  while (extras.length < want) {
    const goal = 0.19 / want;
    const free = groups.filter((g) => !extras.includes(g) && !extras.some((e) => Math.abs(e[0] - g[0]) < 2));
    extras.push(free.sort((a, b) => Math.abs(total(a) - goal) - Math.abs(total(b) - goal))[0]);
  }
  const rest = groups.filter((g) => !extras.includes(g)).sort((a, b) => total(a) / a.length - total(b) / b.length);
  const v = VALUES[style];
  rest.forEach((g, k) => g.forEach((i) => { level.cups[i] = cup(v[Math.min(v.length - 1, Math.floor((k * v.length) / Math.max(v.length, rest.length)))]); }));
  extras.flat().forEach((i) => { level.cups[i] = cup('extra'); });
  return extras.flat().reduce((a, i) => a + share[i], 0);
}

/** Null when a version fails a check, otherwise how good it is. */
export function grade(level, r, extra) {
  const share = r.cups.map((c) => c / Math.max(1, r.finished)), top = Math.max(...share);
  const why = [];
  if (r.rescued > r.dropped * 0.004) why.push(`traps ${r.rescued}`);
  if (r.nudged > r.dropped * 0.05) why.push(`stalls ${r.nudged}`);
  if (Math.min(...share) < 0.008) why.push('dead cup');
  if (r.median < 3.1 || r.median > 17 || r.slow > 32) why.push(`pace ${r.median.toFixed(1)}/${r.slow.toFixed(1)}`);
  if (top > 0.42) why.push(`one cup takes ${(top * 100).toFixed(0)}%`);
  if (extra < 0.08 || extra > 0.34) why.push(`extra ${(extra * 100).toFixed(0)}%`);
  const spread = -share.reduce((a, s) => a + (s ? s * Math.log(s) : 0), 0) / Math.log(share.length);
  return { why, score: spread * 3 + Math.min(r.median, 7) * 0.22 - (r.nudged / r.dropped) * 12 - (r.rescued / r.dropped) * 60 };
}

/**
 * Race marbles through a level, price its cups and grade it. A short run first
 * throws out the hopeless ones cheaply. Returns { why, score, r }.
 */
export function trial(level, { pay = 'steady', lopsided = false } = {}) {
  let r = stressTest(level, { marbles: 200, maxTime: 90 });
  if (r.rescued > 3) return { why: ['traps'], r };
  if (r.nudged > 24 || r.finished < 150) return { why: ['stalls'], r };
  r = stressTest(level);
  if (r.finished < 500) return { why: ['unfinished'], r };
  return { ...grade(level, r, priceCups(level, r, pay, !lopsided)), r };
}
