// Builds the 100 generated levels (16 to 115): node tools/make-levels.mjs [name,name] [--check]
// --check builds and reports without writing any files.
//
// Every level has its own recipe in web/js/gen/recipes.js. The recipe is built many
// times with different random seeds, each version is raced by hundreds of
// marbles, and the best one that passes every check is kept. Cup scores are set
// from the results, so the cups that are hardest to hit pay the most.
//
// Same recipes and seeds always give the same files. It overwrites the
// generated levels, so save your own edits of them under a new name first.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { readFileSync, writeFileSync } from 'node:fs';
import { serializeLevel, slugify } from '../web/js/level.js';
import { THEMES } from '../web/js/themes.js';
import { build, trial } from '../web/js/gen/grade.js';
import { RECIPES } from '../web/js/gen/recipes.js';

const FIRST = 16, TRIES = 28;
const root = new URL('../web/levels/', import.meta.url);

function search(index, theme) {
  const recipe = RECIPES[index], o = recipe[5] || {};
  let best = null;
  const fails = {};
  for (let t = 0; t < TRIES; t++) {
    const level = build(recipe, 1000 * (index + 1) + t);
    level.theme = theme;
    const { why, score, r } = trial(level, o);
    if (r.spots.length) (fails.spots ||= []).push(r.spots[0]);
    if (why.length) fails.cups = r.cups.map((c) => Math.round((100 * c) / Math.max(1, r.finished))).join(' ');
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
