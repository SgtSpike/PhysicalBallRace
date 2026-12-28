// The race screen: runs a Race, draws it, and keeps the standings up to date.
import { Race, MARBLES } from './race.js';
import { store, LIST_LABELS } from './storage.js';
import { themeOf } from './themes.js';
import { $, h, chip, levelPicker, closeDialog, toast } from './ui.js';
import { drawThumb } from './thumb.js';
import { endless } from './endless.js';
import { sound, music, waiting, tickAudio, playHit, playKick, playWarp, playCup, playOut, playWin } from './audio.js';

const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 >> 3) ^ 1 && n % 10] || 'th');

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

export class Game {
  constructor(app) {
    this.app = app;
    this.view = app.view;
    this.speed = 1;
    this.selected = 0;
    this.popups = [];
    this.list = localStorage.getItem('ballrace.list') || 'main';
    this.showWins = false;
    this.kept = new WeakSet();

    this.rows = MARBLES.map((m, i) => {
      const pos = h('span', { class: 'pos' }), w = h('small', { class: 'w' }), c = h('span', { class: 'c' }), s = h('span', { class: 's' });
      const li = h('li', {}, h('button', { onclick: () => this.pick(i) }, pos, chip(i), h('span', { class: 'n' }, h('span', {}, m.name), w), c, s));
      $('g-board').append(li);
      return { li, pos, w, c, s };
    });
    for (let i = 1; i <= 5; i++) $('g-speeds').append(h('button', { onclick: () => this.setSpeed(i) }, `${i}×`));
    this.setSpeed(1);
    this.pick(0);

    $('g-wave').onclick = () => this.race.addWave();
    $('g-skip').onclick = () => this.race.skip();
    $('g-restart').onclick = () => this.race.restart();
    $('g-edit').onclick = () => this.app.show('editor', this.single ? undefined : this.files ? this.files[this.race.levelIndex] : this.race.level);
    $('g-save').onclick = () => this.keep(this.race.level);
    $('g-sound').onclick = () => this.setSound(sound.toggle());
    $('g-music').onclick = () => this.setMusic(music.toggle());
    $('g-volume').value = music.level;
    $('g-volume').oninput = (e) => { music.setLevel(+e.target.value); if (!music.on) this.setMusic(music.toggle(true)); };
    $('g-volume').onchange = (e) => e.target.blur();
    $('g-wins').onclick = () => this.toggleWins();
    $('g-levels').onclick = () => levelPicker({
      title: 'Levels', list: this.list, current: this.files?.[this.race.levelIndex],
      extra: { endless: { label: 'Endless', draw: () => this.endlessTab() } },
      onPick: (f, i, list) => {
        if (list !== this.list || this.single) this.startList(list, i); else this.race.goTo(i);
      },
    });
    this.setSound(sound.on);
    this.setMusic(music.on);
    // Have the first Endless levels ready before anyone asks for them.
    if (this.list !== 'endless') setTimeout(() => { if (this.list !== 'endless') endless.get(this.lastAt('endless') + 1); }, 6000);
  }

  region(w, hgt) {
    if (w <= 760) return { x: 0, y: 118, w, h: hgt - 226 };
    const [l, r] = w <= 1080 ? [230, 250] : [288, 320];
    return { x: l, y: 0, w: w - l - r, h: hgt };
  }

  enter(level) {
    music.scene(true);
    this.view.tilt = 0.15; this.view.zoom = 1; this.view.pan = { x: 0, y: 0 };
    if (level || (store.opened && !this.race)) this.startSingle(level || store.opened);
    else if (!this.race || this.single) this.startList(this.list);
    else { this.race.goTo(this.race.levelIndex); }
  }
  leave() { music.scene(false); $('podium').hidden = true; $('banner').replaceChildren(); $('cover').style.opacity = 0; }

  /** Plays a list from the level given, or from where it was left last time. */
  startList(list, index) {
    if (list === 'endless') { this.startEndless(index); return; }
    if (!store.playlists[list]?.length) list = 'main';
    index ??= this.lastAt(list);
    this.list = list;
    localStorage.setItem('ballrace.list', list);
    this.single = null;
    this.files = [...store.playlists[list]];
    if (!this.files.length) { toast('There are no levels to play. Make one in the editor.', true); return; }
    this.race = new Race((i) => store.levels[this.files[i]], this.files.length, { start: index });
  }
  lastAt(list) { return +localStorage.getItem(`ballrace.at.${list}`) || 0; }

  /** New levels for as long as anyone watches. Level numbers start at 1. */
  startEndless(index = this.lastAt('endless')) {
    this.list = 'endless';
    localStorage.setItem('ballrace.list', 'endless');
    this.single = this.files = null;
    this.race = new Race((i) => endless.get(i + 1), Infinity, { start: index });
  }

  /** Copy a generated level into My levels. */
  async keep(level) {
    if (!level || this.kept.has(level)) return;
    this.kept.add(level);
    try {
      await store.saveLevel(store.freeName(level.name), level);
      toast(`${level.name} is now in My levels.`);
    } catch (e) { this.kept.delete(level); toast(e.message, true); }
    this.saveButton();
  }
  saveButton() {
    const b = $('g-save'), done = this.kept.has(this.race.level);
    b.hidden = this.list !== 'endless' || !!this.single;
    b.disabled = done || !this.race.level;
    b.textContent = done ? 'Saved' : 'Save';
  }

  /** The Endless page of the level picker. */
  endlessTab() {
    const now = this.list === 'endless' && !this.single ? this.race.levelIndex : this.lastAt('endless');
    const go = (n) => {
      closeDialog();
      if (this.list === 'endless' && !this.single) this.race.goTo(n - 1); else this.startEndless(n - 1);
    };
    const number = h('input', { type: 'number', min: 1, max: 999999999, step: 1, value: now + 1, 'aria-label': 'Level number' });
    const play = (e) => { e.preventDefault(); go(Math.max(1, Math.min(999999999, Math.floor(+number.value) || 1))); };
    const seen = endless.recent().filter((n) => n <= now + 1);
    return [
      h('p', { class: 'about' }, 'A new level every time. Each one is put together from parts of the main levels and tested before you see it. A number always gives the same level, so you can go back to one you liked.'),
      h('form', { class: 'jump', onsubmit: play }, h('label', {}, 'Level ', number), h('button', { class: 'primary' }, 'Play')),
      seen.length > 0 && h('div', { class: 'grid' }, seen.map((n) => {
        const level = endless.levels.get(n), c = h('canvas');
        drawThumb(c, level);
        const save = h('button', { disabled: this.kept.has(level), onclick: async () => { await this.keep(level); save.disabled = this.kept.has(level); if (save.disabled) save.textContent = 'Saved'; } }, this.kept.has(level) ? 'Saved' : 'Save to My levels');
        return h('div', { class: `card${n === now + 1 ? ' current' : ''}` }, h('button', { onclick: () => go(n) }, c, h('span', {}, `${n.toLocaleString()}. ${level.name}`)), h('small', {}, save));
      })),
    ].filter(Boolean);
  }

  startSingle(level) {
    this.single = level;
    this.files = null;
    this.race = new Race(() => level, 1);
  }

  setSpeed(n) {
    this.speed = Math.max(1, Math.min(5, n));
    [...$('g-speeds').children].forEach((b, i) => b.setAttribute('aria-pressed', String(i + 1 === this.speed)));
  }
  setSound(on) { $('g-sound').setAttribute('aria-pressed', String(on)); }
  setMusic(on) { $('g-music').setAttribute('aria-pressed', String(on)); }
  pick(i) {
    this.selected = i;
    this.rows.forEach((r, k) => r.li.classList.toggle('picked', k === i));
  }
  toggleWins(on = !this.showWins) {
    this.showWins = on;
    $('g-tab-title').textContent = on ? 'Grand wins' : 'Standings';
    $('g-wins').textContent = on ? 'Standings' : 'Grand wins';
  }

  key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); if (e.target.tagName === 'BUTTON') e.target.blur(); this.race.addWave(); }
    else if (k === 'r') this.race.restart();
    else if (k === 'n') this.race.skip();
    else if (k === 'm') this.setSound(sound.toggle());
    else if (k === 'b') this.setMusic(music.toggle());
    else if (k === 'h') this.toggleWins();
    else if (k === '+' || k === '=') this.setSpeed(this.speed + 1);
    else if (k === '-') this.setSpeed(this.speed - 1);
    else if (k === 'f') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); }
    else if (k >= '1' && k <= '8') {
      // Same as the original: a number picks the colour, again for its sparkle twin.
      const i = +k - 1;
      this.pick(this.selected === i ? i + 8 : i);
    }
  }

  pointerdown(e) {
    if (!this.race.level) return;
    const [x, y] = this.view.toBoard(e.clientX, e.clientY);
    const { w, h: H } = this.race.level.board;
    if (x > 0 && x < w && y > -40 && y < H) this.race.drop(this.selected, x);
  }
  pointermove(e) { this.lean = [e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5]; }
  pointerleave() { this.lean = null; }

  // ---------- events ----------

  onLevel() {
    const { level, levelIndex } = this.race, t = themeOf(level);
    this.view.setLevel(level);
    this.popups = [];
    if (!this.single) localStorage.setItem(`ballrace.at.${this.list}`, levelIndex);
    const style = document.documentElement.style, bg = luminance(t.backdrop);
    const ink = contrast(bg, luminance('#14201d')) > contrast(bg, 1) ? '#14201d' : '#fbfaf4';
    // The accent has to read against both the backdrop and the text, so take
    // the level's most vivid material that does, before any plain one.
    const accent = [t.rubber, t.paints[0].color, t.paints[1].color, t.solid.color, t.cupInk]
      .find((c) => contrast(luminance(c), bg) > 1.7 && contrast(luminance(c), luminance(ink)) > 1.5) || t.rubber;
    style.setProperty('--bg', t.backdrop);
    style.setProperty('--ink', ink);
    style.setProperty('--accent', accent);
    style.setProperty('--accent-ink', contrast(luminance(accent), luminance('#14201d')) > contrast(luminance(accent), 1) ? '#14201d' : '#ffffff');
    $('g-round').textContent = this.single ? 'Trying a single level' : this.files ? `${LIST_LABELS[this.list]}, level ${levelIndex + 1} of ${this.race.count}` : `Endless, level ${(levelIndex + 1).toLocaleString()}`;
    this.saveButton();
    $('g-level').textContent = level.name;
    $('g-blurb').textContent = level.blurb || '';
    $('podium').hidden = true;
    this.banner(level.name, `${this.race.active.length} marbles left, lowest score goes out`);
  }

  banner(title, sub) { $('banner').replaceChildren(h('div', {}, h('b', {}, title), h('span', {}, sub))); }

  handle(e) {
    const { view, race } = this, W = race.level?.board.w;
    const pan = () => Math.max(-0.8, Math.min(0.8, (e.x / W) * 1.6 - 0.8));
    switch (e.kind) {
      case 'level': this.onLevel(); break;
      case 'wait': $('podium').hidden = true; this.banner('Building a level', 'It is tested before you see it, so this can take a few seconds'); break;
      case 'hit': playHit(e.speed, pan(), false); break;
      case 'clack': playHit(e.speed, pan(), true); break;
      case 'kick': view.kick(e.ref); view.burst(e.x, e.y, '#fff3c4', 5, 160); playKick(pan()); break;
      case 'warp': view.burst(e.x, e.y, '#a04df0', 8, 140, { g: 0 }); view.burst(e.tx, e.ty, '#f5a524', 8, 140, { g: 0 }); playWarp(pan()); break;
      case 'cup':
        if (!e.counted) break;
        view.hitCup(e.cup);
        playCup(e.score, e.extra, pan());
        view.burst(e.x, race.level.board.h - race.level.cupHeight, MARBLES[e.type].color, e.score >= 20 ? 18 : 5, e.score >= 20 ? 380 : 190, { z: 46 });
        if (this.popups.length < 60) this.popups.push({ x: e.x, y: race.level.board.h - race.level.cupHeight, text: e.extra ? '+1 marble' : `+${e.score}`, big: e.score >= 20, type: e.type, t: 0 });
        break;
      case 'out': {
        for (const [x, y] of e.spots) view.burst(x, y, MARBLES[e.type].color, 16, 300);
        if (race.winner === null) this.banner(`${MARBLES[e.type].name} is out`, `Finished ${ordinal(e.place)} with ${race.scores[e.type]} points`);
        playOut();
        break;
      }
      case 'win': this.onWin(e.type); break;
    }
  }

  onWin(type) {
    const m = MARBLES[type];
    $('banner').replaceChildren();
    if (!this.single) store.addWin(m.key);
    const wins = store.wins[m.key] || 0, total = Object.values(store.wins).reduce((a, n) => a + n, 0);
    const next = this.race.levelIndex + 1;
    const upNext = this.single ? null : this.files ? store.levels[this.files[next % this.files.length]] : endless.levels.get(next + 1) || { name: 'the next level' };
    $('podium').replaceChildren(h('div', {}, chip(type), h('b', {}, `${m.name} wins!`),
      h('p', {}, this.single ? `${this.race.scores[type]} points` : `Grand win number ${wins}, with ${this.race.scores[type]} points. ${total} ${total === 1 ? 'race' : 'races'} run so far.`),
      h('ol', {}, this.race.standings.slice(1, 4).map((t, i) => h('li', {}, `${ordinal(i + 2)}`, chip(t), MARBLES[t].name, ` ${this.race.scores[t]}`))),
      upNext && h('p', { class: 'next' }, `Everyone is back in for ${upNext.name}.`),
      h('button', { class: 'primary', onclick: () => this.race.next() }, this.single ? 'Race again' : 'Next race')));
    $('podium').hidden = false;
    playWin();
  }

  // ---------- per frame ----------

  frame(dt) {
    const { race, view } = this;
    if (!race) return;
    tickAudio(dt);
    race.step(dt * (race.phase === 'run' ? this.speed : 1));
    for (const e of race.drainEvents()) this.handle(e);
    if (!race.level) {
      if (endless.failed) this.banner('Endless is not available', 'This browser could not build the levels. Pick another list under Levels.');
      return;
    }
    if (race.phase === 'run' && $('banner').firstChild) $('banner').replaceChildren();

    // The scene leans a few degrees toward the pointer.
    const [lx, ly] = this.lean || [0, 0], ease = 1 - Math.exp(-dt * 4);
    view.sway.x += (lx * 0.16 - view.sway.x) * ease;
    view.sway.y += (-ly * 0.1 - view.sway.y) * ease;
    view.place();

    if (race.phase === 'over' && Math.random() < dt * 60) {
      const c = MARBLES[Math.floor(Math.random() * 8)].color;
      view.spark(Math.random() * view.W, -30, c, { vx: (Math.random() - 0.5) * 120, vy: 60, g: 130, life: 3.4, size: 6, z: 70 });
    }
    view.frame(race.world, dt * this.speed);

    const cover = race.phase === 'out' ? (race.clock - 3.05) / 0.35 : race.phase === 'intro' ? 1 - race.clock / 0.4 : race.phase === 'wait' ? 1 : 0;
    $('cover').style.opacity = Math.max(0, Math.min(1, cover));
    this.drawPopups(dt);
    if ((this.hudClock = (this.hudClock || 0) - dt) <= 0) { this.hudClock = 0.1; this.hud(); }
  }

  drawPopups(dt) {
    const g = this.app.ctx;
    g.textAlign = 'center';
    g.lineJoin = 'round';
    this.popups = this.popups.filter((p) => (p.t += dt) < 1);
    for (const p of this.popups) {
      const [x, y] = this.view.toScreen(p.x, p.y, 46);
      const size = p.big ? 40 : 21;
      g.globalAlpha = Math.min(1, (1 - p.t) * 2.5);
      g.font = `800 ${size}px "Barlow Condensed", sans-serif`;
      const yy = y - 8 - 46 * (1 - (1 - p.t) ** 3);
      g.lineWidth = 5; g.strokeStyle = '#14201d'; g.strokeText(p.text, x, yy);
      g.fillStyle = MARBLES[p.type].style === 'bw' ? '#ffffff' : '#fff6dc'; g.fillText(p.text, x, yy);
    }
    g.globalAlpha = 1;
  }

  hud() {
    const { race } = this, l = race.level;
    const left = Math.ceil(Math.max(0, l.roundTime - race.roundClock));
    $('g-time').textContent = race.phase === 'run' || race.phase === 'intro' ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Now';
    $('g-meter').style.transform = `scaleX(${race.progress.toFixed(3)})`;
    $('g-fill').textContent = `${race.onBoard} of ${l.ballLimit} marbles on the board. A full board ends the round early.`;

    const quiet = waiting();
    if (quiet !== this.quiet) {
      this.quiet = quiet;
      $('g-tip').textContent = quiet ? 'Click anywhere to turn on the sound.' : 'Pick a marble on the right, then click the board to drop one.';
    }

    const counts = MARBLES.map(() => 0);
    for (const b of race.world.balls) counts[b.type]++;
    const wins = (i) => store.wins[MARBLES[i].key] || 0;
    const order = this.showWins ? MARBLES.map((_, i) => i).sort((a, b) => wins(b) - wins(a) || a - b) : race.standings;
    const last = race.active.length > 1 ? race.standings[race.active.length - 1] : -1;
    order.forEach((t, i) => {
      const r = this.rows[t];
      r.li.style.transform = `translateY(calc(var(--row) * ${i}))`;
      r.li.style.order = i;
      r.pos.textContent = i + 1;
      r.s.textContent = this.showWins ? wins(t) : race.scores[t];
      r.w.textContent = !this.showWins && wins(t) ? `★${wins(t)}` : '';
      r.c.textContent = this.showWins || race.isOut(t) ? '' : `×${counts[t]}`;
      r.li.classList.toggle('out', !this.showWins && race.isOut(t));
      r.li.classList.toggle('danger', !this.showWins && t === last && race.phase === 'run' && race.progress > 0.5);
    });
  }
}
