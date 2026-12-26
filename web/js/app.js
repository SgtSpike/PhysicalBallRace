import { View } from './render.js';
import { store } from './storage.js';
import { Game } from './game.js';
import { Editor } from './editor.js';
import { toast, $ } from './ui.js';
import { unlock } from './audio.js';

const overlay = $('overlay'), stage = $('stage');

async function start() {
  await Promise.all([store.load(), ...['500', '600', '700', '800', 'italic 800'].map((w) => document.fonts.load(`${w} 20px "Barlow Condensed"`))]);
  const view = new View(stage), ctx = overlay.getContext('2d');
  let mode = null;
  const app = {
    view, ctx,
    /** Switch between 'game' and 'editor'. arg is a level file or level object. */
    show(name, arg) {
      mode?.leave();
      $('game').hidden = name !== 'game';
      $('editor').hidden = name !== 'editor';
      mode = name === 'game' ? game : editor;
      history.replaceState(null, '', name === 'editor' ? '#editor' : location.pathname + location.search);
      mode.enter(arg);
      resize();
    },
  };
  const game = new Game(app), editor = new Editor(app);

  function resize() {
    const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    overlay.width = w * dpr; overlay.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    view.resize(w, h, mode.region(w, h));
  }
  addEventListener('resize', resize);
  addEventListener('pointerdown', unlock);
  addEventListener('keydown', (e) => { unlock(); if (!$('dialog').open) mode.key(e); });
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'pointerleave', 'wheel', 'dblclick', 'contextmenu']) {
    stage.addEventListener(t, (e) => mode[t]?.(e), { passive: false });
  }
  addEventListener('beforeunload', (e) => { if (editor.dirty) e.preventDefault(); });

  app.show(location.hash === '#editor' ? 'editor' : 'game');
  document.body.classList.remove('loading');
  if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { app, view, game, editor, store });

  let last = performance.now();
  requestAnimationFrame(function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    mode.frame(dt);
    requestAnimationFrame(loop);
  });
}

start().catch((e) => {
  console.error(e);
  document.body.classList.remove('loading');
  toast(/webgl/i.test(e.message) ? 'This browser could not start 3D graphics (WebGL).' : `Could not start: ${e.message}`, true);
});
