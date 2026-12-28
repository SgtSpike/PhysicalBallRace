// Builds Endless levels and tests them again: node tools/check-endless.mjs [count] [first]
// Uses different random marbles from the ones each level was chosen with.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { serializeLevel, bounds } from '../web/js/level.js';
import { stressTest } from '../web/js/stress.js';
import { endlessLevel, pairing } from '../web/js/gen/endless.js';

if (!isMainThread) {
  parentPort.on('message', (n) => {
    const t = performance.now(), stats = {}, level = endlessLevel(n, stats), ms = performance.now() - t;
    if (!level) { parentPort.postMessage({ n, ms, stats, bad: ['NOT BUILT'] }); return; }
    const r = stressTest(level, { seed: 4242 + n }), bad = [];
    if (r.rescued > r.dropped * 0.01) bad.push(`TRAPS ${r.rescued}`);
    if (r.nudged > r.dropped * 0.1) bad.push(`STALLS ${r.nudged}`);
    // 600 marbles is too few to judge a cup that catches 1 in 100, so look closer before calling it dead.
    const low = (runs) => level.cups.some((_, i) => runs.reduce((a, x) => a + x.cups[i], 0) < runs.reduce((a, x) => a + x.finished, 0) * 0.004);
    if (low([r]) && low([r, ...[1, 2, 3, 4].map((k) => stressTest(level, { seed: 9000 + n * 5 + k }))])) bad.push('DEAD CUP');
    if (r.median < 3 || r.median > 25) bad.push('PACE');
    if (level.pieces.some((p) => { const b = bounds(p); return b.x0 < -60 || b.x1 > level.board.w + 60 || b.y1 > level.board.h; })) bad.push('OUT OF BOARD');
    const { pieces, board } = level;
    parentPort.postMessage({ n, ms, stats, bad, name: level.name, h: board.h, theme: level.theme, shape: JSON.stringify([board, pieces]), size: serializeLevel(level).length, solids: pieces.filter((p) => p.type !== 'peg').length });
  });
} else {
  const count = +process.argv[2] || 200, first = +process.argv[3] || 1, start = performance.now();
  const queue = Array.from({ length: count }, (_, i) => first + i), done = [];
  await Promise.all(Array.from({ length: Math.min(count, Math.max(1, Math.min(12, availableParallelism() - 3))) }, () => new Promise((resolve, reject) => {
    const w = new Worker(new URL(import.meta.url));
    const next = () => { if (queue.length) w.postMessage(queue.shift()); else { w.terminate(); resolve(); } };
    w.on('message', (m) => { done.push(m); next(); });
    w.on('error', reject);
    next();
  })));
  done.sort((a, b) => a.n - b.n);
  const bad = done.filter((d) => d.bad.length), ms = done.map((d) => d.ms).sort((a, b) => a - b), fails = {};
  const q = (f) => (ms[Math.floor((ms.length - 1) * f)] / 1000).toFixed(1);
  for (const d of done) for (const [k, v] of Object.entries(d.stats.fails)) fails[k] = (fails[k] || 0) + v;
  for (const d of bad.slice(0, 20)) console.log(`✗ ${d.n} ${d.name || ''}: ${d.bad.join(', ')}`);
  console.log(`${count - bad.length} of ${count} levels good, ${new Set(done.map((d) => d.shape)).size} different boards, ${new Set(done.map((d) => pairing(d.n).join())).size} different pairings`);
  console.log(`Build time: half within ${q(0.5)} s, 95% within ${q(0.95)} s, longest ${q(1)} s. Tries: ${(done.reduce((a, d) => a + d.stats.tries, 0) / count).toFixed(1)} on average, ${done.filter((d) => d.stats.tries > 12).length} changed pairing`);
  console.log(`Rejected: ${JSON.stringify(fails)}  (${((performance.now() - start) / 1000).toFixed(0)} s in all)`);
  process.exitCode = bad.length ? 1 : 0;
}
