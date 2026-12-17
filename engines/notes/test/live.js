// Cut the live Notes rules out of assets/notes-core.js (read only) and run them in a sandbox, so golden tests compare against the real code.
import fs from 'node:fs';
import vm from 'node:vm';

export const LIVE_FILE = new URL('../../../assets/notes-core.js', import.meta.url);
export const haveLive = fs.existsSync(LIVE_FILE);
let core = null;
export function live() {
  if (core) return core;
  const win = {}, ctx = vm.createContext({ window: win, console, Set, Date, Math, JSON, Object, Array, String, Number, RegExp, isFinite, parseInt, parseFloat });
  vm.runInContext(fs.readFileSync(LIVE_FILE, 'utf8'), ctx); core = win.NotesCore; return core;
}
export const ZONES = ['UTC', 'Pacific/Auckland', 'America/Los_Angeles', 'Asia/Kolkata'];
export function inZone(zone, fn) { const old = process.env.TZ; process.env.TZ = zone; try { return fn(); } finally { if (old === undefined) delete process.env.TZ; else process.env.TZ = old; } }
export const rng = (seed) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
export const J = (x) => JSON.stringify(x);
// a random live list: tops and sub-items (one level), some done, some assigned, in a shuffled order
export function makeList(seed, { n = 12 } = {}) {
  const r = rng(seed), items = [], topIds = [], hides = ['keep', 'sink', 'hide'];
  const count = 1 + Math.floor(r() * n);
  for (let i = 0; i < count; i++) {
    const id = 'i' + seed + '-' + i, kid = topIds.length && r() < 0.35;
    items.push({ id, t: 'Item ' + i + (r() < 0.2 ? ' ' + 'x'.repeat(Math.floor(r() * 50)) : ''), done: r() < 0.4, parent: kid ? topIds[Math.floor(r() * topIds.length)] : null, ...(r() < 0.3 ? { a: r() < 0.5 ? 'P1' : 'P2' } : {}), at: null });
    if (!kid) topIds.push(id);
  }
  if (r() < 0.5) items.sort(() => r() - 0.5);                                   // a list that is not grouped yet
  return { id: 'cl-' + seed, title: 'List ' + seed, owner: 'shared', items, hide: hides[Math.floor(r() * 3)], due: null, hist: [], u: 1 };
}
// live item {a} <-> new item {assignee}; `at` is a clock stamp in the live app and left out when comparing
export const toNew = (items) => items.map((i) => { const { a, at, ...r } = i; return a ? { ...r, assignee: a } : r; });
export const toLive = (items) => items.map((i) => { const { assignee, doneAt, order, ...r } = i; return assignee ? { ...r, a: assignee, at: null } : { ...r, at: null }; });
export const shape = (items) => items.map((i) => [i.id, i.t, !!i.done, i.parent || null, i.assignee || i.a || null]);
