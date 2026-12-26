// Headless check of every level: node tools/check-levels.mjs [filter]
// Fails if marbles get trapped, a cup is unreachable, or runs are far too long.
// Levels and tournaments are independent, so they run across worker threads.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { readFileSync, readdirSync } from 'node:fs';
import { normalizeLevel, bounds } from '../web/js/level.js';
import { stressTest } from '../web/js/stress.js';
import { Race } from '../web/js/race.js';

const root = new URL('../web/levels/', import.meta.url);
const read = (f) => normalizeLevel(JSON.parse(readFileSync(new URL(f, root), 'utf8')));

function checkLevel(file) {
  const classic = file.startsWith('classic/');
  const l = read(file), r = stressTest(l), bad = [];
  if (r.rescued > r.dropped * 0.01) bad.push('TRAPS');
  if (r.nudged > r.dropped * 0.1) bad.push('STALLS');
  if (r.cups.some((n) => n < r.finished * 0.004)) bad.push('DEAD CUP');
  if (r.median < 3 || r.median > 25) bad.push('PACE');
  if (r.finished + r.rescued < 600) bad.push('UNFINISHED');
  if (!classic && l.pieces.some((p) => { const b = bounds(p); return b.x0 < -40 || b.x1 > l.board.w + 40 || b.y1 > l.board.h; })) bad.push('OUT OF BOARD');
  const pct = r.cups.map((n) => Math.round((100 * n) / Math.max(1, r.finished)));
  let text = `${bad.length ? '✗' : '✓'} ${file.replace('classic/', '').padEnd(26)} run ${r.fast.toFixed(1)}/${r.median.toFixed(1)}/${r.slow.toFixed(1)}s  nudged ${String(r.nudged).padStart(3)}  trapped ${String(r.rescued).padStart(3)}  avg ${r.average.toFixed(1).padStart(4)}  extra ${(r.extraRate * 100).toFixed(0).padStart(2)}%  cups ${pct.join(' ')}  ${bad.join(', ')}`;
  if (bad.length && r.spots.length) text += '\n    spots: ' + r.spots.slice(0, 6).map((s) => `${s.x.toFixed(0)},${s.y.toFixed(0)}×${s.n}`).join('  ');
  return { text, failed: bad.length > 0 && !classic };
}

function playTournament(files, seed, start) {
  const levels = files.map(read);
  const race = new Race((i) => levels[i], levels.length, { seed, start });
  let t = 0;
  while (race.winner === null && t < 6000) { race.step(1 / 60); t += 1 / 60; race.drainEvents(); }
  return { winner: race.winner, t, rounds: race.outOrder.length };
}

if (!isMainThread) {
  parentPort.on('message', (job) => {
    parentPort.postMessage({ id: job.id, out: job.file ? checkLevel(job.file) : playTournament(job.files, job.seed, job.start) });
  });
} else {
  const filter = process.argv[2];
  const json = (dir) => readdirSync(new URL(dir || '.', root)).filter((f) => f.endsWith('.json') && f !== 'playlists.json').map((f) => dir + f);
  const byNumber = (a, b) => parseInt(a, 10) - parseInt(b, 10) || (a < b ? -1 : 1);
  const files = [...json('').sort(byNumber), ...json('classic/')].filter((f) => !filter || f.includes(filter));
  const jobs = files.map((file) => ({ file }));
  const main = JSON.parse(readFileSync(new URL('playlists.json', root), 'utf8')).main;
  // Enough races, spread along the list, to cover every level at least once.
  const races = Math.ceil(main.length / 15);
  if (!filter) for (let g = 0; g < races; g++) jobs.push({ files: main, seed: 100 + g, start: g * 15 });
  jobs.forEach((j, id) => (j.id = id));

  // Longest jobs first, and leave a couple of cores free for everything else.
  const queue = [...jobs].reverse(), results = [];
  const size = Math.min(jobs.length, Math.max(1, Math.min(8, availableParallelism() - 2)));
  await Promise.all(Array.from({ length: size }, () => new Promise((resolve, reject) => {
    const w = new Worker(new URL(import.meta.url));
    const next = () => { const j = queue.shift(); if (j) w.postMessage(j); else { w.terminate(); resolve(); } };
    w.on('message', ({ id, out }) => { results[id] = out; next(); });
    w.on('error', reject);
    next();
  })));

  let failed = 0;
  files.forEach((f, i) => {
    if (i === 0 || (f.startsWith('classic/') && !files[i - 1].startsWith('classic/'))) console.log(f.startsWith('classic/') ? '\nClassics (imported as they were, reported only)' : 'Main levels');
    console.log(results[i].text);
    if (results[i].failed) failed++;
  });
  const cups = results.slice(files.length);
  if (cups.length) {
    const stuck = cups.filter((c) => c.winner === null).length;
    failed += stuck;
    const time = cups.reduce((a, c) => a + c.t, 0), rounds = cups.reduce((a, c) => a + c.rounds, 0);
    console.log(`\nTournaments: ${cups.length - stuck}/${cups.length} finished, winners ${cups.map((c) => c.winner).join(', ')}, average ${(time / cups.length / 60).toFixed(1)} min at 1x, ${(time / rounds).toFixed(0)} s per round`);
  }
  console.log(failed ? `\n${failed} problem(s)` : '\nAll good');
  process.exitCode = failed ? 1 : 0;
}
