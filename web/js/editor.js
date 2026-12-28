// Level editor. Edits happen on the same 3D view the race uses, so what you
// build is exactly what you play, and marbles can run while you edit.

import {
  PIECES, CUP_PRESETS, blankLevel, bounds, clamp, cloneLevel, cup, cupLayout, curvePoints, getPoints, mirrorPiece,
  normalizeLevel, rotatePiece, round1, scalePiece, segDist, serializeLevel, setPoint, slugify, translate,
} from './level.js';
import { World } from './physics.js';
import { stressSteps, verdicts, HEAT } from './stress.js';
import { THEMES } from './themes.js';
import { store } from './storage.js';
import { traceImage } from './trace.js';
import { $, h, toast, openDialog, closeDialog, dialogTop, ask, levelPicker } from './ui.js';

const DRAFT = 'ballrace.draft';
const poly = (n, a0) => Array.from({ length: n }, (_, i) => [Math.cos(a0 + (i * Math.PI * 2) / n), Math.sin(a0 + (i * Math.PI * 2) / n)]);

// Block presets as unit shapes in a -1..1 box.
const SHAPES = {
  wedge: { label: 'Wedge', pts: [[-1, -1], [1, 0], [-1, 1]] },
  ramp: { label: 'Ramp', pts: [[-1, -1], [1, 0.55], [1, 1], [-1, 0]] },
  diamond: { label: 'Diamond', pts: poly(4, -Math.PI / 2) },
  hexagon: { label: 'Hexagon', pts: poly(6, -Math.PI / 2) },
  box: { label: 'Box', pts: [[-1, -1], [1, -1], [1, 1], [-1, 1]] },
};

const icon = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const solid = (d) => icon(`<path d="${d}" fill="currentColor" stroke="none"/>`);
const TOOLS = [
  ['Edit'],
  ['select', 'Select', 'V', icon('<path d="M6 3l12 9-6 1-3 6z" fill="currentColor"/>'), 'Click or drag a box to select. Drag to move. Shift adds to the selection.'],
  ['erase', 'Erase', 'E', icon('<path d="M5 15l8-9 6 5-8 9H8z"/>'), 'Click or drag over pieces to remove them.'],
  ['Pegs and rails'],
  ['peg', 'Peg', 'P', icon('<circle cx="12" cy="12" r="5" fill="currentColor"/>'), 'Click to place a peg. Drag to paint a line of them.'],
  ['field', 'Peg field', 'F', icon('<g fill="currentColor" stroke="none"><circle cx="6" cy="6" r="2"/><circle cx="14" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="12" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="14" cy="18" r="2"/></g>'), 'Drag a box to fill it with pegs. They keep clear of other pieces.'],
  ['bar', 'Bar', 'B', icon('<path d="M4 8l16 8" stroke-width="5"/>'), 'Drag from one end to the other.'],
  ['curve', 'Curve', 'C', icon('<path d="M4 6c2 10 10 12 16 11" stroke-width="4"/>'), 'Drag end to end, then pull the middle handle to bend it.'],
  ['Solid blocks'],
  ['wedge', 'Wedge', '1', solid('M4 4l16 8-16 8z'), 'Drag out the size. Good against the side rails.'],
  ['ramp', 'Ramp', '2', solid('M3 5l18 11v4L3 13z'), 'Drag out the size.'],
  ['diamond', 'Diamond', '3', solid('M12 2l8 10-8 10-8-10z'), 'Drag out the size.'],
  ['hexagon', 'Hexagon', '4', solid('M12 2l9 5v10l-9 5-9-5V7z'), 'Drag out the size.'],
  ['box', 'Box', '5', solid('M4 6h16v12H4z'), 'Drag out the size. Flat tops can hold marbles, so tilt it a little.'],
  ['polygon', 'Draw shape', '6', icon('<path d="M4 9l7-6 9 7-4 10-9-2z"/>'), 'Click to add corners. Click the first corner or press Enter to finish.'],
  ['Moving parts'],
  ['bumper', 'Bumper', 'U', icon('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3" fill="currentColor"/>'), 'Click to place. It kicks marbles away.'],
  ['spinner', 'Spinner', 'S', icon('<path d="M12 3v18M3 12h18" stroke-width="3.4"/>'), 'Click to place. Drag the arm tip to set its length and angle.'],
  ['slider', 'Slider', 'L', icon('<path d="M8 12h8" stroke-width="5"/><path d="M4 8l-3 4 3 4M20 8l3 4-3 4" stroke-width="1.8"/>'), 'Drag end to end, then drag the arrow handle to set how far it travels.'],
  ['belt', 'Belt', 'K', icon('<rect x="2" y="8" width="20" height="8" rx="4"/><path d="M8 12h7M13 10l2 2-2 2" stroke-width="1.8"/>'), 'Drag end to end. Its top carries marbles along.'],
  ['fan', 'Fan', 'A', icon('<path d="M4 20h16M8 16V6M12 16V3M16 16V6"/>'), 'Click to place. Drag the arrow to aim it and set its reach.'],
  ['portal', 'Portal', 'O', icon('<circle cx="7" cy="16" r="4.5"/><circle cx="17" cy="8" r="4.5"/>'), 'Drag from the entrance to the exit.'],
];
const TOOL = Object.fromEntries(TOOLS.filter((t) => t.length > 1).map(([id, label, key, , hint]) => [id, { label, key, hint }]));
const DRAGGED = ['bar', 'curve', 'slider', 'belt', 'portal'];

const same = (a, b) => {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 0.6;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((v, i) => same(v, b[i]));
  if (a && b && typeof a === 'object') { const k = Object.keys(a); return k.length === Object.keys(b).length && k.every((q) => same(a[q], b[q])); }
  return a === b;
};

export class Editor {
  constructor(app) {
    this.app = app;
    this.view = app.view;
    this.sel = new Set();
    this.tool = 'select';
    this.undoStack = []; this.redoStack = [];
    this.mirror = false; this.snap = true; this.grid = 10;
    this.fieldOpts = { sx: 72, sy: 58, r: 7, clear: 27, stagger: true };
    this.clip = [];
    this.dirty = false;
    this.#buildChrome();
  }

  // ---------- chrome ----------

  #buildChrome() {
    this.toolButtons = {};
    for (const t of TOOLS) {
      if (t.length === 1) { $('e-tools').append(h('h3', {}, t[0])); continue; }
      const [id, label, key, svg, hint] = t;
      const b = h('button', { title: hint, onclick: () => this.setTool(id) });
      b.innerHTML = svg;
      b.append(h('span', {}, label), h('kbd', {}, key));
      this.toolButtons[id] = b;
      $('e-tools').append(b);
    }
    const on = (id, fn) => { $(id).onclick = fn; };
    on('e-back', () => this.app.show('game'));
    on('e-new', () => this.newLevel());
    on('e-open', () => this.openPicker());
    on('e-save', () => this.save());
    on('e-saveas', () => this.save(true));
    on('e-import', () => $('file-json').click());
    on('e-export', () => this.exportFile());
    on('e-image', () => $('file-image').click());
    on('e-help', () => this.help());
    on('e-undo', () => this.undo());
    on('e-redo', () => this.redo());
    on('e-fit', () => this.fit());
    on('e-live', () => this.toggleLive());
    on('e-stress', () => this.stress());
    on('e-play', () => this.app.show('game', cloneLevel(this.level)));
    document.querySelector('.menu').addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') e.currentTarget.open = false; });
    $('e-mirror').onchange = (e) => { this.mirror = e.target.checked; };
    $('e-snap').checked = this.snap;
    $('e-snap').onchange = (e) => { this.snap = e.target.checked; };
    $('e-grid').onchange = (e) => { this.grid = +e.target.value; };
    $('e-name').onchange = (e) => this.edit(() => { this.level.name = e.target.value.trim() || 'Untitled'; });
    $('file-json').onchange = (e) => this.importFile(e.target);
    $('file-image').onchange = (e) => this.traceDialog(e.target);
  }

  region(w, hgt) { return { x: 176, y: 56, w: Math.max(200, w - 476), h: Math.max(200, hgt - 110) }; }

  /** Opens a level file by name, or a level object as a new unsaved level. */
  enter(file) {
    this.view.tilt = 0; this.view.sway = { x: 0, y: 0 };
    this.fit();
    if (file?.pieces && !this.dirty) { this.load(file); this.#markDirty(); }
    else if (file && file !== this.file && !this.dirty) this.load(store.levels[file], file);
    else if (!this.level) {
      let draft = null;
      try { draft = JSON.parse(localStorage.getItem(DRAFT)); if (draft) draft.level = normalizeLevel(draft.level); } catch { draft = null; }
      if (draft) { this.load(draft.level, draft.file); this.#markDirty(); toast('Picked up your unsaved work.'); }
      else this.load(store.levels[store.playlists.main[0]] || blankLevel(), store.playlists.main[0] || null);
    } else {
      if (file && file !== this.file) toast('Still editing your unsaved level. Save it before opening another.');
      this.#rebuild();
    }
    this.setTool('select');
  }
  leave() { this.stopLive(); this.stressRun = null; }

  load(level, file = null) {
    this.stopLive();
    this.level = cloneLevel(level);
    this.file = file;
    this.undoStack = []; this.redoStack = [];
    this.sel.clear();
    this.draft = null;
    this.clearReport();
    this.dirty = false;
    localStorage.removeItem(DRAFT);
    this.#rebuild();
    this.fit();
    this.#status();
    this.inspect();
  }

  #rebuild() {
    this.view.setLevel(this.level, { merge: false });
    this.view.tilt = 0;
    this.view.place();
    this.world?.setLevel(this.level);
    $('e-name').value = this.level.name;
  }

  #status() {
    $('e-status').textContent = this.dirty ? 'Unsaved changes' : this.file ? `Saved as ${this.file}` : 'Not saved yet';
    $('e-undo').disabled = !this.undoStack.length;
    $('e-redo').disabled = !this.redoStack.length;
  }
  #markDirty() {
    this.dirty = true;
    clearTimeout(this.draftTimer);
    this.draftTimer = setTimeout(() => {
      if (!this.dirty) return;
      try { localStorage.setItem(DRAFT, JSON.stringify({ file: this.file, level: this.level })); } catch { /* storage full: the draft is only a safety net */ }
    }, 400);
    this.#status();
  }

  // ---------- undo ----------

  /** Remember the state before a change. Call once per gesture. */
  checkpoint(key = null) {
    // Repeated tweaks of the same slider collapse into one undo step.
    const now = performance.now();
    if (key && key === this.lastKey && now - this.lastAt < 900) { this.lastAt = now; return; }
    this.lastKey = key; this.lastAt = now;
    this.undoStack.push(JSON.stringify(this.level));
    if (this.undoStack.length > 200) this.undoStack.shift();
    this.redoStack = [];
  }
  /** One whole change: checkpoint, mutate, rebuild. */
  edit(fn, { key = null, inspect = true } = {}) {
    this.checkpoint(key);
    fn();
    this.changed();
    if (inspect) this.inspect();
  }
  changed() {
    this.clearReport();
    this.#rebuild();
    this.#markDirty();
  }
  #restore(from, to) {
    if (!from.length) return;
    to.push(JSON.stringify(this.level));
    this.level = JSON.parse(from.pop());
    this.lastKey = null;
    this.sel.clear();
    this.draft = null;
    this.changed();
    this.inspect();
  }
  undo() { this.#restore(this.undoStack, this.redoStack); }
  redo() { this.#restore(this.redoStack, this.undoStack); }

  // ---------- mirror twins ----------

  get axis() { return this.level.board.w / 2; }

  /** For each index, the piece that is its exact mirror image (if any). */
  twinsOf(indices) {
    const out = new Map();
    if (!this.mirror) return out;
    for (const i of indices) {
      const m = cloneLevel(this.level.pieces[i]);
      mirrorPiece(m, this.axis);
      const j = this.level.pieces.findIndex((p, k) => k !== i && p.type === m.type && this.#looksSame(p, m));
      if (j >= 0 && !indices.has(j)) out.set(i, j);
    }
    return out;
  }
  #looksSame(a, b) {
    if (a.type === 'block') {
      // Corner order may start anywhere, so compare as sets of points.
      return a.pts.length === b.pts.length && a.surface === b.surface && a.pts.every((q) => b.pts.some((r) => same(q, r)));
    }
    return same(getPoints(a), getPoints(b)) || (a.type === 'bar' && same(getPoints(a), getPoints(b).reverse()));
  }
  syncTwins(twins) {
    for (const [i, j] of twins) {
      const m = cloneLevel(this.level.pieces[i]);
      mirrorPiece(m, this.axis);
      this.level.pieces[j] = m;
    }
  }

  // ---------- tools ----------

  setTool(id) {
    if (this.draft?.kind === 'polygon') this.draft = null;
    this.tool = id;
    for (const [k, b] of Object.entries(this.toolButtons)) b.setAttribute('aria-pressed', String(k === id));
    if (id !== 'select') this.sel.clear();
    this.#hint(id === 'select' ? '' : TOOL[id].hint);
    this.view.canvas.style.cursor = id === 'select' ? 'default' : 'crosshair';
    this.inspect();
  }
  #hint(text) { $('e-hint').replaceChildren(...(text ? [h('span', {}, text)] : [])); }

  snapPt(x, y, e) {
    if (!this.snap || e?.altKey) return [round1(x), round1(y)];
    const g = this.grid, W = this.level.board.w;
    let sx = Math.round(x / g) * g;
    if (Math.abs(x - this.axis) < g * 0.6) sx = this.axis; // the centre line is always a snap target
    if (Math.abs(x) < g * 0.6) sx = 0;
    if (Math.abs(x - W) < g * 0.6) sx = W;
    return [sx, Math.round(y / g) * g];
  }

  /** Screen pixels to board units at the current zoom. */
  px(n) { const a = this.view.toBoard(0, 0), b = this.view.toBoard(100, 0); return (n * (b[0] - a[0])) / 100; }

  hit(x, y, tol = this.px(6)) {
    let best = -1, bd = tol;
    this.level.pieces.forEach((p, i) => {
      const d = p.type === 'spinner' ? this.#spinnerDist(p, x, y) : PIECES[p.type].dist(p, x, y);
      const score = d < 0 ? d * 0.001 : d;
      if (score <= bd) { bd = score; best = i; }
    });
    return best;
  }
  #spinnerDist(p, x, y) {
    let d = Math.hypot(x - p.x, y - p.y) - Math.max(p.r * 2, 12);
    for (let k = 0; k < p.arms; k++) {
      const a = p.angle + (k * Math.PI * 2) / p.arms;
      d = Math.min(d, segDist(x, y, p.x, p.y, p.x + Math.cos(a) * p.len, p.y + Math.sin(a) * p.len) - p.r);
    }
    return d;
  }

  add(pieces, { select = true } = {}) {
    const start = this.level.pieces.length;
    for (const p of pieces) {
      this.level.pieces.push(p);
      if (!this.mirror) continue;
      const m = cloneLevel(p);
      mirrorPiece(m, this.axis);
      // A piece on the centre line is its own mirror image.
      if (!this.#looksSame(p, m)) this.level.pieces.push(m);
    }
    this.sel = new Set(select ? pieces.map((p) => this.level.pieces.indexOf(p)) : []);
    return start;
  }

  makeShape(id, x0, y0, x1, y1) {
    if (Math.abs(x1 - x0) < 14 && Math.abs(y1 - y0) < 14) { x0 -= 50; x1 = x0 + 100; y0 -= 50; y1 = y0 + 100; }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2, ry = Math.abs(y1 - y0) / 2;
    // Dragging right-to-left flips the shape, so wedges can face either way.
    const pts = SHAPES[id].pts.map(([a, b]) => [round1(cx + a * rx), round1(cy + b * ry)]);
    return { type: 'block', pts: rx < 0 ? pts.reverse() : pts };
  }

  makeDragged(id, x0, y0, x1, y1) {
    const p = PIECES[id].make(x0, y0);
    if (Math.hypot(x1 - x0, y1 - y0) < 14) return p;
    Object.assign(p, { x1: x0, y1: y0, x2: x1, y2: y1 });
    if (id === 'curve') {
      // Start as a dip, so it reads as a curve straight away.
      p.mx = round1((x0 + x1) / 2 - Math.sign(x1 - x0) * Math.abs(y1 - y0) * 0.2);
      p.my = round1((y0 + y1) / 2 + Math.abs(x1 - x0) * 0.18);
    }
    return p;
  }

  makeField(x0, y0, x1, y1) {
    const { sx, sy, r, clear, stagger } = this.fieldOpts, out = [];
    [x0, x1] = [Math.min(x0, x1), Math.max(x0, x1)];
    [y0, y1] = [Math.min(y0, y1), Math.max(y0, y1)];
    if (this.mirror) x0 = Math.max(x0, x1 > this.axis && x0 < this.axis ? this.level.board.w - x1 : x0);
    const n = Math.max(0, Math.floor((x1 - x0) / sx)), off = (x1 - x0 - n * sx) / 2;
    const bottom = this.level.board.h - this.level.cupHeight - 20;
    let row = 0;
    for (let y = y0; y <= Math.min(y1, bottom) + 0.01; y += sy, row++) {
      const odd = stagger && row % 2 === 1;
      for (let i = 0; i <= n - (odd ? 1 : 0); i++) {
        const x = x0 + off + i * sx + (odd ? sx / 2 : 0);
        if (x < r + 14 || x > this.level.board.w - r - 14) continue;
        if (this.level.pieces.some((p) => p.type !== 'fan' && PIECES[p.type].dist(p, x, y) - r < clear)) continue;
        out.push({ type: 'peg', x: round1(x), y: round1(y), r });
      }
    }
    return out;
  }

  // ---------- handles ----------

  /** Draggable handles for the current selection, in board units. */
  handles() {
    const out = [], L = this.level;
    if (this.tool !== 'select') return out;
    if (this.sel.size === 1) {
      const i = [...this.sel][0], p = L.pieces[i];
      const pts = getPoints(p);
      if (p.type === 'block' || pts.length > 1) pts.forEach(([x, y], k) => out.push({ x, y, kind: 'point', move: (nx, ny) => setPoint(p, k, nx, ny), k }));
      if (p.type === 'block') {
        pts.forEach(([x, y], k) => {
          const [bx, by] = pts[(k + 1) % pts.length];
          if (Math.hypot(bx - x, by - y) > this.px(44)) out.push({ x: (x + bx) / 2, y: (y + by) / 2, kind: 'insert', k: k + 1, move: (nx, ny) => setPoint(p, k + 1, nx, ny) });
        });
      }
      if (p.type === 'peg' || p.type === 'bumper') {
        const f = PIECES[p.type].fields[0];
        out.push({ x: p.x + p.r, y: p.y, kind: 'size', move: (nx, ny) => { p.r = clamp(Math.round(Math.hypot(nx - p.x, ny - p.y)), f.min, f.max); } });
      }
      if (p.type === 'spinner') {
        out.push({ x: p.x + Math.cos(p.angle) * p.len, y: p.y + Math.sin(p.angle) * p.len, kind: 'size', free: true, move: (nx, ny, e) => {
          p.len = clamp(Math.round(Math.hypot(nx - p.x, ny - p.y)), 20, 220);
          p.angle = this.#angle(Math.atan2(ny - p.y, nx - p.x), e);
        } });
      }
      if (p.type === 'fan') {
        out.push({ x: p.x + Math.cos(p.angle) * p.len, y: p.y + Math.sin(p.angle) * p.len, kind: 'size', free: true, move: (nx, ny, e) => {
          p.len = clamp(Math.round(Math.hypot(nx - p.x, ny - p.y)), 40, 700);
          p.angle = this.#angle(Math.atan2(ny - p.y, nx - p.x), e);
        } });
        out.push({ x: p.x - Math.sin(p.angle) * (p.w / 2), y: p.y + Math.cos(p.angle) * (p.w / 2), kind: 'size', free: true, move: (nx, ny) => {
          p.w = clamp(Math.round(2 * Math.abs(-(nx - p.x) * Math.sin(p.angle) + (ny - p.y) * Math.cos(p.angle))), 30, 300);
        } });
      }
      if (p.type === 'slider') {
        const mx = (p.x1 + p.x2) / 2, my = (p.y1 + p.y2) / 2;
        const shift = this.px(26);
        out.push({ x: mx + p.dx / 2, y: my + p.dy / 2 + (Math.abs(p.dx) < 60 ? shift : 0), kind: 'travel', move: (nx, ny) => { p.dx = clamp(Math.round(2 * (nx - mx)), -700, 700); p.dy = clamp(Math.round(2 * (ny - my)), -700, 700); if (Math.abs(p.dy) < 12) p.dy = 0; } });
      }
    }
    if (this.sel.size) {
      const b = this.selBounds(), one = this.sel.size === 1 ? L.pieces[[...this.sel][0]].type : null;
      if (!['peg', 'bumper', 'spinner', 'fan'].includes(one)) {
        const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
        out.push({ x: cx, y: b.y0 - this.px(30), kind: 'rotate', free: true, cx, cy });
        out.push({ x: b.x1 + this.px(10), y: b.y1 + this.px(10), kind: 'scale', free: true, cx: b.x0, cy: b.y0 });
      }
    } else {
      const s = L.spawn, free = { free: true };
      out.push({ x: s.x, y: 16, kind: 'spawn', ...free, move: (nx) => { s.x = clamp(Math.abs(nx - this.axis) < 8 ? this.axis : Math.round(nx), 0, L.board.w); } });
      for (const k of [-1, 1]) out.push({ x: s.x + k * s.spread, y: 16, kind: 'spread', ...free, move: (nx) => { s.spread = clamp(Math.round(Math.abs(nx - s.x)), 0, L.board.w / 2); } });
      const cups = cupLayout(L);
      for (let i = 1; i < cups.length; i++) {
        out.push({ x: cups[i].x0, y: L.board.h - L.cupHeight, kind: 'divider', ...free, move: (nx) => this.#moveDivider(i, nx) });
      }
    }
    return out;
  }
  #angle(a, e) {
    const step = e?.shiftKey ? Math.PI / 12 : Math.PI / 180;
    return Math.round(Math.round(a / step) * step * 1000) / 1000;
  }
  #moveDivider(i, x) {
    const cups = cupLayout(this.level), total = this.level.cups.reduce((a, c) => a + c.w, 0), W = this.level.board.w;
    const min = this.level.ballRadius * 2 + 14;
    const nx = clamp(x, cups[i - 1].x0 + min, cups[i].x1 - min);
    const set = (k, w) => { this.level.cups[k].w = Math.round((w / W) * total * 1000) / 1000; };
    set(i - 1, nx - cups[i - 1].x0);
    set(i, cups[i].x1 - nx);
    const n = cups.length;
    if (this.mirror && i !== n - i) {
      // Keep the matching divider on the other side in step.
      this.level.cups[n - i].w = this.level.cups[i - 1].w;
      this.level.cups[n - 1 - i].w = this.level.cups[i].w;
    }
  }

  selBounds() {
    const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (const i of this.sel) {
      const q = bounds(this.level.pieces[i]);
      b.x0 = Math.min(b.x0, q.x0); b.y0 = Math.min(b.y0, q.y0); b.x1 = Math.max(b.x1, q.x1); b.y1 = Math.max(b.y1, q.y1);
    }
    return b;
  }

  handleAt(x, y) {
    const r = this.px(11);
    let best = null, bd = r;
    for (const q of this.handles()) {
      const d = Math.hypot(q.x - x, q.y - y) + (q.kind === 'insert' ? this.px(2) : 0);
      if (d < bd) { bd = d; best = q; }
    }
    return best;
  }

  // ---------- pointer ----------

  pointerdown(e) {
    document.activeElement?.blur?.();
    this.view.canvas.setPointerCapture(e.pointerId);
    const [x, y] = this.view.toBoard(e.clientX, e.clientY);
    if (e.button === 1 || e.button === 2 || this.spaceDown) {
      this.drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, pan: { ...this.view.pan } };
      return;
    }
    if (e.button !== 0) return;
    const [gx, gy] = this.snapPt(x, y, e);

    if (this.tool === 'select') return this.#selectDown(e, x, y);
    if (this.tool === 'erase') { this.checkpoint(); this.drag = { kind: 'erase', n: 0 }; this.#erase(x, y); return; }
    if (this.tool === 'polygon') {
      if (!this.draft) this.draft = { kind: 'polygon', pts: [[gx, gy]], cur: [gx, gy] };
      else {
        const [fx, fy] = this.draft.pts[0];
        if (this.draft.pts.length >= 3 && Math.hypot(x - fx, y - fy) < this.px(12)) this.finishPolygon();
        else if (!same(this.draft.pts.at(-1), [gx, gy])) this.draft.pts.push([gx, gy]);
      }
      return;
    }
    if (this.tool === 'peg') {
      this.checkpoint();
      this.drag = { kind: 'paint', x: gx, y: gy };
      this.add([PIECES.peg.make(gx, gy)], { select: false });
      this.changed();
      return;
    }
    if (['bumper', 'spinner', 'fan'].includes(this.tool)) {
      const p = PIECES[this.tool].make(gx, gy);
      this.edit(() => this.add([p]), { inspect: false });
      this.#backToSelect();
      this.drag = { kind: 'move', last: [gx, gy], origin: [gx, gy], start: this.#snapshot(), twins: this.twinsOf(this.sel), moved: true };
      return;
    }
    this.drag = { kind: 'draw', x: gx, y: gy, cx: gx, cy: gy };
  }

  #backToSelect() {
    const keep = this.sel;
    this.setTool('select');
    this.sel = keep;
    this.inspect();
  }
  #snapshot() { return new Map([...this.sel].map((i) => [i, cloneLevel(this.level.pieces[i])])); }

  #selectDown(e, x, y) {
    const q = this.handleAt(x, y);
    if (q) {
      if (q.kind === 'point' && e.altKey && this.#removeCorner(q.k)) return;
      this.checkpoint();
      const twins = this.twinsOf(this.sel);
      if (q.kind === 'insert') this.level.pieces[[...this.sel][0]].pts.splice(q.k, 0, [q.x, q.y]);
      this.drag = { kind: 'handle', q, twins, start: this.#snapshot(), moved: q.kind === 'insert', a0: Math.atan2(y - q.cy, x - q.cx), d0: Math.hypot(x - q.cx, y - q.cy) };
      return;
    }
    const i = this.hit(x, y);
    if (i < 0) {
      if (!e.shiftKey) this.sel.clear();
      this.drag = { kind: 'marquee', x, y, cx: x, cy: y, base: new Set(this.sel) };
      this.inspect();
      return;
    }
    if (e.shiftKey) { if (this.sel.has(i)) this.sel.delete(i); else this.sel.add(i); } else if (!this.sel.has(i)) this.sel = new Set([i]);
    this.inspect();
    if (!this.sel.has(i)) return;
    if (e.ctrlKey || e.metaKey) {
      this.checkpoint();
      this.#duplicateInPlace();
      this.drag = { kind: 'move', last: [x, y], origin: [x, y], start: this.#snapshot(), twins: new Map(), moved: true };
      return;
    }
    this.drag = { kind: 'move', last: [x, y], origin: [x, y], start: this.#snapshot(), twins: this.twinsOf(this.sel), moved: false };
  }

  #removeCorner(k) {
    const i = [...this.sel][0], p = this.level.pieces[i];
    if (p.type !== 'block' || p.pts.length <= 3) return false;
    const twins = this.twinsOf(this.sel);
    this.edit(() => { p.pts.splice(k, 1); this.syncTwins(twins); });
    return true;
  }

  pointermove(e) {
    const [x, y] = this.view.toBoard(e.clientX, e.clientY);
    this.mouse = [x, y];
    const d = this.drag;
    if (!d) {
      if (this.draft) this.draft.cur = this.snapPt(x, y, e);
      if (this.tool === 'select') {
        const q = this.handleAt(x, y);
        this.hover = q ? -1 : this.hit(x, y);
        this.view.canvas.style.cursor = q ? (q.kind === 'divider' || q.kind === 'spread' || q.kind === 'spawn' ? 'ew-resize' : 'grab') : this.hover >= 0 ? 'move' : 'default';
      }
      return;
    }
    const [gx, gy] = this.snapPt(x, y, e);
    if (d.kind === 'pan') {
      const k = this.px(1);
      this.view.pan.x = d.pan.x - (e.clientX - d.sx) * k;
      this.view.pan.y = d.pan.y + (e.clientY - d.sy) * k;
      this.view.place();
    } else if (d.kind === 'erase') this.#erase(x, y);
    else if (d.kind === 'paint') {
      const step = Math.max(this.fieldOpts.sx * 0.5, 34);
      if (Math.hypot(gx - d.x, gy - d.y) >= step) {
        d.x = gx; d.y = gy;
        this.add([PIECES.peg.make(gx, gy)], { select: false });
        this.changed();
      }
    } else if (d.kind === 'draw' || d.kind === 'marquee') {
      [d.cx, d.cy] = d.kind === 'draw' ? [gx, gy] : [x, y];
      if (d.kind === 'marquee') {
        const [x0, x1, y0, y1] = [Math.min(d.x, x), Math.max(d.x, x), Math.min(d.y, y), Math.max(d.y, y)];
        this.sel = new Set(d.base);
        this.level.pieces.forEach((p, i) => { const b = bounds(p); if (b.x0 >= x0 && b.x1 <= x1 && b.y0 >= y0 && b.y1 <= y1) this.sel.add(i); });
      }
    } else if (d.kind === 'move') this.#dragMove(d, x, y, e);
    else if (d.kind === 'handle') this.#dragHandle(d, x, y, gx, gy, e);
  }

  #dragMove(d, x, y, e) {
    if (!d.moved && Math.hypot(x - d.origin[0], y - d.origin[1]) < this.px(4)) return;
    if (!d.moved) { this.checkpoint(); d.moved = true; }
    // Snap the piece's first point, not the raw offset,
    // so pieces land on the grid even if they started off it.
    const a = getPoints([...d.start.values()][0])[0];
    let dx = x - d.origin[0], dy = y - d.origin[1];
    if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
    const [sx, sy] = this.snapPt(a[0] + dx, a[1] + dy, e);
    dx = e.shiftKey && dx === 0 ? 0 : sx - a[0];
    dy = e.shiftKey && dy === 0 ? 0 : sy - a[1];
    for (const [i, p] of d.start) {
      const c = cloneLevel(p);
      translate(c, dx, dy);
      this.level.pieces[i] = c;
    }
    this.#live(d);
  }

  #dragHandle(d, x, y, gx, gy, e) {
    const { q } = d;
    if (q.kind === 'rotate' || q.kind === 'scale') {
      for (const [i, p] of d.start) {
        const c = cloneLevel(p);
        if (q.kind === 'rotate') {
          const step = e.shiftKey ? Math.PI / 12 : Math.PI / 180;
          rotatePiece(c, q.cx, q.cy, Math.round((Math.atan2(y - q.cy, x - q.cx) - d.a0) / step) * step);
        } else scalePiece(c, q.cx, q.cy, clamp(Math.hypot(x - q.cx, y - q.cy) / (d.d0 || 1), 0.1, 10));
        this.level.pieces[i] = c;
      }
    } else if (q.free) q.move(x, y, e);
    else q.move(gx, gy, e);
    d.moved = true;
    this.#live(d);
  }

  /** Cheap refresh while dragging: only the touched pieces are rebuilt. */
  #live(d) {
    this.syncTwins(d.twins);
    this.clearReport();
    if (d.q?.kind === 'divider') this.view.setLevel(this.level, { merge: false });
    else for (const i of [...this.sel, ...d.twins.values()]) this.view.updatePiece(i);
    this.world?.setLevel(this.level);
  }

  pointerup(e) {
    const d = this.drag;
    this.drag = null;
    if (!d) return;
    if (d.kind === 'draw') {
      const { x, y, cx, cy } = d;
      let made;
      if (this.tool === 'field') made = this.makeField(x, y, cx, cy);
      else if (SHAPES[this.tool]) made = [this.makeShape(this.tool, x, y, cx, cy)];
      else if (DRAGGED.includes(this.tool)) made = [this.makeDragged(this.tool, x, y, cx, cy)];
      if (!made?.length) { if (this.tool === 'field') toast('No room for pegs there. Drag a larger area.'); return; }
      const field = this.tool === 'field';
      this.edit(() => {
        const twins = field && this.mirror;
        // A mirrored field can produce the same peg twice near the centre.
        if (twins) made = made.filter((p) => p.x <= this.axis + 0.5);
        this.add(made, { select: !field });
      }, { inspect: false });
      if (field) this.inspect(); else this.#backToSelect();
    } else if (d.kind === 'marquee') this.inspect();
    else if (d.kind === 'paint') this.inspect();
    else if (d.kind === 'erase') { if (!d.n) this.undoStack.pop(); this.#status(); } else if (d.kind === 'move' || d.kind === 'handle') {
      if (d.moved) { this.changed(); this.inspect(); } else if (d.kind === 'handle') this.undoStack.pop();
    }
  }
  pointercancel(e) { this.pointerup(e); }

  #erase(x, y) {
    const i = this.hit(x, y, this.px(8));
    if (i < 0) return;
    const twins = this.twinsOf(new Set([i]));
    const gone = new Set([i, ...twins.values()]);
    this.level.pieces = this.level.pieces.filter((_, k) => !gone.has(k));
    this.drag.n++;
    this.changed();
  }

  dblclick(e) {
    if (this.tool !== 'select') return;
    const [x, y] = this.view.toBoard(e.clientX, e.clientY);
    const q = this.handleAt(x, y);
    if (q?.kind === 'point') this.#removeCorner(q.k);
  }
  contextmenu(e) { e.preventDefault(); }

  wheel(e) {
    e.preventDefault();
    const before = this.view.toBoard(e.clientX, e.clientY);
    this.view.zoom = clamp(this.view.zoom * Math.exp(-e.deltaY * 0.0014), 0.4, 8);
    this.view.place();
    const after = this.view.toBoard(e.clientX, e.clientY);
    this.view.pan.x += before[0] - after[0];
    this.view.pan.y -= before[1] - after[1];
    this.view.place();
  }
  fit() { this.view.zoom = 1; this.view.pan = { x: 0, y: 0 }; this.view.place(); }

  finishPolygon() {
    const pts = this.draft?.pts;
    this.draft = null;
    if (!pts || pts.length < 3) return;
    this.edit(() => this.add([{ type: 'block', pts }]), { inspect: false });
    this.#backToSelect();
  }

  // ---------- selection actions ----------

  selected() { return [...this.sel].map((i) => this.level.pieces[i]); }

  /** Change the selected pieces and their mirror twins in one step. */
  editSel(fn, opts) {
    const twins = this.twinsOf(this.sel);
    this.edit(() => { this.selected().forEach(fn); this.syncTwins(twins); }, opts);
  }
  remove() {
    if (!this.sel.size) return;
    const gone = new Set([...this.sel, ...this.twinsOf(this.sel).values()]);
    this.edit(() => { this.level.pieces = this.level.pieces.filter((_, i) => !gone.has(i)); this.sel.clear(); });
  }
  #duplicateInPlace() {
    const copies = this.selected().map(cloneLevel), n = this.level.pieces.length;
    this.level.pieces.push(...copies);
    this.sel = new Set(copies.map((_, i) => n + i));
    this.changed();
  }
  duplicate() {
    if (!this.sel.size) return;
    this.edit(() => {
      this.#duplicateInPlace();
      this.selected().forEach((p) => translate(p, 20, 20));
    });
  }
  copy() { this.clip = this.selected().map(cloneLevel); if (this.clip.length) toast(`Copied ${this.clip.length} ${this.clip.length === 1 ? 'piece' : 'pieces'}`); }
  paste() {
    if (!this.clip.length) return;
    const ps = this.clip.map(cloneLevel);
    this.setTool('select');
    this.edit(() => {
      const n = this.level.pieces.length;
      ps.forEach((p) => translate(p, 20, 20));
      this.level.pieces.push(...ps);
      this.sel = new Set(ps.map((_, i) => n + i));
    });
    this.clip = ps.map(cloneLevel);
  }
  flip() {
    if (!this.sel.size) return;
    const b = this.selBounds();
    this.editSel((p) => mirrorPiece(p, (b.x0 + b.x1) / 2));
  }
  copyAcross() {
    this.edit(() => {
      const n = this.level.pieces.length, ms = this.selected().map((p) => { const m = cloneLevel(p); mirrorPiece(m, this.axis); return m; });
      this.level.pieces.push(...ms);
      ms.forEach((_, i) => this.sel.add(n + i));
    });
  }
  /** Line up the selected pieces, or space them evenly. */
  align(how) {
    const items = [...this.sel].map((i) => { const b = bounds(this.level.pieces[i]); return { p: this.level.pieces[i], cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2 }; });
    this.edit(() => {
      const k = how === 'row' || how === 'spreadY' ? 'cy' : 'cx';
      const mv = (it, v) => translate(it.p, k === 'cx' ? v - it.cx : 0, k === 'cy' ? v - it.cy : 0);
      if (how === 'centre') { const b = this.selBounds(), dx = this.axis - (b.x0 + b.x1) / 2; items.forEach((it) => translate(it.p, dx, 0)); } else if (how === 'row' || how === 'column') {
        const mean = items.reduce((a, it) => a + it[k], 0) / items.length;
        items.forEach((it) => mv(it, mean));
      } else {
        items.sort((a, b) => a[k] - b[k]);
        const a = items[0][k], step = (items.at(-1)[k] - a) / (items.length - 1);
        items.forEach((it, i) => mv(it, a + i * step));
      }
    });
  }

  // ---------- keyboard ----------

  key(e) {
    const typing = e.target.matches?.('input:not([type="checkbox"]):not([type="range"]), textarea, select');
    const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    const run = (fn) => { e.preventDefault(); fn(); };
    if (mod && k === 's') return run(() => { document.activeElement?.blur?.(); this.save(e.shiftKey); });
    if (mod && k === 'o') return run(() => this.openPicker());
    if (typing) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.target.blur(); return; }
    if (mod) {
      const map = { z: () => (e.shiftKey ? this.redo() : this.undo()), y: () => this.redo(), d: () => this.duplicate(), c: () => this.copy(), v: () => this.paste(),
        x: () => { this.copy(); this.remove(); }, a: () => { this.setTool('select'); this.sel = new Set(this.level.pieces.keys()); this.inspect(); } };
      if (map[k]) run(map[k]);
      return;
    }
    if (e.altKey) return;
    if (k === 'f5') return run(() => $('e-play').click());
    if (k === 'delete' || k === 'backspace') {
      if (this.draft?.pts.length) return run(() => { this.draft.pts.pop(); if (!this.draft.pts.length) this.draft = null; });
      return run(() => this.remove());
    }
    if (k === 'escape') { if (this.draft) this.draft = null; else if (this.tool !== 'select') this.setTool('select'); else { this.sel.clear(); this.inspect(); } return; }
    if (k === 'enter' && this.draft) return run(() => this.finishPolygon());
    if (k.startsWith('arrow') && this.sel.size) {
      const s = e.shiftKey ? this.grid : 1, d = { arrowleft: [-s, 0], arrowright: [s, 0], arrowup: [0, -s], arrowdown: [0, s] }[k];
      return run(() => this.editSel((p) => translate(p, ...d), { key: 'nudge' }));
    }
    if (k === ' ') return run(() => { this.spaceDown = true; addEventListener('keyup', () => { this.spaceDown = false; }, { once: true }); });
    if (k === 'm') { $('e-mirror').click(); return; }
    if (k === 'g') { $('e-snap').click(); return; }
    if (k === '0') return this.fit();
    if (k === 't') return this.toggleLive();
    if (k === 'y') return this.stress();
    if (k === 'h' && this.sel.size) return this.flip();
    const t = Object.entries(TOOL).find(([, v]) => v.key.toLowerCase() === k);
    if (t) this.setTool(t[0]);
  }

  // ---------- inspector ----------

  inspect() {
    this.#status();
    const box = $('e-inspector'), top = box.scrollTop;
    const kids = this.report && !this.sel.size && this.tool === 'select' ? this.#reportPanel()
      : this.tool === 'field' ? this.#fieldPanel()
        : this.sel.size ? this.#piecePanel() : this.#levelPanel();
    box.replaceChildren(...kids.flat().filter(Boolean));
    box.scrollTop = top;
  }

  #range(label, get, set, { min, max, step = 1, unit = '', key }) {
    const v = get();
    const range = h('input', { type: 'range', min, max, step, 'aria-label': label }), numb = h('input', { type: 'number', min, max, step, 'aria-label': `${label} value` });
    range.value = v; numb.value = v;
    const go = (raw) => {
      const n = clamp(+raw, min, max);
      if (Number.isNaN(n)) return;
      this.edit(() => set(n), { key, inspect: false });
      this.#status();
    };
    range.oninput = () => { numb.value = range.value; go(range.value); };
    numb.onchange = () => { go(numb.value); range.value = numb.value = get(); };
    return h('label', { class: 'field' }, h('span', {}, label + (unit ? ` (${unit.trim()})` : '')), numb, range);
  }

  #piecePanel() {
    const ps = this.selected(), first = ps[0], one = ps.length === 1;
    const sameType = ps.every((p) => p.type === first.type), out = [];
    out.push(h('h2', {}, one ? PIECES[first.type].label : `${ps.length} pieces`));
    if (one && first.type === 'block') out.push(h('p', {}, 'Drag a corner to reshape. Drag a hollow dot to add a corner, double-click a corner to remove it.'));
    const all = (fn) => { const twins = this.twinsOf(this.sel); this.selected().forEach(fn); this.syncTwins(twins); };
    if (sameType) {
      for (const f of PIECES[first.type].fields) {
        if (f.when && !f.when(first)) continue;
        const key = `f:${f.key}`;
        if (f.kind === 'range') out.push(this.#range(f.label, () => first[f.key] ?? f.min, (v) => all((p) => { p[f.key] = v; }), { ...f, key }));
        else if (f.kind === 'angle') out.push(this.#range(f.label, () => Math.round((first[f.key] * 180) / Math.PI), (v) => all((p) => { p[f.key] = Math.round((v * Math.PI * 1000) / 180) / 1000; }), { min: -180, max: 180, unit: '°', key }));
        else if (f.kind === 'check') out.push(h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!first[f.key], onchange: (e) => { const v = e.target.checked; this.edit(() => all((p) => { p[f.key] = v; })); } }), f.label));
        else if (f.kind === 'select') out.push(this.#surface(f, first, all));
        else if (f.kind === 'paint') out.push(this.#paints(first, all));
      }
    } else if (ps.every((p) => PIECES[p.type].fields.some((f) => f.kind === 'paint'))) out.push(this.#surface(PIECES.block.fields[0], first, all), this.#paints(first, all));
    out.push(h('h3', {}, 'Arrange'), h('div', { class: 'acts' },
      h('button', { onclick: () => this.duplicate(), title: 'Ctrl+D' }, 'Duplicate'),
      h('button', { onclick: () => this.flip(), title: 'H' }, 'Flip'),
      h('button', { onclick: () => this.copyAcross() }, 'Copy across'),
      h('button', { onclick: () => this.align('centre') }, 'Centre'),
      ps.length > 1 && h('button', { onclick: () => this.align('row') }, 'Line up row'),
      ps.length > 1 && h('button', { onclick: () => this.align('column') }, 'Line up column'),
      ps.length > 2 && h('button', { onclick: () => this.align('spreadX') }, 'Space across'),
      ps.length > 2 && h('button', { onclick: () => this.align('spreadY') }, 'Space down'),
      h('button', { onclick: () => this.remove(), title: 'Delete' }, 'Delete')));
    return out;
  }
  #surface(f, first, all) {
    const s = h('select', { 'aria-label': f.label, onchange: (e) => { const v = e.target.value; this.edit(() => all((p) => { if (v === 'solid') delete p.surface; else p.surface = v; })); } }, f.options.map(([v, l]) => h('option', { value: v }, l)));
    s.value = first.surface || 'solid';
    return h('label', { class: 'field wide' }, h('span', {}, f.label), s);
  }
  #paints(first, all) {
    const t = THEMES[this.level.theme] || THEMES.birch;
    const cols = [first.type === 'peg' ? t.peg.color : t.solid.color, t.paints[0].color, t.paints[1].color];
    return h('div', { class: 'field wide' }, h('span', {}, 'Paint'), h('div', { class: 'paints' }, cols.map((c, i) => h('button', {
      style: `background:${c}`, 'aria-label': `Paint ${i + 1}`, 'aria-pressed': String((first.paint || 0) === i),
      onclick: () => this.edit(() => all((p) => { if (i) p.paint = i; else delete p.paint; })),
    }))));
  }

  #fieldPanel() {
    const o = this.fieldOpts;
    const r = (label, key, min, max) => {
      const range = h('input', { type: 'range', min, max }), v = h('input', { type: 'number', min, max });
      range.value = v.value = o[key];
      range.oninput = () => { v.value = o[key] = +range.value; };
      v.onchange = () => { range.value = v.value = o[key] = clamp(+v.value || min, min, max); };
      return h('label', { class: 'field' }, h('span', {}, label), v, range);
    };
    return [h('h2', {}, 'Peg field'), h('p', {}, 'Drag a box on the board to fill it with pegs.'),
      r('Spacing across', 'sx', 30, 200), r('Spacing down', 'sy', 24, 160), r('Peg radius', 'r', 3, 20), r('Gap to other pieces', 'clear', 0, 80),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: o.stagger, onchange: (e) => { o.stagger = e.target.checked; } }), 'Offset every other row'),
      h('p', {}, `Marbles here are ${this.level.ballRadius * 2} wide. Keep gaps at least ${this.level.ballRadius * 2 + 6} so none get stuck.`)];
  }

  #levelPanel() {
    const L = this.level, out = [h('h2', {}, 'Level')];
    const hard = { inspect: false };
    out.push(h('label', { class: 'field wide' }, h('span', {}, 'One-line description'), h('textarea', { maxlength: 140, onchange: (e) => this.edit(() => { L.blurb = e.target.value.trim(); if (!this.level.blurb) delete this.level.blurb; }, hard) }, L.blurb || '')));
    out.push(h('h3', {}, 'Materials'), h('div', { class: 'swatches' }, Object.entries(THEMES).map(([k, t]) => {
      const b = h('button', { title: t.label, 'aria-label': t.label, 'aria-pressed': String(L.theme === k), onclick: () => this.edit(() => { this.level.theme = k; }) });
      for (const c of [t.board, t.solid.color, t.paints[0].color, t.backdrop]) b.append(h('i', { style: `background:${c}` }));
      return b;
    })));
    out.push(h('h3', {}, 'Cups'), this.#cupPanel());
    const f = (label, get, set, o) => this.#range(label, () => get(this.level), (v) => set(this.level, v), { key: label, ...o });
    out.push(h('h3', {}, 'Round'),
      f('Time limit', (l) => l.roundTime, (l, v) => { l.roundTime = v; }, { min: 15, max: 300, step: 5, unit: 's' }),
      f('Full board at', (l) => l.ballLimit, (l, v) => { l.ballLimit = v; }, { min: 20, max: 250, step: 5, unit: 'marbles' }),
      h('h3', {}, 'Physics and size'),
      f('Gravity', (l) => l.gravity, (l, v) => { l.gravity = v; }, { min: 100, max: 3000, step: 50 }),
      f('Marble radius', (l) => l.ballRadius, (l, v) => { l.ballRadius = v; }, { min: 4, max: 24 }),
      f('Board width', (l) => l.board.w, (l, v) => { l.board.w = v; }, { min: 300, max: 2000, step: 10 }),
      f('Board height', (l) => l.board.h, (l, v) => { l.board.h = v; }, { min: 300, max: 3000, step: 10 }),
      f('Cup depth', (l) => l.cupHeight, (l, v) => { l.cupHeight = v; }, { min: 30, max: 200, step: 5 }));
    return out;
  }

  #cupPanel() {
    const cups = this.level.cups;
    const rows = cups.map((c, i) => h('div', {},
      h('input', { type: 'number', min: 0, max: 999, value: c.kind === 'extra' ? '' : c.score, placeholder: '+1', disabled: c.kind === 'extra', 'aria-label': `Cup ${i + 1} points`, onchange: (e) => this.edit(() => { this.level.cups[i].score = clamp(Math.round(+e.target.value) || 0, 0, 999); }) }),
      h('button', { 'aria-pressed': String(c.kind === 'extra'), title: 'Gives an extra marble instead of points', onclick: () => this.edit(() => { this.level.cups[i] = { ...cup(c.kind === 'extra' ? 5 : 'extra'), w: c.w }; }) }, 'Extra'),
      (() => {
        const r = h('input', { type: 'range', min: 0.3, max: 3, step: 0.05, 'aria-label': `Cup ${i + 1} width`, title: 'Width' });
        r.value = c.w;
        r.oninput = () => this.edit(() => { this.level.cups[i].w = +r.value; }, { key: `cup${i}`, inspect: false });
        return r;
      })(),
      h('button', { 'aria-label': `Remove cup ${i + 1}`, disabled: cups.length <= 2, onclick: () => this.edit(() => { this.level.cups.splice(i, 1); }) }, '×')));
    const preset = h('select', { 'aria-label': 'Cup preset', onchange: (e) => { const v = CUP_PRESETS[e.target.value]; if (v) this.edit(() => { this.level.cups = v.map((s) => cup(s)); }); } },
      h('option', { value: '' }, 'Use a preset'), Object.keys(CUP_PRESETS).map((k) => h('option', { value: k }, k)));
    return h('div', { class: 'cups' }, rows, h('div', { class: 'acts' },
      h('button', { disabled: cups.length >= 16, onclick: () => this.edit(() => { this.level.cups.push(cup(5)); }) }, 'Add cup'),
      h('button', { title: 'Copy the left half onto the right half', onclick: () => this.edit(() => { const n = this.level.cups.length; for (let i = 0; i < n >> 1; i++) this.level.cups[n - 1 - i] = { ...this.level.cups[i] }; }) }, 'Match sides')), preset);
  }

  // ---------- testing ----------

  toggleLive() { if (this.world) this.stopLive(); else { this.world = new World(this.level); this.liveGap = 0; this.dropped = 0; $('e-live').setAttribute('aria-pressed', 'true'); $('e-live').textContent = 'Stop marbles'; } }
  stopLive() { this.world = null; $('e-live').setAttribute('aria-pressed', 'false'); $('e-live').textContent = 'Drop marbles'; }

  stress() {
    if (this.stressRun) return;
    this.stopLive();
    this.clearReport();
    this.setTool('select');
    this.sel.clear();
    this.stressRun = stressSteps(normalizeLevel(this.level));
    $('e-stress').disabled = true;
  }
  #stressTick() {
    const until = performance.now() + 14;
    let s;
    do s = this.stressRun.next(); while (!s.done && performance.now() < until);
    this.#hint(s.done ? '' : `Running 600 marbles: ${Math.round(s.value.done * 100)}%`);
    if (!s.done) return;
    this.stressRun = null;
    $('e-stress').disabled = false;
    this.report = s.value;
    this.report.max = [...this.report.heat].sort((a, b) => b - a)[Math.floor(this.report.heat.length * 0.02)] || 1;
    this.inspect();
  }
  clearReport() {
    if (this.stressRun) { this.stressRun = null; $('e-stress').disabled = false; this.#hint(''); }
    if (!this.report) return;
    this.report = null;
    this.inspect();
  }
  #reportPanel() {
    const r = this.report, stat = (v, l) => h('div', {}, h('b', {}, v), h('span', {}, l));
    return [h('h2', {}, 'Stress test'), h('p', {}, `${r.dropped} marbles dropped. Warm areas on the board are the busiest.`),
      h('div', { class: 'report' }, h('ul', {}, verdicts(this.level, r).map(([k, t]) => h('li', { class: k }, t)))),
      h('div', { class: 'stats' }, stat(`${r.median.toFixed(1)} s`, 'typical run'), stat(`${r.fast.toFixed(1)} to ${r.slow.toFixed(1)} s`, 'fast to slow'),
        stat(r.average.toFixed(1), 'points per marble'), stat(`${Math.round(r.extraRate * 100)}%`, 'earn an extra marble')),
      h('div', { class: 'acts' }, h('button', { onclick: () => this.stress() }, 'Run again'), h('button', { onclick: () => this.clearReport() }, 'Done'))];
  }

  // ---------- files ----------

  async #okToDiscard() { return !this.dirty || ask('Discard unsaved changes?', `${this.level.name} has changes that are not saved.`, 'Discard changes'); }

  async newLevel() { if (await this.#okToDiscard()) this.load(blankLevel()); }

  openPicker() {
    levelPicker({ title: 'Open a level', list: 'main', current: this.file, manage: true, onPick: async (f) => { if (await this.#okToDiscard()) this.load(store.levels[f], f); } });
  }

  async save(asCopy = false) {
    const level = normalizeLevel(this.level);
    let file = this.file;
    if (!file || asCopy || !store.levels[file]) {
      if (asCopy) level.name = this.level.name = `${level.name} copy`.slice(0, 60);
      file = store.freeName(level.name);
    }
    try {
      await store.saveLevel(file, level);
    } catch (e) { toast(`Not saved. ${e.message}`, true); return; }
    this.file = file;
    this.dirty = false;
    clearTimeout(this.draftTimer);
    localStorage.removeItem(DRAFT);
    $('e-name').value = this.level.name;
    this.#status();
    toast(store.onDisk ? `Saved to web/levels/${file}` : 'Saved in this browser');
  }

  exportFile() {
    const a = h('a', { href: URL.createObjectURL(new Blob([serializeLevel(normalizeLevel(this.level))], { type: 'application/json' })), download: `${slugify(this.level.name)}.json` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  async importFile(input) {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    try {
      const level = normalizeLevel(JSON.parse(await file.text()));
      if (!(await this.#okToDiscard())) return;
      this.load(level);
      this.#markDirty();
      toast(`Imported ${level.name}`);
    } catch (e) { toast(e instanceof SyntaxError ? 'That file is not valid JSON.' : e.message, true); }
  }

  async traceDialog(input) {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    let img;
    try { img = await createImageBitmap(file); } catch { toast('That file could not be read as an image.', true); return; }
    const L = this.level, o = { threshold: 128, invert: false, detail: 2.5, minArea: 200 };
    const maxW = L.board.w - 120, maxH = L.board.h - L.cupHeight - 200, k = Math.min(maxW / img.width, maxH / img.height);
    const w = Math.max(1, Math.round(img.width * k)), hh = Math.max(1, Math.round(img.height * k));
    const c = document.createElement('canvas');
    c.width = w; c.height = hh;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, w, hh);
    const data = g.getImageData(0, 0, w, hh);
    const out = h('canvas'), info = h('p');
    out.width = w; out.height = hh;
    const og = out.getContext('2d'), t = THEMES[L.theme] || THEMES.birch;
    let polys = [];
    const draw = () => {
      polys = traceImage(data, o);
      og.fillStyle = t.board; og.fillRect(0, 0, w, hh);
      og.globalAlpha = 0.25; og.drawImage(c, 0, 0); og.globalAlpha = 1;
      og.fillStyle = t.solid.color;
      for (const p of polys) { og.beginPath(); p.forEach(([x, y]) => og.lineTo(x, y)); og.fill(); }
      info.textContent = polys.length ? `${polys.length} solid ${polys.length === 1 ? 'block' : 'blocks'}, ${polys.reduce((a, p) => a + p.length, 0)} corners` : 'Nothing found. Move the darkness slider or trace the light areas.';
      add.disabled = !polys.length;
    };
    const slider = (label, key, min, max, step) => { const r = h('input', { type: 'range', min, max, step }); r.value = o[key]; r.oninput = () => { o[key] = +r.value; draw(); }; return h('label', { class: 'field wide' }, h('span', {}, label), r); };
    const add = h('button', { class: 'primary', onclick: () => {
      closeDialog();
      const ox = (L.board.w - w) / 2, oy = 100;
      this.setTool('select');
      this.edit(() => {
        const n = this.level.pieces.length;
        for (const p of polys) this.level.pieces.push({ type: 'block', pts: p.map(([x, y]) => [round1(x + ox), round1(y + oy)]) });
        this.sel = new Set(polys.map((_, i) => n + i));
      });
      toast('Added as solid blocks. Drag to move, or use the corner handle to resize.');
    } }, 'Add to level');
    openDialog(dialogTop('Trace an image'), h('div', { class: 'trace' }, out, h('div', {},
      slider('Darkness', 'threshold', 5, 250, 1), slider('Simplify outline', 'detail', 0.8, 14, 0.2), slider('Ignore specks smaller than', 'minArea', 20, 4000, 20),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: (e) => { o.invert = e.target.checked; draw(); } }), 'Trace the light areas instead'),
      info, h('div', { style: 'margin-top:16px' }, add))));
    draw();
  }

  help() {
    const rows = [['Ctrl+Z / Ctrl+Y', 'Undo, redo'], ['Ctrl+C / V / X / D', 'Copy, paste, cut, duplicate'], ['Ctrl+drag', 'Drag out a copy'], ['Arrows, Shift+arrows', 'Nudge by 1, or by a grid step'],
      ['Shift while moving', 'Keep to a straight line'], ['Shift while rotating', 'Turn in 15° steps'], ['Alt while dragging', 'Ignore the grid'], ['Double-click a corner', 'Remove it from a block'], ['H', 'Flip the selection'],
      ['M', 'Mirror mode: edits happen on both sides'], ['G', 'Snap to grid'], ['Wheel, right-drag', 'Zoom, pan'], ['0', 'Fit the board'], ['T', 'Drop marbles while you edit'], ['Y', 'Stress test'], ['F5', 'Race this level'], ['Ctrl+S', 'Save']];
    openDialog(dialogTop('Shortcuts'), h('table', {}, rows.map(([a, b]) => h('tr', {}, h('td', {}, h('kbd', {}, a)), h('td', {}, b)))));
  }

  // ---------- per frame ----------

  frame(dt) {
    if (this.stressRun) this.#stressTick();
    if (this.world) {
      this.liveGap -= dt;
      if (this.liveGap <= 0 && this.world.balls.length < 45) { this.world.addBall(this.dropped++ % 18); this.liveGap = 0.14; }
      this.world.step(dt);
      for (const e of this.world.drainEvents()) { if (e.kind === 'cup') this.view.hitCup(e.cup); if (e.kind === 'kick') this.view.kick(e.ref); }
    }
    this.view.frame(this.world, dt, this.world ? this.world.time : 0);
    this.#overlay();
  }

  #overlay() {
    const g = this.app.ctx, v = this.view, L = this.level, r = v.region;
    const S = (x, y) => v.toScreen(x, y);
    g.save();
    g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
    const path = (pts, close) => { g.beginPath(); pts.forEach(([x, y], i) => { const q = S(x, y); if (i) g.lineTo(...q); else g.moveTo(...q); }); if (close) g.closePath(); };

    if (this.report) this.#heatmap(g, S);

    const light = (THEMES[L.theme] || THEMES.birch).board;
    const dark = parseInt(light.slice(1, 3), 16) + parseInt(light.slice(3, 5), 16) + parseInt(light.slice(5, 7), 16) < 380;
    if (this.snap && this.px(this.grid) && this.grid / this.px(1) > 7) {
      const [x0, y0] = S(0, 0), [x1, y1] = S(L.board.w, L.board.h);
      const s = (x1 - x0) / L.board.w;
      g.beginPath();
      for (let x = this.grid; x < L.board.w; x += this.grid) { const q = Math.round(x0 + x * s) + 0.5; g.moveTo(q, y0); g.lineTo(q, y1); }
      for (let y = this.grid; y < L.board.h; y += this.grid) { const q = Math.round(y0 + y * s) + 0.5; g.moveTo(x0, q); g.lineTo(x1, q); }
      g.strokeStyle = dark ? 'rgba(255,255,255,.07)' : 'rgba(10,30,40,.07)'; g.lineWidth = 1; g.stroke();
    }
    if (this.mirror) { path([[this.axis, 0], [this.axis, L.board.h - L.cupHeight]]); g.setLineDash([8, 6]); g.strokeStyle = '#ff8a1f'; g.lineWidth = 1.5; g.stroke(); g.setLineDash([]); }

    if (this.hover >= 0 && !this.sel.has(this.hover) && !this.drag && this.tool === 'select') this.#outline(g, S, L.pieces[this.hover], 'rgba(255,255,255,.9)', 2);
    for (const i of this.sel) this.#outline(g, S, L.pieces[i], '#ffb52e', 3);
    if (this.mirror && this.sel.size && !this.drag) for (const j of this.twinsOf(this.sel).values()) this.#outline(g, S, L.pieces[j], 'rgba(255,181,46,.55)', 2);

    const d = this.drag;
    if (d?.kind === 'marquee') {
      const [ax, ay] = S(d.x, d.y), [bx, by] = S(d.cx, d.cy);
      g.fillStyle = 'rgba(255,181,46,.15)'; g.strokeStyle = '#ffb52e'; g.lineWidth = 1.5;
      g.fillRect(ax, ay, bx - ax, by - ay); g.strokeRect(ax, ay, bx - ax, by - ay);
    }
    if (d?.kind === 'draw') {
      const ghosts = this.tool === 'field' ? this.makeField(d.x, d.y, d.cx, d.cy) : SHAPES[this.tool] ? [this.makeShape(this.tool, d.x, d.y, d.cx, d.cy)] : [this.makeDragged(this.tool, d.x, d.y, d.cx, d.cy)];
      for (const p of ghosts) {
        this.#outline(g, S, p, '#ffb52e', 2, true);
        if (this.mirror) { const m = cloneLevel(p); mirrorPiece(m, this.axis); this.#outline(g, S, m, 'rgba(255,181,46,.6)', 2, true); }
      }
    }
    if (this.draft?.kind === 'polygon') {
      path([...this.draft.pts, this.draft.cur]); g.strokeStyle = '#ffb52e'; g.lineWidth = 3; g.stroke();
      this.draft.pts.forEach(([x, y], i) => this.#knob(g, ...S(x, y), i === 0 ? 7 : 5, i === 0 ? '#2f9e5b' : '#ffb52e'));
    }
    if (!this.world && !this.report && (!d || d.kind === 'handle')) this.#drawHandles(g, S);
    g.restore();
  }

  #knob(g, x, y, r, fill) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); g.lineWidth = 2; g.strokeStyle = '#1c2226'; g.stroke(); }

  #drawHandles(g, S) {
    const list = this.handles();
    const spawn = list.find((q) => q.kind === 'spawn');
    if (spawn) {
      const { x, spread } = this.level.spawn, a = S(x - spread, 16), b = S(x + spread, 16);
      g.strokeStyle = '#1c2226'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
      g.strokeStyle = '#ffb52e'; g.lineWidth = 4; g.stroke();
      g.font = '600 13px Barlow, sans-serif'; g.textAlign = 'center';
      const [tx, ty] = S(x, 16);
      g.lineWidth = 4; g.strokeStyle = '#1c2226'; g.strokeText('Marbles drop here', tx, ty + 24); g.fillStyle = '#fff'; g.fillText('Marbles drop here', tx, ty + 24);
    }
    for (const q of list) {
      const [x, y] = S(q.x, q.y);
      if (q.kind === 'insert') { g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.fillStyle = 'rgba(28,34,38,.55)'; g.fill(); g.strokeStyle = '#ffb52e'; g.lineWidth = 2; g.stroke(); } else if (q.kind === 'divider') { g.fillStyle = '#1c2226'; g.fillRect(x - 6, y - 9, 12, 18); g.fillStyle = '#ffb52e'; g.fillRect(x - 4, y - 7, 8, 14); } else if (q.kind === 'rotate') {
        this.#knob(g, x, y, 9, '#fff');
        g.beginPath(); g.arc(x, y, 4.2, -0.6, 4); g.strokeStyle = '#1c2226'; g.lineWidth = 2; g.stroke();
      } else if (q.kind === 'scale') { g.fillStyle = '#fff'; g.strokeStyle = '#1c2226'; g.lineWidth = 2; g.fillRect(x - 6, y - 6, 12, 12); g.strokeRect(x - 6, y - 6, 12, 12); } else if (q.kind === 'travel') {
        this.#knob(g, x, y, 9, '#4db6ff');
        g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x + 4, y); g.moveTo(x + 1, y - 3); g.lineTo(x + 4, y); g.lineTo(x + 1, y + 3); g.strokeStyle = '#1c2226'; g.lineWidth = 2; g.stroke();
      } else this.#knob(g, x, y, 6.5, q.kind === 'size' ? '#4db6ff' : '#ffb52e');
    }
  }

  #outline(g, S, p, color, width, fill = false) {
    if (!p) return;
    const u = 1 / this.px(1);
    g.strokeStyle = color; g.lineWidth = width; g.lineJoin = g.lineCap = 'round';
    const circle = (x, y, r) => { const [a, b] = S(x, y); g.beginPath(); g.arc(a, b, r * u, 0, 7); g.stroke(); };
    const capsule = (pts, r) => {
      // Two strokes make an even outline round any thick path.
      const draw = () => { g.beginPath(); pts.forEach(([x, y], i) => { const q = S(x, y); if (i) g.lineTo(...q); else g.moveTo(...q); }); g.stroke(); };
      g.save(); g.globalAlpha *= fill ? 0.75 : 0.45; g.lineWidth = r * 2 * u + (fill ? 0 : width * 2); draw(); g.restore();
    };
    if (p.type === 'peg' || p.type === 'bumper') circle(p.x, p.y, p.r + 1);
    else if (p.type === 'block') { g.beginPath(); p.pts.forEach(([x, y], i) => { const q = S(x, y); if (i) g.lineTo(...q); else g.moveTo(...q); }); g.closePath(); g.stroke(); if (fill) { g.save(); g.globalAlpha = 0.4; g.fillStyle = color; g.fill(); g.restore(); } } else if (p.type === 'curve') capsule(curvePoints(p), p.r);
    else if (p.type === 'spinner') circle(p.x, p.y, p.len + p.r + 2);
    else if (p.type === 'portal') { circle(p.x1, p.y1, p.r + 5); circle(p.x2, p.y2, p.r + 5); g.save(); g.setLineDash([6, 6]); g.beginPath(); g.moveTo(...S(p.x1, p.y1)); g.lineTo(...S(p.x2, p.y2)); g.stroke(); g.restore(); } else if (p.type === 'fan') {
      const c = Math.cos(p.angle), s = Math.sin(p.angle), q = (a, b) => S(p.x + a * c - b * s, p.y + a * s + b * c), w = p.w / 2;
      g.beginPath(); g.moveTo(...q(-16, -w)); g.lineTo(...q(p.len, -w)); g.lineTo(...q(p.len, w)); g.lineTo(...q(-16, w)); g.closePath(); g.stroke();
    } else {
      capsule([[p.x1, p.y1], [p.x2, p.y2]], p.r);
      if (p.type === 'slider') {
        g.save(); g.setLineDash([6, 6]); g.globalAlpha *= 0.8;
        for (const k of [-0.5, 0.5]) { g.beginPath(); g.moveTo(...S(p.x1 + p.dx * k, p.y1 + p.dy * k)); g.lineTo(...S(p.x2 + p.dx * k, p.y2 + p.dy * k)); g.stroke(); }
        g.restore();
      }
    }
  }

  #heatmap(g, S) {
    const r = this.report, L = this.level;
    const [x0, y0] = S(0, 0), [x1] = S(HEAT, 0), s = x1 - x0 + 0.5;
    for (let i = 0; i < r.heat.length; i++) {
      const v = Math.min(1, r.heat[i] / r.max);
      if (v < 0.04) continue;
      const x = i % r.cols, y = (i / r.cols) | 0;
      if ((y + 1) * HEAT > L.board.h - L.cupHeight * 0.5) continue;
      g.fillStyle = `hsla(${52 - v * 48}, 100%, ${56 - v * 6}%, ${0.12 + v * 0.55})`;
      g.fillRect(x0 + x * (s - 0.5), y0 + y * (s - 0.5), s, s);
    }
    for (const q of r.spots.slice(0, 12)) {
      const [x, y] = S(q.x, q.y), rad = 14 + Math.min(26, q.n);
      g.lineWidth = 6; g.strokeStyle = '#fff'; g.beginPath(); g.arc(x, y, rad, 0, 7); g.stroke();
      g.lineWidth = 3.5; g.strokeStyle = '#e02b1d'; g.stroke();
    }
    g.font = '700 17px "Barlow Condensed", sans-serif'; g.textAlign = 'center';
    cupLayout(L).forEach((c, i) => {
      const [x, y] = S((c.x0 + c.x1) / 2, L.board.h - L.cupHeight - 10), t = `${Math.round((100 * r.cups[i]) / Math.max(1, r.finished))}%`;
      g.lineWidth = 5; g.strokeStyle = '#1c2226'; g.strokeText(t, x, y); g.fillStyle = '#fff'; g.fillText(t, x, y);
    });
  }
}
