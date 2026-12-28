// 3D view of a level: solid extruded pieces and glossy marbles on a backboard,
// lit like a product photo. Board units map 1:1 to scene units, with y flipped
// and the origin at the board's centre. Used by both the game and the editor.

import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';
import { mergeGeometries } from '../vendor/three/BufferGeometryUtils.js';
import { curvePoints, sliderPhase, cupLayout, polyArea } from './level.js';
import { themeOf } from './themes.js';
import { MARBLES } from './race.js';

const DEPTH = 26; // how far pieces stand off the board
const FOV = 20;
const MAX_BALLS = 260;
const TAU = Math.PI * 2;

const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpP = new THREE.Vector3(), tmpS = new THREE.Vector3();
const Z = new THREE.Vector3(0, 0, 1), TILT = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0.35, 0));

// ---------- textures ----------

function canvasTexture(w, h, draw, { repeat, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

const shade = (hex, k) => {
  const c = new THREE.Color(hex);
  return '#' + (k >= 0 ? c.lerp(new THREE.Color('#ffffff'), k) : c.lerp(new THREE.Color('#000000'), -k)).getHexString();
};

function marbleTexture(m) {
  return canvasTexture(256, 128, (g, w, h) => {
    if (m.style === 'rainbow') {
      const grad = g.createLinearGradient(0, 0, w, 0);
      ['#e5322d', '#f5891f', '#f6d321', '#37b24d', '#2f7de0', '#8a3fd1', '#e5322d'].forEach((c, i) => grad.addColorStop(i / 6, c));
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
      return;
    }
    if (m.style === 'bw') {
      g.fillStyle = '#f7f5ef'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#17181a';
      for (let i = 0; i < 4; i += 2) g.fillRect((i * w) / 4, 0, w / 4, h);
      return;
    }
    g.fillStyle = m.color; g.fillRect(0, 0, w, h);
    if (m.style === 'plain') {
      // A cat's-eye ribbon, so rolling is visible.
      g.fillStyle = shade(m.color, -0.35);
      g.beginPath(); g.moveTo(0, h * 0.42);
      for (let x = 0; x <= w; x += 8) g.lineTo(x, h * (0.44 + 0.1 * Math.sin((x / w) * TAU * 2)));
      for (let x = w; x >= 0; x -= 8) g.lineTo(x, h * (0.56 + 0.1 * Math.sin((x / w) * TAU * 2 + 0.5)));
      g.fill();
    } else {
      // Sparkle marbles: a broad white swirl and glitter flecks.
      g.strokeStyle = '#ffffff'; g.lineWidth = 17;
      g.beginPath();
      for (let x = -8; x <= w + 8; x += 4) g.lineTo(x, h * (0.5 + 0.22 * Math.sin((x / w) * TAU)));
      g.stroke();
      for (let i = 0; i < 160; i++) {
        g.fillStyle = i % 3 ? 'rgba(255,255,255,.85)' : shade(m.color, 0.5);
        g.fillRect((i * 97.3) % w, (i * 41.7) % h, 2.4, 2.4);
      }
    }
  });
}

function grainTexture(kind, base) {
  return canvasTexture(1024, 1024, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    let s = 7;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    if (kind === 'wood') {
      for (let i = 0; i < 260; i++) {
        const y = rnd() * h, a = 3 + rnd() * 9, f = 1 + rnd() * 2;
        g.strokeStyle = rnd() > 0.4 ? `rgba(120,80,30,${0.03 + rnd() * 0.07})` : `rgba(255,250,235,${0.1 + rnd() * 0.15})`;
        g.lineWidth = 0.6 + rnd() * 2.4;
        g.beginPath();
        const ph = rnd() * 6;
        for (let x = 0; x <= w; x += 32) g.lineTo(x, y + a * Math.sin((x / w) * TAU * f + ph));
        g.stroke();
      }
    } else if (kind === 'speckle') {
      for (let i = 0; i < 5200; i++) {
        g.fillStyle = rnd() > 0.5 ? `rgba(0,0,0,${0.03 + rnd() * 0.08})` : `rgba(255,255,255,${0.04 + rnd() * 0.12})`;
        const r = 0.6 + rnd() * 1.7;
        g.fillRect(rnd() * w, rnd() * h, r, r);
      }
    }
  });
}

// ---------- 2D outlines to solid geometry ----------

function extrude(points, depth = DEPTH, bevel = 2.4, z = 0) {
  const pts = polyArea(points) < 0 ? points : [...points].reverse();
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, -y)));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3, steps: 1,
  });
  if (z) g.translate(0, 0, z);
  return g;
}

/** Outline of a thick path with round ends. */
function strokeOutline(path, r, cap = 9) {
  const left = [], right = [];
  const n = path.length;
  const dir = (i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
  };
  for (let i = 0; i < n; i++) {
    const [dx, dy] = dir(i), [x, y] = path[i];
    left.push([x - dy * r, y + dx * r]);
    right.push([x + dy * r, y - dx * r]);
  }
  const arc = ([x, y], from) => Array.from({ length: cap - 1 }, (_, k) => {
    const a = from - (Math.PI * (k + 1)) / cap;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });
  const [ex, ey] = dir(n - 1), [sx, sy] = dir(0);
  return [
    ...left, ...arc(path[n - 1], Math.atan2(ex, -ey)),
    ...right.reverse(), ...arc(path[0], Math.atan2(-sx, sy)),
  ];
}

const pegCache = new Map();
/** Round peg with a domed cap, axis along z. */
function pegGeometry(r, depth = DEPTH + 2) {
  const key = `${r}|${depth}`;
  if (!pegCache.has(key)) {
    const e = Math.min(r * 0.45, 5), pts = [new THREE.Vector2(r, 0)];
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * (Math.PI / 2);
      pts.push(new THREE.Vector2(r - e + Math.cos(a) * e, depth - e + Math.sin(a) * e));
    }
    pts.push(new THREE.Vector2(0.001, depth + 0.6));
    const g = new THREE.LatheGeometry(pts, r > 14 ? 48 : 22);
    g.rotateX(Math.PI / 2);
    pegCache.set(key, g);
  }
  return pegCache.get(key);
}

// ---------- the view ----------

export class View {
  constructor(canvas) {
    this.canvas = canvas;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.0;

    this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture;
    this.scene.environmentIntensity = 0.42;
    pm.dispose();

    this.camera = new THREE.PerspectiveCamera(FOV, 1, 100, 20000);
    this.tilt = 0.15; // radians the camera sits above the board's centre line
    this.sway = { x: 0, y: 0 };
    this.zoom = 1;
    this.pan = { x: 0, y: 0 };
    this.region = { x: 0, y: 0, w: 100, h: 100 };

    this.sun = new THREE.DirectionalLight('#fff1dc', 2.15);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.8;
    this.sun.shadow.radius = 3.5;
    this.scene.add(this.sun, this.sun.target);
    this.fill = new THREE.HemisphereLight('#ffffff', '#8899aa', 0.12);
    this.scene.add(this.fill);

    this.backdropMat = new THREE.MeshStandardMaterial({ roughness: 0.95 });
    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(16000, 12000), this.backdropMat);
    backdrop.position.z = -70;
    backdrop.receiveShadow = true;
    this.scene.add(backdrop);

    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.#makeMarbles();
    this.#makeSparks();
    this.flash = new Map();
  }

  #makeMarbles() {
    const geo = new THREE.SphereGeometry(1, 28, 20);
    this.marbles = MARBLES.map((m) => {
      const mat = new THREE.MeshPhysicalMaterial({
        map: marbleTexture(m), roughness: m.style === 'sparkle' ? 0.16 : 0.24, metalness: m.style === 'sparkle' ? 0.25 : 0,
        clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.5,
      });
      const im = new THREE.InstancedMesh(geo, mat, MAX_BALLS);
      im.castShadow = true; im.receiveShadow = true;
      im.count = 0; im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.scene.add(im);
      return im;
    });
  }

  #makeSparks() {
    const N = 900;
    this.sparks = [];
    this.sparkMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), N);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.count = 0;
    this.sparkMesh.setColorAt(0, new THREE.Color());
    this.sparkMax = N;
    this.scene.add(this.sparkMesh);
  }

  spark(x, y, color, { vx = 0, vy = 0, size = 3, life = 0.7, g = 0, z = 18 } = {}) {
    if (this.sparks.length >= this.sparkMax) this.sparks.shift();
    this.sparks.push({ x, y, z, vx, vy, size, life, max: life, g, color: new THREE.Color(color) });
  }

  burst(x, y, color, n = 14, speed = 200, opts = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = speed * (0.35 + Math.random() * 0.65);
      this.spark(x, y, color, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: 2 + Math.random() * 3, life: 0.35 + Math.random() * 0.5, g: 500, ...opts });
    }
  }

  // ---------- building ----------

  mat(def) {
    const key = `${def.color}|${def.rough}|${def.metal}|${def.coat}`;
    if (!this.mats.has(key)) {
      this.mats.set(key, new THREE.MeshPhysicalMaterial({
        color: def.color, roughness: def.rough, metalness: def.metal, clearcoat: def.coat, clearcoatRoughness: 0.12,
        envMapIntensity: def.metal > 0.5 ? 1.5 : 1,
      }));
    }
    return this.mats.get(key);
  }

  pieceMaterial(p) {
    const t = this.theme;
    if (p.surface === 'bouncy') return this.mat({ color: t.rubber, rough: 0.5, metal: 0, coat: 0.3 });
    if (p.surface === 'ice') return this.mat({ color: '#d6effb', rough: 0.05, metal: 0.05, coat: 1 });
    if (p.surface === 'felt') return this.mat({ color: '#4f7a4e', rough: 1, metal: 0, coat: 0 });
    if (p.paint) return this.mat(t.paints[(p.paint - 1) % t.paints.length]);
    return this.mat(p.type === 'peg' ? t.peg : t.solid);
  }

  /** @param merge bake static pieces together (game). Editor keeps them separate. */
  setLevel(level, { merge = true } = {}) {
    this.#clear();
    this.level = level;
    this.theme = themeOf(level);
    this.mats = new Map();
    this.owned = [];
    this.animated = [];
    this.pieceNodes = [];
    const { w, h } = level.board;
    this.W = w; this.H = h;
    this.backdropMat.color.set(this.theme.backdrop);
    this.#board();

    if (merge) this.#merged();
    else level.pieces.forEach((_, i) => this.updatePiece(i));

    const s = this.sun, half = Math.max(w, h) / 2 + 90;
    s.position.set(-w * 0.62, h * 0.78, 1000);
    s.target.position.set(0, 0, 0);
    Object.assign(s.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 100, far: 2600 });
    s.shadow.camera.updateProjectionMatrix();
    this.place();
  }

  #clear() {
    this.pieceNodes?.forEach((_, i) => this.removeNode(i));
    for (const c of [...this.root.children]) this.root.remove(c);
    for (const o of this.owned || []) o.dispose();
    this.mats?.forEach((m) => m.dispose());
    this.flash?.clear();
  }

  #own(geo) { this.owned.push(geo); return geo; }

  #mesh(geo, mat, parent = this.root) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  #board() {
    const { W, H, theme, level } = this;
    const grain = grainTexture(theme.grain, theme.board);
    this.owned.push(grain);
    const boardMat = new THREE.MeshStandardMaterial({ map: grain, roughness: 0.82 });
    this.owned.push(boardMat);
    const face = this.#mesh(this.#own(new THREE.PlaneGeometry(W, H)), boardMat);
    face.castShadow = false;

    // Frame: one rounded solid with the play area cut out, open at the top.
    const T = 22, rail = this.mat(theme.rail);
    const frame = [];
    frame.push(extrude([[-T, -34], [0, -34], [0, H], [-T, H]], 46, 4));
    frame.push(extrude([[W, -34], [W + T, -34], [W + T, H], [W, H]], 46, 4));
    frame.push(extrude([[-T, H - 2], [W + T, H - 2], [W + T, H + 26], [-T, H + 26]], 62, 4));
    const g = this.#own(mergeGeometries(frame));
    g.translate(-W / 2, H / 2, 0);
    this.#mesh(g, rail);
    const slab = this.#mesh(this.#own(new THREE.BoxGeometry(W + 2 * T - 2, H + 58, 40)), rail);
    slab.position.set(0, 4, -20.6);

    // Cups: dividers behind a solid front panel with the values printed on it.
    const cups = cupLayout(level), ch = level.cupHeight, top = H - ch;
    const dividers = [];
    for (let i = 1; i < cups.length; i++) dividers.push(extrude(strokeOutline([[cups[i].x0, top], [cups[i].x0, H]], 4), 34, 1.5));
    if (dividers.length) {
      const dg = this.#own(mergeGeometries(dividers));
      dg.translate(-W / 2, H / 2, 0);
      this.#mesh(dg, rail);
    }
    const best = Math.max(...cups.map((c) => c.score));
    const panelH = ch * 0.72, k = Math.min(3, 4096 / W);
    this.cupTex = canvasTexture(Math.round(W * k), Math.round(panelH * k), (g2, cw, chh) => {
      g2.fillStyle = theme.cup; g2.fillRect(0, 0, cw, chh);
      cups.forEach((c, i) => {
        const x0 = c.x0 * k, x1 = c.x1 * k, jackpot = c.score === best && best > 1;
        if (c.kind === 'extra' || jackpot) {
          g2.fillStyle = c.kind === 'extra' ? '#2f9e5b' : theme.rubber;
          g2.fillRect(x0, 0, x1 - x0, chh);
        }
        if (i) { g2.fillStyle = 'rgba(0,0,0,.35)'; g2.fillRect(x0 - 1.5 * k, 0, 3 * k, chh); }
        const label = c.kind === 'extra' ? '+1' : String(c.score);
        let size = chh * 0.82;
        g2.font = `800 ${size}px "Barlow Condensed", sans-serif`;
        const tw = g2.measureText(label).width, room = (x1 - x0) * 0.82;
        if (tw > room) g2.font = `800 ${(size *= room / tw)}px "Barlow Condensed", sans-serif`;
        g2.textAlign = 'center'; g2.textBaseline = 'middle';
        g2.fillStyle = c.kind === 'extra' || jackpot ? '#fff' : theme.cupInk;
        g2.fillText(label, (x0 + x1) / 2, chh * 0.54);
      });
    });
    this.owned.push(this.cupTex);
    const side = this.mat({ color: theme.cup, rough: 0.4, metal: 0, coat: 0.4 });
    const front = new THREE.MeshPhysicalMaterial({ map: this.cupTex, roughness: 0.4, clearcoat: 0.4 });
    this.owned.push(front);
    const panel = this.#mesh(this.#own(new THREE.BoxGeometry(W, panelH, 8)), [side, side, side, side, front, side]);
    panel.position.set(0, -H / 2 + panelH / 2, 40);
    this.cups = cups;

    // Glow strips that light a cup when it catches a marble.
    this.cupGlow = cups.map((c) => {
      const mat = new THREE.MeshBasicMaterial({ color: c.kind === 'extra' ? '#8dffb4' : '#fff3c4', transparent: true, opacity: 0, toneMapped: false });
      this.owned.push(mat);
      const m = new THREE.Mesh(this.#own(new THREE.PlaneGeometry(c.x1 - c.x0 - 4, panelH)), mat);
      m.position.set((c.x0 + c.x1) / 2 - W / 2, -H / 2 + panelH / 2, 44.6);
      this.root.add(m);
      return { mat, v: 0 };
    });
  }

  hitCup(i) { if (this.cupGlow[i]) this.cupGlow[i].v = 0.75; }
  kick(ref) { this.flash.set(ref, 1); }

  /** Static geometry for a piece in board space, or null if it needs its own node. */
  #staticGeometry(p) {
    switch (p.type) {
      case 'bar': return extrude(strokeOutline([[p.x1, p.y1], [p.x2, p.y2]], p.r), DEPTH, Math.min(2.4, p.r * 0.5));
      case 'curve': return extrude(strokeOutline(curvePoints(p, 26), p.r), DEPTH, Math.min(2.4, p.r * 0.4));
      case 'block': return extrude(p.pts, DEPTH + 4, 2.6);
      default: return null;
    }
  }

  #merged() {
    const buckets = new Map(), pegs = new Map();
    this.level.pieces.forEach((p, i) => {
      if (p.type === 'peg') {
        const mat = this.pieceMaterial(p), key = `${p.r}|${mat.uuid}`;
        if (!pegs.has(key)) pegs.set(key, { r: p.r, mat, list: [] });
        pegs.get(key).list.push(p);
        return;
      }
      const g = this.#staticGeometry(p);
      if (!g) { this.updatePiece(i); return; }
      const mat = this.pieceMaterial(p);
      if (!buckets.has(mat)) buckets.set(mat, []);
      buckets.get(mat).push(g);
    });
    for (const [mat, list] of buckets) {
      const g = this.#own(mergeGeometries(list));
      list.forEach((x) => x.dispose());
      g.translate(-this.W / 2, this.H / 2, 0);
      this.#mesh(g, mat);
    }
    for (const { r, mat, list } of pegs.values()) {
      const im = new THREE.InstancedMesh(pegGeometry(r), mat, list.length);
      im.castShadow = im.receiveShadow = true;
      list.forEach((p, i) => im.setMatrixAt(i, tmpM.makeTranslation(p.x - this.W / 2, this.H / 2 - p.y, 0)));
      this.owned.push(im);
      this.root.add(im);
    }
  }

  /** (Re)build the node for one piece. The editor calls this while dragging. */
  updatePiece(i) {
    this.removeNode(i);
    const p = this.level.pieces[i];
    if (!p) return;
    const node = new THREE.Group();
    node.userData.geos = [];
    const add = (g, mat, parent = node) => { node.userData.geos.push(g); return this.#mesh(g, mat, parent); };
    const flat = this.#staticGeometry(p);
    const cx = -this.W / 2, cy = this.H / 2;
    if (flat) {
      flat.translate(cx, cy, 0);
      add(flat, this.pieceMaterial(p));
    } else if (p.type === 'peg') {
      this.#mesh(pegGeometry(p.r), this.pieceMaterial(p), node);
      node.position.set(cx + p.x, cy - p.y, 0);
    } else this.#special(p, i, node, add, cx, cy);
    this.root.add(node);
    this.pieceNodes[i] = node;
  }

  removeNode(i) {
    const n = this.pieceNodes[i];
    if (!n) return;
    this.root.remove(n);
    n.userData.geos.forEach((g) => g.dispose());
    n.userData.mats?.forEach((m) => m.dispose());
    this.animated = this.animated.filter((a) => a.node !== n);
    this.pieceNodes[i] = null;
  }

  #special(p, i, node, add, cx, cy) {
    const t = this.theme, rail = this.mat(t.rail);
    if (p.type === 'bumper') {
      node.position.set(cx + p.x, cy - p.y, 0);
      this.#mesh(pegGeometry(p.r, DEPTH - 6), this.mat({ color: t.rubber, rough: 0.45, metal: 0, coat: 0.5 }), node);
      const cap = this.#mesh(pegGeometry(Math.round(p.r * 0.68), DEPTH + 9), this.mat({ color: '#fdf8ec', rough: 0.3, metal: 0, coat: 1 }), node);
      const lampMat = new THREE.MeshStandardMaterial({ color: t.rubber, emissive: t.rubber, emissiveIntensity: 0.15, roughness: 0.4 });
      node.userData.mats = [lampMat];
      const lamp = this.#mesh(pegGeometry(Math.round(p.r * 0.34), DEPTH + 12), lampMat, node);
      this.animated.push({ node, step: () => {
        const f = this.flash.get(i) || 0;
        const s = 1 + f * 0.14;
        node.scale.set(s, s, 1);
        lampMat.emissiveIntensity = 0.15 + f * 2.5;
        cap.position.z = lamp.position.z = -f * 4;
      } });
    } else if (p.type === 'spinner') {
      node.position.set(cx + p.x, cy - p.y, 0);
      const rot = new THREE.Group();
      node.add(rot);
      const mat = p.free ? this.mat(t.paints[0]) : this.mat(t.motion);
      const arms = [];
      for (let k = 0; k < p.arms; k++) {
        const a = (k * TAU) / p.arms;
        arms.push(extrude(strokeOutline([[0, 0], [Math.cos(a) * p.len, Math.sin(a) * p.len]], p.r), DEPTH - 4, Math.min(2.2, p.r * 0.4), 2));
      }
      const merged = mergeGeometries(arms);
      arms.forEach((a) => a.dispose());
      add(merged, mat, rot);
      this.#mesh(pegGeometry(Math.round(Math.max(p.r * 1.9, 10)), DEPTH + 7), rail, rot);
      this.#mesh(pegGeometry(Math.round(Math.max(p.r * 0.8, 4)), DEPTH + 10), this.mat({ color: '#f4efe2', rough: 0.3, metal: 0.4, coat: 0 }), rot);
      this.animated.push({ node, step: (time, world) => {
        const m = world?.movers.find((q) => q.ref === i);
        rot.rotation.z = -(m ? m.ang : p.angle);
      } });
    } else if (p.type === 'slider') {
      const g = extrude(strokeOutline([[p.x1, p.y1], [p.x2, p.y2]], p.r), DEPTH, 2.4);
      g.translate(cx, cy, 0);
      const bar = add(g, this.mat(t.motion));
      // The slot it runs in, inlaid on the board.
      const mx = (p.x1 + p.x2) / 2, my = (p.y1 + p.y2) / 2;
      const slot = extrude(strokeOutline([[mx - p.dx / 2, my - p.dy / 2], [mx + p.dx / 2, my + p.dy / 2 + 0.01]], 4), 1.6, 0.4);
      slot.translate(cx, cy, 0);
      add(slot, rail).castShadow = false;
      this.animated.push({ node, step: (time, world) => {
        const k = world ? sliderPhase(p, time).k : 0; // parked mid-travel while editing
        bar.position.set(p.dx * k, -p.dy * k, 0);
      } });
    } else if (p.type === 'belt') {
      const len = Math.hypot(p.x2 - p.x1, p.y2 - p.y1), a = Math.atan2(p.y2 - p.y1, p.x2 - p.x1);
      node.position.set(cx + p.x1, cy - p.y1, 0);
      node.rotation.z = -a;
      add(extrude(strokeOutline([[0, 0], [len, 0]], p.r), DEPTH, 1.6), this.mat({ color: '#2b2d2e', rough: 0.8, metal: 0, coat: 0 }));
      add(extrude(strokeOutline([[0, 0], [len, 0]], Math.max(2, p.r - 4)), DEPTH + 2, 1), this.mat(t.motion));
      const rollers = [], n = Math.max(2, Math.round(len / 46) + 1);
      for (let k = 0; k < n; k++) {
        const w = new THREE.Group();
        w.position.set((len * k) / (n - 1), 0, 0);
        this.#mesh(pegGeometry(Math.max(3, Math.round(p.r - 6)), DEPTH + 5), rail, w);
        node.add(w);
        rollers.push(w);
      }
      // Cleats travel round the loop so the direction is readable at a glance.
      const loop = 2 * len + TAU * p.r, cn = Math.max(4, Math.round(loop / 34));
      const cg = new THREE.BoxGeometry(7, 3, DEPTH + 0.5);
      cg.translate(0, 0, DEPTH / 2);
      node.userData.geos.push(cg);
      const cleats = new THREE.InstancedMesh(cg, this.mat({ color: t.rubber, rough: 0.6, metal: 0, coat: 0 }), cn);
      cleats.frustumCulled = false;
      node.add(cleats);
      this.animated.push({ node, step: (time) => {
        for (let k = 0; k < cn; k++) {
          let s = (time * p.speed + (k * loop) / cn) % loop;
          if (s < 0) s += loop;
          let x, y, rot = 0;
          if (s < len) { x = s; y = p.r; }
          else if (s < len + Math.PI * p.r) { rot = -(s - len) / p.r; x = len - Math.sin(rot) * p.r; y = Math.cos(rot) * p.r; }
          else if (s < 2 * len + Math.PI * p.r) { x = len - (s - len - Math.PI * p.r); y = -p.r; }
          else { rot = Math.PI - (s - 2 * len - Math.PI * p.r) / p.r; x = -Math.sin(rot) * p.r; y = Math.cos(rot) * p.r; }
          tmpM.compose(tmpP.set(x, y, 0), tmpQ.setFromAxisAngle(Z, rot), tmpS.set(1, 1, 1));
          cleats.setMatrixAt(k, tmpM);
        }
        cleats.instanceMatrix.needsUpdate = true;
      } });
    } else if (p.type === 'fan') {
      node.position.set(cx + p.x, cy - p.y, 0);
      node.rotation.z = -p.angle;
      const h = p.w / 2;
      add(extrude([[-16, -h], [0, -h], [0, h], [-16, h]], DEPTH + 6, 3), rail);
      const slats = [];
      for (let y = -h + 9; y <= h - 9; y += 11) slats.push(extrude([[-3, y - 2.5], [3, y - 2.5], [3, y + 2.5], [-3, y + 2.5]], DEPTH + 9, 1));
      if (slats.length) { add(mergeGeometries(slats), this.mat(t.motion)); slats.forEach((s) => s.dispose()); }
      const airMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false });
      node.userData.mats = [airMat];
      const sg = new THREE.PlaneGeometry(1, 1);
      node.userData.geos.push(sg);
      const n = Math.max(6, Math.round((p.w * p.len) / 2200));
      const air = new THREE.InstancedMesh(sg, airMat, n);
      air.frustumCulled = false;
      node.add(air);
      this.animated.push({ node, step: (time) => {
        for (let k = 0; k < n; k++) {
          const u = (time * (0.5 + (p.force / p.len) * 0.09) + k * 0.618) % 1;
          const lane = (((k * 0.7548) % 1) - 0.5) * (p.w - 10), fade = Math.sin(u * Math.PI);
          tmpM.compose(tmpP.set(u * p.len, lane, 5), tmpQ.identity(), tmpS.set(26 * fade + 1, 2.2 * fade + 0.01, 1));
          air.setMatrixAt(k, tmpM);
        }
        air.instanceMatrix.needsUpdate = true;
      } });
    } else if (p.type === 'portal') {
      const make = (x, y, color, dir) => {
        const g = new THREE.Group();
        g.position.set(cx + x, cy - y, 0);
        node.add(g);
        const ringMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.55, roughness: 0.3 });
        const holeMat = new THREE.MeshBasicMaterial({ color: '#0d0716' });
        (node.userData.mats ||= []).push(ringMat, holeMat);
        const ring = new THREE.TorusGeometry(p.r, 4.5, 14, 48), hole = new THREE.CircleGeometry(p.r, 40);
        node.userData.geos.push(ring, hole);
        const rm = this.#mesh(ring, ringMat, g); rm.position.z = 5;
        const hm = new THREE.Mesh(hole, holeMat); hm.position.z = 0.8; g.add(hm);
        const swirl = new THREE.Group();
        for (let a = 0; a < 3; a++) {
          const tg = new THREE.TorusGeometry(p.r * (0.35 + a * 0.2), 1.6, 6, 24, Math.PI * 1.1);
          node.userData.geos.push(tg);
          const s = new THREE.Mesh(tg, ringMat); s.rotation.z = a * 2.1; s.position.z = 2; swirl.add(s);
        }
        g.add(swirl);
        this.animated.push({ node, step: (time) => { swirl.rotation.z = time * 2.2 * dir; } });
      };
      make(p.x1, p.y1, '#a04df0', 1);
      make(p.x2, p.y2, p.twoWay ? '#a04df0' : '#f5a524', -1);
    }
  }

  // ---------- camera ----------

  resize(w, h, region) {
    this.cw = w; this.ch = h;
    this.region = region;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.place();
  }

  /** Fit the board into the free region of the window, then apply zoom/pan. */
  place() {
    if (!this.level || !this.cw) return;
    const { camera: c, region: r } = this;
    const bw = this.W + 60, bh = this.H + 92;
    const tan = Math.tan((FOV * Math.PI) / 360);
    c.aspect = r.w / r.h;
    const dist = Math.max(bh / 2 / tan, bw / 2 / (tan * c.aspect)) / this.zoom + 40;
    this.dist = dist;
    const t = this.tilt + this.sway.y, s = this.sway.x;
    const tx = this.pan.x, ty = this.pan.y + 4;
    c.position.set(tx + Math.sin(s) * dist, ty + Math.sin(t) * dist, Math.cos(t) * Math.cos(s) * dist);
    c.lookAt(tx, ty, 0);
    c.near = dist * 0.3; c.far = dist * 3 + 9000;
    c.setViewOffset(r.w, r.h, -r.x, -r.y, this.cw, this.ch);
    c.updateMatrixWorld();
  }

  /** Board units to canvas pixels. */
  toScreen(x, y, z = 14) {
    tmpP.set(x - this.W / 2, this.H / 2 - y, z).project(this.camera);
    return [((tmpP.x + 1) / 2) * this.cw, ((1 - tmpP.y) / 2) * this.ch];
  }

  /** Canvas pixels to board units, on the plane marbles roll in. */
  toBoard(px, py, z = 14) {
    tmpP.set((px / this.cw) * 2 - 1, 1 - (py / this.ch) * 2, 0.5).unproject(this.camera);
    const o = this.camera.position, k = (z - o.z) / (tmpP.z - o.z);
    return [o.x + (tmpP.x - o.x) * k + this.W / 2, this.H / 2 - (o.y + (tmpP.y - o.y) * k)];
  }

  // ---------- per frame ----------

  frame(world, dt, time = world ? world.time : 0) {
    const cx = -this.W / 2, cy = this.H / 2;
    for (const a of this.animated) a.step(time, world);
    for (const [k, v] of this.flash) { if (v < 0.02) this.flash.delete(k); else this.flash.set(k, v * Math.exp(-dt * 9)); }
    for (const g of this.cupGlow) { g.v *= Math.exp(-dt * 6); g.mat.opacity = g.v; }

    const counts = this.marbles.map(() => 0);
    if (world) {
      const al = world.alpha, R = world.R;
      tmpS.setScalar(R);
      for (const b of world.balls) {
        const n = counts[b.type];
        if (n >= MAX_BALLS) continue;
        const x = b.px + (b.x - b.px) * al, y = b.py + (b.y - b.py) * al, a = b.pang + (b.ang - b.pang) * al;
        // Marbles arrive over the top edge, so ease them in from in front.
        const z = R + 3 + Math.max(0, -y) * 0.6;
        tmpQ.setFromAxisAngle(Z, -a).multiply(TILT);
        tmpM.compose(tmpP.set(cx + x, cy - y, z), tmpQ, tmpS);
        this.marbles[b.type].setMatrixAt(n, tmpM);
        counts[b.type]++;
        if (MARBLES[b.type].style !== 'plain' && MARBLES[b.type].style !== 'bw' && Math.random() < dt * 22) {
          const col = MARBLES[b.type].style === 'rainbow' ? `hsl(${(time * 160) % 360} 90% 60%)` : Math.random() < 0.5 ? '#ffffff' : MARBLES[b.type].color;
          this.spark(x + (Math.random() - 0.5) * R, y + (Math.random() - 0.5) * R, col, { size: 1.4 + Math.random() * 1.8, life: 0.55, z: 6 });
        }
      }
    }
    this.marbles.forEach((m, i) => { m.count = counts[i]; m.instanceMatrix.needsUpdate = true; });

    this.sparks = this.sparks.filter((s) => (s.life -= dt) > 0);
    this.sparks.forEach((s, i) => {
      s.vy += s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      const k = (s.life / s.max) * s.size;
      tmpM.compose(tmpP.set(cx + s.x, cy - s.y, s.z), tmpQ.identity(), tmpS.set(k, k, 1));
      this.sparkMesh.setMatrixAt(i, tmpM);
      this.sparkMesh.setColorAt(i, s.color);
    });
    this.sparkMesh.count = this.sparks.length;
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    this.sparkMesh.instanceColor.needsUpdate = true;

    this.renderer.render(this.scene, this.camera);
  }
}
