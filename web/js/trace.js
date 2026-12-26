// Turns a picture into solid blocks: threshold, follow the outline of each
// dark region, then simplify the outline to a polygon.
import { polyArea, segDist, round1 } from './level.js';

/** Outer outlines of every filled region in a w*h mask, as pixel-corner loops. */
export function outlines(mask, w, h) {
  const at = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? mask[y * w + x] : 0);
  const seen = new Uint8Array(w * h);
  const loops = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!at(x, y) || seen[y * w + x]) continue;
      // Flood-fill so inner holes and other rows do not start a second loop.
      const stack = [y * w + x];
      seen[y * w + x] = 1;
      while (stack.length) {
        const i = stack.pop(), cx = i % w, cy = (i / w) | 0;
        for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
          if (at(nx, ny) && !seen[ny * w + nx]) { seen[ny * w + nx] = 1; stack.push(ny * w + nx); }
        }
      }
      // Walk the boundary with the region on the right-hand side, starting
      // along the top edge of the first (topmost) pixel.
      const loop = [];
      let px = x, py = y, dx = 1, dy = 0, guard = 0;
      do {
        loop.push([px, py]);
        px += dx; py += dy;
        // Pixels ahead-left and ahead-right of the corner we just reached.
        const lx = px + (dx - 1) / 2 + dy / 2, ly = py + (dy - 1) / 2 - dx / 2;
        const rx = px + (dx - 1) / 2 - dy / 2, ry = py + (dy - 1) / 2 + dx / 2;
        const right = at(rx, ry), left = at(lx, ly);
        if (!right) [dx, dy] = [-dy, dx];
        else if (left) [dx, dy] = [dy, -dx];
      } while ((px !== x || py !== y) && guard++ < 4 * w * h);
      loops.push(loop);
    }
  }
  return loops;
}

function rdp(pts, eps) {
  if (pts.length < 3) return pts;
  const a = pts[0], b = pts[pts.length - 1];
  let best = 0, k = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = segDist(...pts[i], ...a, ...b);
    if (d > best) { best = d; k = i; }
  }
  return best > eps ? [...rdp(pts.slice(0, k + 1), eps).slice(0, -1), ...rdp(pts.slice(k), eps)] : [a, b];
}

/** Simplify a closed loop by splitting it at its two most distant points. */
export function simplifyLoop(loop, eps) {
  let far = 0, k = 0;
  loop.forEach(([x, y], i) => { const d = Math.hypot(x - loop[0][0], y - loop[0][1]); if (d > far) { far = d; k = i; } });
  return [...rdp(loop.slice(0, k + 1), eps).slice(0, -1), ...rdp([...loop.slice(k), loop[0]], eps).slice(0, -1)];
}

/**
 * @param data ImageData of the scaled picture
 * @returns polygons in the picture's pixel coordinates
 */
export function traceImage(data, { threshold = 128, invert = false, detail = 2.5, minArea = 120 } = {}) {
  const { width: w, height: h, data: d } = data;
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = d[i * 4 + 3];
    const lum = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    mask[i] = a > 100 && (invert ? lum > threshold : lum < threshold) ? 1 : 0;
  }
  return outlines(mask, w, h)
    .filter((l) => Math.abs(polyArea(l)) >= minArea)
    .map((l) => simplifyLoop(l, detail).map(([x, y]) => [round1(x), round1(y)]))
    .filter((p) => p.length >= 3 && Math.abs(polyArea(p)) >= minArea * 0.5);
}
