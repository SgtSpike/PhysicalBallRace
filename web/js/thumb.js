// Flat 2D drawing of a level, for the level pickers.
import { curvePoints, cupLayout } from './level.js';
import { themeOf } from './themes.js';

export function drawThumb(canvas, level, width = 168) {
  const { w, h } = level.board, dpr = Math.min(2, window.devicePixelRatio || 1);
  const k = Math.min(width / w, (width * 1.25) / h) * dpr, t = themeOf(level);
  canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
  const g = canvas.getContext('2d');
  g.scale(k, k);
  g.fillStyle = t.board; g.fillRect(0, 0, w, h);
  g.lineCap = g.lineJoin = 'round';
  const colour = (p) => (p.surface === 'bouncy' ? t.rubber : p.surface === 'ice' ? '#a9d8ee' : p.surface === 'felt' ? '#4f7a4e' : p.paint ? t.paints[(p.paint - 1) % 2].color : p.type === 'peg' ? t.peg.color : t.solid.color);
  const line = (pts, r, c) => { g.strokeStyle = c; g.lineWidth = r * 2; g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.stroke(); };
  const dot = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  for (const p of level.pieces) {
    const c = colour(p);
    if (p.type === 'peg') dot(p.x, p.y, p.r, c);
    else if (p.type === 'bumper') { dot(p.x, p.y, p.r, t.rubber); dot(p.x, p.y, p.r * 0.6, '#fdf8ec'); }
    else if (p.type === 'bar') line([[p.x1, p.y1], [p.x2, p.y2]], p.r, c);
    else if (p.type === 'curve') line(curvePoints(p), p.r, c);
    else if (p.type === 'belt') { line([[p.x1, p.y1], [p.x2, p.y2]], p.r, '#2b2d2e'); line([[p.x1, p.y1], [p.x2, p.y2]], p.r * 0.4, t.motion.color); }
    else if (p.type === 'slider') line([[p.x1, p.y1], [p.x2, p.y2]], p.r, t.motion.color);
    else if (p.type === 'block') { g.fillStyle = c; g.beginPath(); p.pts.forEach(([x, y]) => g.lineTo(x, y)); g.fill(); }
    else if (p.type === 'spinner') {
      for (let i = 0; i < p.arms; i++) { const a = p.angle + (i * Math.PI * 2) / p.arms; line([[p.x, p.y], [p.x + Math.cos(a) * p.len, p.y + Math.sin(a) * p.len]], p.r, p.free ? t.paints[0].color : t.motion.color); }
      dot(p.x, p.y, 13, t.rail.color);
    } else if (p.type === 'fan') {
      g.save(); g.translate(p.x, p.y); g.rotate(p.angle);
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, -p.w / 2, p.len, p.w);
      g.fillStyle = t.rail.color; g.fillRect(-16, -p.w / 2, 18, p.w); g.restore();
    } else if (p.type === 'portal') { dot(p.x1, p.y1, p.r + 5, '#a04df0'); dot(p.x1, p.y1, p.r - 5, '#0d0716'); dot(p.x2, p.y2, p.r + 5, p.twoWay ? '#a04df0' : '#f5a524'); dot(p.x2, p.y2, p.r - 5, '#0d0716'); }
  }
  for (const c of cupLayout(level)) {
    g.fillStyle = c.kind === 'extra' ? '#2f9e5b' : t.cup;
    g.fillRect(c.x0 + 2, h - level.cupHeight, c.x1 - c.x0 - 4, level.cupHeight);
  }
}
