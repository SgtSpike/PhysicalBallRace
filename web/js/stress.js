// Runs a level at full speed with no rendering and reports how it behaves.
// Shared by the editor's Stress Test button and tools/check-levels.mjs.

import { World } from './physics.js';

export const HEAT = 20; // heatmap cell size in board units

export function* stressSteps(level, { marbles = 600, concurrent = 45, seed = 7, maxTime = 400 } = {}) {
  const world = new World(level, seed);
  const cols = Math.ceil(level.board.w / HEAT), rows = Math.ceil(level.board.h / HEAT);
  const r = {
    dropped: 0, finished: 0, rescued: 0, nudged: 0, cups: level.cups.map(() => 0), times: [],
    trouble: [], cols, rows, heat: new Float32Array(cols * rows), simTime: 0,
  };
  let gap = 0;
  const dt = 1 / 60;
  let frame = 0;
  while (r.finished + r.rescued < marbles && r.simTime < maxTime) {
    gap -= dt;
    if (gap <= 0 && r.dropped < marbles && world.balls.length < concurrent) {
      world.addBall(r.dropped++ % 18);
      gap = 0.09;
    }
    world.step(dt);
    r.simTime += dt;
    for (const b of world.balls) {
      const c = Math.floor(b.x / HEAT), q = Math.floor(b.y / HEAT);
      if (c >= 0 && c < cols && q >= 0 && q < rows) r.heat[q * cols + c]++;
    }
    for (const e of world.drainEvents()) {
      if (e.kind === 'cup') { r.finished++; r.cups[e.cup]++; r.times.push(e.age); }
      if (e.kind === 'rescue') { r.rescued++; r.trouble.push([e.x, e.y, 3]); }
      if (e.kind === 'nudge') { r.nudged++; r.trouble.push([e.x, e.y, 1]); }
    }
    if (++frame % 60 === 0) yield { done: (r.finished + r.rescued) / marbles };
  }
  r.times.sort((a, b) => a - b);
  const q = (f) => r.times[Math.min(r.times.length - 1, Math.floor(r.times.length * f))] ?? 0;
  r.median = q(0.5); r.fast = q(0.05); r.slow = q(0.95);
  const extra = level.cups.reduce((a, c, i) => a + (c.kind === 'extra' ? r.cups[i] : 0), 0);
  r.extraRate = r.finished ? extra / r.finished : 0;
  r.average = r.finished ? level.cups.reduce((a, c, i) => a + c.score * r.cups[i], 0) / r.finished : 0;
  r.spots = cluster(r.trouble);
  return r;
}

function cluster(points) {
  const spots = [];
  for (const [x, y, w] of points) {
    const s = spots.find((s) => Math.hypot(s.x - x, s.y - y) < 40);
    if (s) s.n += w; else spots.push({ x, y, n: w });
  }
  return spots.sort((a, b) => b.n - a.n);
}

export function stressTest(level, opts) {
  const it = stressSteps(level, opts);
  let s;
  while (!(s = it.next()).done);
  return s.value;
}

/** Plain-language findings for the editor. */
export function verdicts(level, r) {
  const out = [];
  const trouble = r.rescued / Math.max(1, r.dropped);
  if (trouble > 0.02) out.push(['bad', `${r.rescued} marbles got trapped and had to be re-dropped. Look at the red rings.`]);
  else if (r.nudged > r.dropped * 0.08) out.push(['warn', `Marbles stalled ${r.nudged} times before the auto-nudge freed them.`]);
  else out.push(['good', 'Marbles flow freely, with no traps.']);
  if (!r.finished) out.push(['bad', 'No marble reached a cup.']);
  else {
    const dead = r.cups.filter((n) => n < r.finished * 0.004).length;
    if (dead) out.push(['warn', `${dead} of ${r.cups.length} cups are almost never reached.`]);
    const top = Math.max(...r.cups) / r.finished;
    if (top > 0.45) out.push(['warn', `One cup catches ${Math.round(top * 100)}% of marbles. Add something above it to spread them.`]);
    if (r.median > 25) out.push(['warn', `A typical run takes ${r.median.toFixed(0)} s, which may feel slow.`]);
    if (r.median < 3) out.push(['warn', `A typical run takes only ${r.median.toFixed(1)} s. Add more to hit.`]);
    if (!level.cups.some((c) => c.kind === 'extra')) out.push(['warn', 'No “extra marble” cup, so rounds always run to the time limit.']);
  }
  return out;
}
