// Levels, playlists and wins. With main.py running these are files on disk.
// On a plain static host the bundled levels load read-only and your changes
// are kept in this browser instead.

import { normalizeLevel, serializeLevel, slugify } from './level.js';

const KEY = 'ballrace.local';
export const LIST_LABELS = { main: 'Main race', classic: 'Classics', mine: 'My levels' };

export const store = {
  levels: {}, playlists: { main: [], classic: [], mine: [] }, wins: {}, opened: null, onDisk: false,

  async load() {
    let raw;
    try {
      const r = await fetch('api/state');
      if (!r.ok) throw new Error();
      raw = await r.json();
      this.onDisk = true;
    } catch {
      raw = await this.loadStatic();
    }
    for (const [f, data] of Object.entries(raw.levels)) {
      try { this.levels[f] = normalizeLevel(data); } catch (e) { console.warn(`Skipped ${f}: ${e.message}`); }
    }
    for (const k of Object.keys(LIST_LABELS)) this.playlists[k] = (raw.playlists[k] || []).filter((f) => this.levels[f]);
    this.wins = raw.wins || {};
    if (raw.opened) this.opened = normalizeLevel(raw.opened);
    // Level files dropped into the folder by hand show up under My levels.
    const listed = new Set(Object.values(this.playlists).flat());
    for (const f of Object.keys(this.levels)) if (!listed.has(f)) this.playlists.mine.push(f);
  },

  async loadStatic() {
    const playlists = await (await fetch('levels/playlists.json')).json();
    const local = JSON.parse(localStorage.getItem(KEY) || '{}');
    const levels = {};
    await Promise.all(Object.values(playlists).flat().map(async (f) => { levels[f] = await (await fetch(`levels/${f}`)).json(); }));
    for (const f of local.deleted || []) delete levels[f];
    return { levels: { ...levels, ...local.levels }, playlists: local.playlists || playlists, wins: local.wins || {} };
  },

  async send(method, path, body) {
    const r = await fetch(path, { method, body, headers: body ? { 'Content-Type': 'application/json' } : {} });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'The save failed.');
  },

  local(change) {
    const d = JSON.parse(localStorage.getItem(KEY) || '{}');
    change(d);
    localStorage.setItem(KEY, JSON.stringify(d));
  },

  /** Pick a file name that is not taken. */
  freeName(name) {
    const base = slugify(name);
    let f = `${base}.json`;
    for (let i = 2; this.levels[f] || f === 'playlists.json'; i++) f = `${base}-${i}.json`;
    return f;
  },

  async saveLevel(file, level) {
    const text = serializeLevel(level);
    if (this.onDisk) await this.send('PUT', `api/level?file=${encodeURIComponent(file)}`, text);
    else this.local((d) => { (d.levels ||= {})[file] = JSON.parse(text); d.deleted = (d.deleted || []).filter((f) => f !== file); });
    this.levels[file] = JSON.parse(text);
    if (!Object.values(this.playlists).some((l) => l.includes(file))) {
      this.playlists.mine.push(file);
      await this.savePlaylists();
    }
  },

  async deleteLevel(file) {
    if (this.onDisk) await this.send('DELETE', `api/level?file=${encodeURIComponent(file)}`);
    else this.local((d) => { delete d.levels?.[file]; (d.deleted ||= []).push(file); });
    delete this.levels[file];
    for (const k in this.playlists) this.playlists[k] = this.playlists[k].filter((f) => f !== file);
    await this.savePlaylists();
  },

  async savePlaylists() {
    if (this.onDisk) await this.send('PUT', 'api/playlists', JSON.stringify(this.playlists));
    else this.local((d) => { d.playlists = this.playlists; });
  },

  async addWin(key) {
    this.wins[key] = (this.wins[key] || 0) + 1;
    try {
      if (this.onDisk) await this.send('PUT', 'api/wins', JSON.stringify(this.wins));
      else this.local((d) => { d.wins = this.wins; });
    } catch (e) { console.warn('Could not save the win:', e.message); }
  },
};
