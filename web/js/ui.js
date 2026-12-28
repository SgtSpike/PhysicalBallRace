// Shared UI helpers: DOM building, toasts, dialogs, the level picker.
import { drawThumb } from './thumb.js';
import { store, LIST_LABELS } from './storage.js';
import { MARBLES } from './race.js';

export const $ = (id) => document.getElementById(id);

/** h('button', {class:'x', onclick}, 'text', childNode) */
export function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else if (k === 'value') e.value = v;
    else if (k === 'checked') e.checked = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
  return e;
}

export const chip = (t) => h('i', { class: `chip ${MARBLES[t].style}`, style: `--c:${MARBLES[t].color}` });

let timer;
export function toast(text, bad = false) {
  const t = $('toast');
  t.textContent = text;
  t.className = bad ? 'show bad' : 'show';
  clearTimeout(timer);
  timer = setTimeout(() => (t.className = ''), bad ? 5000 : 2400);
}

export function openDialog(...content) {
  const d = $('dialog');
  d.replaceChildren(...content);
  if (!d.open) d.showModal();
  return d;
}
export const closeDialog = () => $('dialog').close();
export const dialogTop = (title, ...extra) => h('div', { class: 'top' }, h('h2', {}, title), ...extra, h('span', { class: 'grow' }), h('button', { onclick: closeDialog }, 'Close'));

/** Yes/no question as a promise. */
export function ask(title, text, yes) {
  return new Promise((resolve) => {
    let answer = false;
    const d = openDialog(
      h('h2', {}, title), h('p', { style: 'margin:12px 0 20px;max-width:46ch' }, text),
      h('div', { style: 'display:flex;gap:8px;justify-content:flex-end' },
        h('button', { onclick: closeDialog }, 'Cancel'),
        h('button', { class: 'primary', onclick: () => { answer = true; closeDialog(); } }, yes)));
    d.addEventListener('close', () => resolve(answer), { once: true });
  });
}

/**
 * Level browser. manage=true adds reorder, move and delete (editor).
 * extra adds tabs of its own: { key: { label, draw: () => nodes } }
 */
export function levelPicker({ title, list, current, manage, extra = {}, onPick }) {
  let shown = null;
  const draw = () => {
    const files = store.playlists[list] || [], scroll = $('dialog').open ? $('dialog').scrollTop : 0;
    const change = async (fn) => {
      try { await fn(); } catch (e) { toast(e.message, true); }
      draw();
    };
    const card = (f, i) => {
      const level = store.levels[f], c = h('canvas');
      drawThumb(c, level);
      const swap = (j) => change(() => { [files[i], files[j]] = [files[j], files[i]]; return store.savePlaylists(); });
      const move = (to) => change(() => { store.playlists[list] = files.filter((x) => x !== f); store.playlists[to].push(f); return store.savePlaylists(); });
      return h('div', { class: `card${f === current ? ' current' : ''}` },
        h('button', { onclick: () => { closeDialog(); onPick(f, i, list); } }, c, h('span', {}, `${i + 1}. ${level.name}`)),
        manage && h('small', {},
          h('button', { disabled: i === 0, title: 'Move earlier', 'aria-label': 'Move earlier', onclick: () => swap(i - 1) }, '←'),
          h('button', { disabled: i === files.length - 1, title: 'Move later', 'aria-label': 'Move later', onclick: () => swap(i + 1) }, '→'),
          h('button', { onclick: () => move(list === 'main' ? 'mine' : 'main'), title: list === 'main' ? 'Take out of the main race' : 'Add to the main race' }, list === 'main' ? 'Take out' : 'To race'),
          h('button', { onclick: async () => {
            const ok = await ask(`Delete ${level.name}?`, store.onDisk ? 'The file moves to web/levels/.trash, so you can still get it back.' : 'It is removed from this browser.', 'Delete level');
            if (ok) await change(() => store.deleteLevel(f)); else draw();
          } }, 'Delete')));
    };
    const d = openDialog(
      dialogTop(title, h('div', { class: 'seg' }, [...Object.entries(LIST_LABELS), ...Object.entries(extra).map(([k, x]) => [k, x.label])].map(([k, label]) =>
        h('button', { 'aria-pressed': String(k === list), onclick: () => { list = k; draw(); } }, label)))),
      ...extra[list] ? extra[list].draw() : [files.length ? h('div', { class: 'grid' }, files.map(card)) : h('p', { class: 'empty' }, 'No levels here yet. Save one from the editor and it will show up.')]);
    // Open at the current level; after a change, stay where the user was.
    if (shown === list) d.scrollTop = scroll;
    else { d.scrollTop = 0; d.querySelector('.card.current')?.scrollIntoView({ block: 'center' }); }
    shown = list;
  };
  draw();
}
