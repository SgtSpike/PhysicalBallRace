// Builds the 100 generated levels (16 to 115): node tools/make-levels.mjs [name,name] [--check]
// --check builds and reports without writing any files.
//
// Every level has its own recipe in tools/recipes.mjs. The recipe is built many
// times with different random seeds, each version is raced by hundreds of
// marbles, and the best one that passes every check is kept. Cup scores are set
// from the results, so the cups that are hardest to hit pay the most.
//
// Same recipes and seeds always give the same files. It overwrites the
// generated levels, so save your own edits of them under a new name first.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { readFileSync, writeFileSync } from 'node:fs';
import { blankLevel, normalizeLevel, serializeLevel, slugify, cup } from '../web/js/level.js';
import { rng } from '../web/js/physics.js';
import { stressTest } from '../web/js/stress.js';
import { THEMES } from '../web/js/themes.js';
import { Builder } from './builder.mjs';
import { RECIPES } from './recipes.mjs';

const FIRST = 16, TRIES = 28;
const root = new URL('../web/levels/', import.meta.url);

/** One version of a recipe, with placeholder cups. */
function build(recipe, seed) {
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
function priceCups(level, r, style, mirrored) {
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
function grade(level, r, extra) {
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

function search(index, theme) {
  const recipe = RECIPES[index], o = recipe[5] || {};
  let best = null;
  const fails = {};
  for (let t = 0; t < TRIES; t++) {
    const level = build(recipe, 1000 * (index + 1) + t);
    level.theme = theme;
    let r = stressTest(level, { marbles: 200, maxTime: 90 });
    if (r.rescued > 3 || r.nudged > 24 || r.finished < 150) { const k = r.rescued > 3 ? 'traps' : 'stalls'; fails[k] = (fails[k] || 0) + 1; (fails.spots ||= []).push(...r.spots.slice(0, 1)); continue; }
    r = stressTest(level);
    if (r.finished < 500) continue;
    const extra = priceCups(level, r, o.pay || 'steady', !o.lopsided);
    const { why, score } = grade(level, r, extra);
    if (why.length) fails.cups = r.cups.map((c) => Math.round((100 * c) / r.finished)).join(' ');
    for (const w of why) { const k = w.replace(/[\d./%]+/g, '').trim(); fails[k] = (fails[k] || 0) + 1; }
    if (!why.length && (!best || score > best.score)) best = { score, text: serializeLevel(level), t, median: r.median, nudged: r.nudged, rescued: r.rescued, pieces: level.pieces.length };
  }
  return { best, fails };
}

/** Order the recipes so neighbours differ in both idea and colours. */
function plan() {
  const left = RECIPES.map((r, i) => i), order = [], themes = [], keys = Object.keys(THEMES), used = Object.fromEntries(keys.map((k) => [k, 0]));
  const counts = {};
  for (const r of RECIPES) counts[r[1]] = (counts[r[1]] || 0) + 1;
  while (left.length) {
    const recent = order.slice(-5).map((i) => RECIPES[i][1]), looks = themes.slice(-4);
    // Most plentiful idea first, so no idea is left to clump at the end.
    const best = left.map((i) => {
      const [, idea, theme] = RECIPES[i];
      return [i, (recent.includes(idea) ? 100 + recent.lastIndexOf(idea) * 10 : 0) + (theme && looks.includes(theme) ? 60 : 0) - counts[idea]];
    }).sort((a, b) => a[1] - b[1] || a[0] - b[0])[0][0];
    left.splice(left.indexOf(best), 1);
    counts[RECIPES[best][1]]--;
    const theme = RECIPES[best][2] || keys.filter((k) => !looks.includes(k)).sort((a, b) => used[a] - used[b])[0];
    used[theme]++;
    order.push(best); themes.push(theme);
  }
  return order.map((index, k) => ({ index, theme: themes[k], file: `${FIRST + k}-${slugify(RECIPES[index][0])}.json` }));
}

if (!isMainThread) {
  parentPort.on('message', (job) => parentPort.postMessage({ ...job, ...search(job.index, job.theme) }));
} else {
  const args = process.argv.slice(2), check = args.includes('--check');
  const filter = args.find((a) => !a.startsWith('--'))?.toLowerCase();
  const all = plan(), jobs = all.filter((j) => !filter || filter.split(',').some((f) => RECIPES[j.index][0].toLowerCase().includes(f)));
  const queue = [...jobs], done = [];
  const size = Math.min(jobs.length, Math.max(1, Math.min(12, availableParallelism() - 3)));
  await Promise.all(Array.from({ length: size }, () => new Promise((resolve, reject) => {
    const w = new Worker(new URL(import.meta.url));
    const next = () => { const j = queue.shift(); if (j) w.postMessage(j); else { w.terminate(); resolve(); } };
    w.on('message', (m) => { done.push(m); next(); });
    w.on('error', reject);
    next();
  })));
  done.sort((a, b) => parseInt(a.file, 10) - parseInt(b.file, 10));
  let failed = 0;
  for (const { file, best, fails } of done) {
    if (best) {
      if (!check) writeFileSync(new URL(file, root), best.text);
      if (filter || check) console.log(`✓ ${file}  seed ${best.t}  median ${best.median.toFixed(1)}s  nudged ${best.nudged}  trapped ${best.rescued}  ${best.pieces} pieces  rejected: ${JSON.stringify({ ...fails, spots: undefined })}`);
    } else {
      failed++;
      const { spots = [], ...rest } = fails;
      console.log(`✗ ${file}  ${JSON.stringify(rest)}  ${spots.slice(0, 5).map((s) => `${s.x.toFixed(0)},${s.y.toFixed(0)}`).join(' ')}`);
    }
  }
  console.log(`${done.length - failed} of ${done.length} levels built`);
  if (!filter && !failed && !check) {
    // The hand-made levels open the list, the finale closes it.
    const path = new URL('playlists.json', root), lists = JSON.parse(readFileSync(path, 'utf8')), files = all.map((j) => j.file);
    const finale = '116-grand-final.json', others = lists.main.filter((f) => !files.includes(f) && f !== finale && !/^(1[6-9]|[2-9]\d|1[01]\d)-/.test(f));
    lists.main = [...others, ...files, finale];
    writeFileSync(path, JSON.stringify(lists, null, 2) + '\n');
    console.log(`Main race: ${lists.main.length} levels`);
  }
  process.exitCode = failed ? 1 : 0;
}
