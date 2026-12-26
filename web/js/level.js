// Level format (v2), the piece registry, and the v1 importer.
//
// Coordinates are board units: x right, y DOWN, origin at the board's top-left
// corner. The side rails sit on x=0 and x=width, so levels never store walls.
//
// Every piece type is described once in PIECES. The editor, renderer, mirror
// tool and physics compiler all read from here, so adding a piece type starts
// with adding an entry below.

export const FORMAT = 2;

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const round1 = (v) => Math.round(v * 10) / 10;
const TAU = Math.PI * 2;

export function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 ? clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

export function pointInPoly(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function polyArea(pts) {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1];
  return a / 2;
}

/** Sample a quadratic ramp into points. The middle point lies ON the curve. */
export function curvePoints(p, n = 18) {
  const cx = 2 * p.mx - (p.x1 + p.x2) / 2, cy = 2 * p.my - (p.y1 + p.y2) / 2;
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([u * u * p.x1 + 2 * u * t * cx + t * t * p.x2, u * u * p.y1 + 2 * u * t * cy + t * t * p.y2]);
  }
  return out;
}

/** Where a slider is at time t: offset and velocity along its travel. */
export function sliderPhase(p, time) {
  const w = TAU / Math.max(0.5, p.period);
  const a = w * time + (p.phase || 0) * TAU;
  return { k: Math.sin(a) * 0.5, v: Math.cos(a) * 0.5 * w };
}

// Restitution / friction for each surface choice.
export const SURFACES = {
  solid: { label: 'Solid', e: 0.3, f: 0.35 },
  bouncy: { label: 'Bouncy rubber', e: 0.86, f: 0.3 },
  ice: { label: 'Slick ice', e: 0.12, f: 0.0 },
  felt: { label: 'Soft felt', e: 0.04, f: 0.7 },
};

const surface = { key: 'surface', label: 'Surface', kind: 'select', options: Object.entries(SURFACES).map(([v, s]) => [v, s.label]) };
const paint = { key: 'paint', label: 'Paint', kind: 'paint' };
const num = (key, label, min, max, step = 1, unit = '') => ({ key, label, min, max, step, unit, kind: 'range' });

const segPoints = [['x1', 'y1'], ['x2', 'y2']];
const lengthOf = (p) => Math.hypot(p.x2 - p.x1, p.y2 - p.y1);

export const PIECES = {
  peg: {
    label: 'Peg', hint: 'Fixed round peg. Drag to paint a row.',
    make: (x, y) => ({ type: 'peg', x, y, r: 7 }),
    points: [['x', 'y']],
    fields: [num('r', 'Radius', 3, 60), surface, paint],
    dist: (p, x, y) => Math.hypot(x - p.x, y - p.y) - p.r,
    radius: (p) => p.r,
  },
  bar: {
    label: 'Bar', hint: 'Drag from end to end.',
    make: (x, y) => ({ type: 'bar', x1: x - 60, y1: y - 12, x2: x + 60, y2: y + 12, r: 7 }),
    points: segPoints,
    fields: [num('r', 'Half thickness', 3, 40), surface, paint],
    dist: (p, x, y) => segDist(x, y, p.x1, p.y1, p.x2, p.y2) - p.r,
    radius: (p) => p.r,
  },
  curve: {
    label: 'Curve', hint: 'Drag end to end, then pull the middle handle.',
    make: (x, y) => ({ type: 'curve', x1: x - 80, y1: y - 30, mx: x, my: y + 30, x2: x + 80, y2: y - 30, r: 7 }),
    points: [['x1', 'y1'], ['mx', 'my'], ['x2', 'y2']],
    fields: [num('r', 'Half thickness', 3, 40), surface, paint],
    dist: (p, x, y) => {
      const c = curvePoints(p);
      let d = Infinity;
      for (let i = 1; i < c.length; i++) d = Math.min(d, segDist(x, y, c[i - 1][0], c[i - 1][1], c[i][0], c[i][1]));
      return d - p.r;
    },
    radius: (p) => p.r,
  },
  block: {
    label: 'Block', hint: 'Solid polygon.',
    make: (x, y) => ({ type: 'block', pts: [[x, y - 40], [x + 46, y + 30], [x - 46, y + 30]] }),
    points: null, // uses pts
    fields: [surface, paint],
    dist: (p, x, y) => {
      if (pointInPoly(x, y, p.pts)) return -1;
      let d = Infinity;
      for (let i = 0, j = p.pts.length - 1; i < p.pts.length; j = i++) d = Math.min(d, segDist(x, y, ...p.pts[j], ...p.pts[i]));
      return d;
    },
    radius: () => 0,
  },
  bumper: {
    label: 'Bumper', hint: 'Kicks marbles away on contact.',
    make: (x, y) => ({ type: 'bumper', x, y, r: 24, kick: 420 }),
    points: [['x', 'y']],
    fields: [num('r', 'Radius', 10, 70), num('kick', 'Kick', 100, 900, 10)],
    dist: (p, x, y) => Math.hypot(x - p.x, y - p.y) - p.r,
    radius: (p) => p.r,
  },
  spinner: {
    label: 'Spinner', hint: 'Motorised or free-turning wheel.',
    make: (x, y) => ({ type: 'spinner', x, y, arms: 4, len: 60, r: 6, speed: 1.2, angle: 0, free: false }),
    points: [['x', 'y']],
    fields: [
      num('arms', 'Arms', 1, 8), num('len', 'Arm length', 20, 220), num('r', 'Half thickness', 3, 20),
      { key: 'free', label: 'Free-turning (marbles push it)', kind: 'check' },
      { ...num('speed', 'Motor speed', -6, 6, 0.1, ' rad/s'), when: (p) => !p.free },
      { key: 'angle', label: 'Start angle', kind: 'angle' },
    ],
    dist: (p, x, y) => Math.hypot(x - p.x, y - p.y) - p.len - p.r,
    radius: (p) => p.len + p.r,
  },
  slider: {
    label: 'Slider', hint: 'A bar that shuttles back and forth.',
    make: (x, y) => ({ type: 'slider', x1: x - 45, y1: y, x2: x + 45, y2: y, r: 8, dx: 160, dy: 0, period: 4, phase: 0 }),
    points: segPoints,
    fields: [
      num('r', 'Half thickness', 3, 30), num('dx', 'Travel across', -700, 700, 5), num('dy', 'Travel down', -700, 700, 5),
      num('period', 'Cycle', 1, 14, 0.1, ' s'), num('phase', 'Start offset', 0, 1, 0.05),
    ],
    dist: (p, x, y) => segDist(x, y, p.x1, p.y1, p.x2, p.y2) - p.r,
    radius: (p) => p.r,
  },
  belt: {
    label: 'Belt', hint: 'Conveyor. Its top surface carries marbles along.',
    make: (x, y) => ({ type: 'belt', x1: x - 90, y1: y, x2: x + 90, y2: y, r: 12, speed: 160 }),
    points: segPoints,
    fields: [num('r', 'Half thickness', 6, 30), num('speed', 'Belt speed', -500, 500, 10)],
    dist: (p, x, y) => segDist(x, y, p.x1, p.y1, p.x2, p.y2) - p.r,
    radius: (p) => p.r,
  },
  fan: {
    label: 'Fan', hint: 'Blows marbles along its column of air.',
    make: (x, y) => ({ type: 'fan', x, y, angle: -Math.PI / 2, w: 90, len: 220, force: 1300 }),
    points: [['x', 'y']],
    fields: [
      num('w', 'Width', 30, 300, 5), num('len', 'Reach', 40, 700, 5), num('force', 'Force', 100, 3000, 50),
      { key: 'angle', label: 'Direction', kind: 'angle' },
    ],
    dist: (p, x, y) => {
      const c = Math.cos(p.angle), s = Math.sin(p.angle), dx = x - p.x, dy = y - p.y;
      const a = dx * c + dy * s, b = -dx * s + dy * c;
      // Only the housing and a slim band near it are clickable, so the air
      // column does not swallow clicks meant for pieces inside it.
      return Math.hypot(Math.max(-14 - a, a - 10, 0), Math.max(Math.abs(b) - p.w / 2, 0)) - 0.5;
    },
    radius: (p) => p.w / 2,
  },
  portal: {
    label: 'Portal', hint: 'Marbles enter the ring and leave at the exit.',
    make: (x, y) => ({ type: 'portal', x1: x, y1: y, x2: x + 140, y2: y - 120, r: 22 }),
    points: segPoints,
    fields: [num('r', 'Ring radius', 14, 50), { key: 'twoWay', label: 'Works both ways', kind: 'check' }],
    dist: (p, x, y) => Math.min(Math.hypot(x - p.x1, y - p.y1), Math.hypot(x - p.x2, y - p.y2)) - p.r,
    radius: (p) => p.r,
  },
};

/** All [x,y] anchor points of a piece. */
export function getPoints(p) {
  if (p.type === 'block') return p.pts.map((q) => [q[0], q[1]]);
  return PIECES[p.type].points.map(([a, b]) => [p[a], p[b]]);
}

export function setPoint(p, i, x, y) {
  if (p.type === 'block') p.pts[i] = [round1(x), round1(y)];
  else {
    const [a, b] = PIECES[p.type].points[i];
    p[a] = round1(x);
    p[b] = round1(y);
  }
}

export function translate(p, dx, dy) {
  getPoints(p).forEach(([x, y], i) => setPoint(p, i, x + dx, y + dy));
}

const normAngle = (a) => {
  a %= TAU;
  if (a > Math.PI) a -= TAU;
  if (a <= -Math.PI) a += TAU;
  return Math.round(a * 1000) / 1000;
};

export function rotatePiece(p, cx, cy, ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  getPoints(p).forEach(([x, y], i) => setPoint(p, i, cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c));
  if ('angle' in p) p.angle = normAngle(p.angle + ang);
  if (p.type === 'slider') {
    const { dx, dy } = p;
    p.dx = round1(dx * c - dy * s);
    p.dy = round1(dx * s + dy * c);
  }
}

export function scalePiece(p, cx, cy, k) {
  getPoints(p).forEach(([x, y], i) => setPoint(p, i, cx + (x - cx) * k, cy + (y - cy) * k));
  for (const f of PIECES[p.type].fields) {
    if (['r', 'len', 'w'].includes(f.key)) p[f.key] = clamp(round1(p[f.key] * k), f.min, f.max);
  }
}

/** Reflect across the vertical line x = axis. */
export function mirrorPiece(p, axis) {
  getPoints(p).forEach(([x, y], i) => setPoint(p, i, 2 * axis - x, y));
  if (p.type === 'block') p.pts.reverse();
  if (p.type === 'spinner') { p.speed = -p.speed; p.angle = normAngle(Math.PI - p.angle); }
  if (p.type === 'fan') p.angle = normAngle(Math.PI - p.angle);
  if (p.type === 'slider') p.dx = -p.dx;
  if (p.type === 'belt') {
    // Swap the ends so left-to-right stays left-to-right, then run it backwards.
    [p.x1, p.y1, p.x2, p.y2] = [p.x2, p.y2, p.x1, p.y1];
    p.speed = -p.speed;
  }
}

export function bounds(p) {
  let r = PIECES[p.type].radius(p);
  const pts = p.type === 'curve' ? curvePoints(p) : getPoints(p);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return { x0: x0 - r, y0: y0 - r, x1: x1 + r, y1: y1 + r };
}

export const cloneLevel = (l) => JSON.parse(JSON.stringify(l));

export function cup(score, w = 1) {
  return score === 'extra' ? { kind: 'extra', score: 0, w } : { kind: 'score', score, w };
}

export const CUP_PRESETS = {
  'Edges pay': ['extra', 10, 5, 3, 1, 3, 5, 10, 'extra'],
  'Centre pays': [1, 3, 5, 10, 'extra', 10, 5, 3, 1],
  'Long shot': [1, 1, 'extra', 1, 50, 1, 'extra', 1, 1],
  'Even split': [5, 'extra', 5, 10, 5, 'extra', 5],
};

export function blankLevel(name = 'Untitled') {
  return {
    format: FORMAT, name, theme: 'birch',
    board: { w: 800, h: 1000 },
    gravity: 900, ballRadius: 10, ballLimit: 90, roundTime: 75,
    spawn: { x: 400, spread: 150 },
    cupHeight: 70,
    cups: CUP_PRESETS['Edges pay'].map((s) => cup(s)),
    pieces: [],
  };
}

const finite = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** Accept anything level-shaped (v1 or v2) and return a clean v2 level. */
export function normalizeLevel(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('This file is not a level.');
  if (raw.maze && raw.pegs) return fromV1(raw);
  if (!Array.isArray(raw.pieces)) throw new Error('This file is not a level: it has no pieces list.');
  const d = blankLevel();
  const l = {
    format: FORMAT,
    name: String(raw.name || 'Untitled').slice(0, 60),
    theme: String(raw.theme || 'birch'),
    board: { w: clamp(finite(raw.board?.w, 800), 300, 2000), h: clamp(finite(raw.board?.h, 1000), 300, 3000) },
    gravity: clamp(finite(raw.gravity, d.gravity), 100, 3000),
    ballRadius: clamp(finite(raw.ballRadius, d.ballRadius), 4, 24),
    ballLimit: clamp(finite(raw.ballLimit, d.ballLimit), 20, 250),
    roundTime: clamp(finite(raw.roundTime, d.roundTime), 15, 600),
    spawn: { x: finite(raw.spawn?.x, 400), spread: Math.max(0, finite(raw.spawn?.spread, 150)) },
    cupHeight: clamp(finite(raw.cupHeight, d.cupHeight), 30, 200),
    cups: (Array.isArray(raw.cups) && raw.cups.length ? raw.cups : d.cups).map((c) => ({
      kind: c.kind === 'extra' ? 'extra' : 'score',
      score: c.kind === 'extra' ? 0 : clamp(Math.round(finite(c.score, 1)), 0, 999),
      w: clamp(finite(c.w, 1), 0.1, 20),
    })),
    pieces: [],
  };
  if (raw.blurb) l.blurb = String(raw.blurb).slice(0, 140);
  for (const q of raw.pieces) {
    const def = q && PIECES[q.type];
    if (!def) continue;
    const p = { ...def.make(0, 0), ...JSON.parse(JSON.stringify(q)) };
    if (p.type === 'block') {
      p.pts = (Array.isArray(p.pts) ? p.pts : []).filter((v) => Array.isArray(v) && Number.isFinite(v[0]) && Number.isFinite(v[1]));
      if (p.pts.length < 3) continue;
    } else if (!getPoints(p).every(([x, y]) => Number.isFinite(x) && Number.isFinite(y))) continue;
    for (const f of def.fields) if (f.kind === 'range') p[f.key] = clamp(finite(p[f.key], f.min), f.min, f.max);
    if (p.surface && !SURFACES[p.surface]) delete p.surface;
    l.pieces.push(p);
  }
  return l;
}

/** Convert a level from the original pygame version. */
export function fromV1(raw) {
  const m = raw.maze, ox = m.maze_left, oy = m.maze_top;
  const w = m.maze_right - ox, h = m.maze_bottom - oy;
  const X = (v) => round1(v - ox), Y = (v) => round1(v - oy);
  const pieces = [];
  const bars = [...(raw.platforms || []), ...(raw.walls || [])];
  for (const b of bars) {
    const onRail = Math.abs(b.x1 - b.x2) < 1 && (Math.abs(b.x1 - m.maze_left) < 2 || Math.abs(b.x1 - m.maze_right) < 2);
    if (onRail) continue; // the new board has solid side rails built in
    pieces.push({ type: 'bar', x1: X(b.x1), y1: Y(b.y1), x2: X(b.x2), y2: Y(b.y2), r: Math.max(3, b.thickness || 4) });
  }
  for (const p of raw.pegs || []) pieces.push({ type: 'peg', x: X(p.x), y: Y(p.y), r: Math.max(3, p.radius || 5) });
  return normalizeLevel({
    name: String(raw.name || 'Classic').replace(/^\d+\s+/, ''), theme: 'slate', board: { w, h },
    gravity: Array.isArray(raw.gravity) ? raw.gravity[1] : 900,
    ballRadius: raw.ball_radius || 8, ballLimit: raw.ball_limit || 100, roundTime: 90,
    spawn: { x: w / 2, spread: raw.spawn?.x_spread ?? 120 },
    cupHeight: Math.max(45, raw.buckets?.height || 45),
    cups: (raw.buckets?.entries || []).map((e) => ({
      kind: e.score === 0 ? 'extra' : 'score', score: e.score,
      w: Math.max(0.1, e.width_fraction * raw.buckets.entries.length),
    })),
    pieces,
  });
}

/** Cup boundaries in board units: [{x0,x1,...cup}] */
export function cupLayout(level) {
  const total = level.cups.reduce((a, c) => a + c.w, 0);
  let x = 0;
  return level.cups.map((c) => {
    const w = (c.w / total) * level.board.w;
    const out = { ...c, x0: x, x1: x + w };
    x += w;
    return out;
  });
}

/** Compact JSON: one piece per line so level files diff cleanly. */
export function serializeLevel(level) {
  const { pieces, cups, ...head } = level;
  const lines = JSON.stringify(head, null, 2).replace(/\n}$/, '');
  const list = (a) => (a.length ? `[\n${a.map((p) => '    ' + JSON.stringify(p)).join(',\n')}\n  ]` : '[]');
  return `${lines},\n  "cups": ${list(cups)},\n  "pieces": ${list(pieces)}\n}\n`;
}

export function slugify(name) {
  return name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'level';
}
