// The rules of a checklist, on an ORDERED ARRAY of items [{id, t, done, parent, assignee?, section?}] (ported from NotesCore, apps/checklist.html).
// Every function is pure: it returns a new array (or a number or a list) and never changes its input. The engine turns the difference into per-item writes.
import { LIM } from './config.js';

export const tops = (items) => { const ids = new Set(items.map((x) => x.id)); return items.filter((i) => !i.parent || !ids.has(i.parent)); };
export const kids = (items, id) => items.filter((i) => i.parent === id);
// sub-items by parent, built once (the functions below ask for many parents: this keeps a 500-item list fast)
const kidMap = (items) => { const m = new Map(); for (const i of items) if (i.parent) { const a = m.get(i.parent); if (a) a.push(i); else m.set(i.parent, [i]); } return m; };
const NONE = [];
// the things that can be ticked: a top item with sub-items counts through its sub-items
export function units(items) { const u = [], km = kidMap(items); tops(items).forEach((t) => { const k = km.get(t.id) || NONE; if (k.length) k.forEach((x) => u.push(x)); else u.push(t); }); return u; }
export function prog(items) { const u = units(items), d = u.filter((x) => x.done).length; return { d, n: u.length, pct: u.length ? Math.round((d / u.length) * 100) : 0 }; }
// a parent is done when all its sub-items are done
export function resync(items) {
  const done = {}, km = kidMap(items); tops(items).forEach((t) => { const k = km.get(t.id) || NONE; if (k.length) done[t.id] = k.every((x) => x.done); });
  return items.map((i) => (i.id in done && !!i.done !== done[i.id] ? { ...i, done: done[i.id] } : i));
}
// parents first, each followed by its sub-items
export function regroup(items) { const out = [], km = kidMap(items); tops(items).forEach((t) => { out.push(t); (km.get(t.id) || NONE).forEach((c) => out.push(c)); }); return out; }
// the rows the widget shows: keep (as they are), sink (ticked to the bottom), hide (ticked hidden)
export function rows(items, mode = 'keep') {
  const out = [], km = kidMap(items), order = (a) => (mode === 'sink' ? a.map((x, i) => [x, i]).sort((p, q) => (p[0].done ? 1 : 0) - (q[0].done ? 1 : 0) || p[1] - q[1]).map((p) => p[0]) : a);
  order(tops(items)).forEach((t) => {
    if (mode === 'hide' && t.done) return; out.push({ it: t, sub: false });
    order(km.get(t.id) || NONE).forEach((c) => { if (mode === 'hide' && c.done) return; out.push({ it: c, sub: true }); });
  });
  return out;
}
export const hiddenCount = (items, mode) => (mode === 'hide' ? units(items).filter((x) => x.done).length : 0);
// what is still open for a person: items assigned to them, or to nobody
export const openFor = (items, who) => units(items).filter((x) => !x.done && (!x.assignee || x.assignee === who));
export const nextUndone = (items) => units(items).filter((x) => !x.done);

// tick or untick: a parent takes its sub-items with it; returns the new array and whether this tick finished the list
export function toggle(items, id) {
  const it = items.find((x) => x.id === id); if (!it) return null;
  const before = prog(items).pct, v = !it.done, kidIds = new Set(kids(items, id).map((k) => k.id));
  const next = resync(items.map((x) => (x.id === id || kidIds.has(x.id) ? { ...x, done: v } : x)));
  return { items: next, done: v, finished: v && prog(next).pct === 100 && before < 100 };
}
export const editText = (items, id, v) => { const t = String(v || '').trim().slice(0, LIM.item), it = items.find((x) => x.id === id); if (!it || !t || t === it.t) return null; return items.map((x) => (x.id === id ? { ...x, t } : x)); };
export const delItem = (items, id) => (items.some((x) => x.id === id) ? items.filter((y) => y.id !== id && y.parent !== id) : null);
export function indent(items, id) {
  const i = items.findIndex((x) => x.id === id), it = items[i]; if (!it || it.parent) return null;
  const prev = items.slice(0, i).reverse().find((x) => !x.parent); if (!prev) return null;
  return regroup(items.map((x) => (x.id === id ? { ...x, parent: prev.id } : x.parent === id ? { ...x, parent: prev.id } : x)));
}
export function outdent(items, id) {
  const it = items.find((x) => x.id === id); if (!it || !it.parent) return null;
  const p = it.parent, moved = regroup(items.map((x) => (x.id === id ? { ...x, parent: null } : x))), i = moved.findIndex((x) => x.id === id), me = moved.splice(i, 1)[0];
  const pi = moved.findIndex((x) => x.id === p); let end = pi; while (moved[end + 1] && moved[end + 1].parent === p) end++;
  moved.splice(end + 1, 0, me); return moved;
}
// drag one item onto another: top items move with their sub-items; sub-items move within their parent
export function dropOn(items, fromId, toId) {
  if (fromId === toId) return null; const a = items.find((x) => x.id === fromId), b = items.find((x) => x.id === toId); if (!a || !b) return null;
  if (!a.parent && !b.parent) {
    const tp = tops(items), blocks = tp.map((t) => [t].concat(kids(items, t.id))), i = tp.findIndex((x) => x.id === fromId), j = tp.findIndex((x) => x.id === toId);
    const m = blocks.splice(i, 1)[0]; blocks.splice(j, 0, m); return [].concat(...blocks);
  }
  if (a.parent && a.parent === b.parent) { const arr = items.slice(), k = arr.indexOf(a); arr.splice(k, 1); arr.splice(arr.indexOf(b) + (k < arr.indexOf(b) + 1 ? 1 : 0), 0, a); return arr; }
  return null;
}
// move one step earlier (-1) or later (+1): the accessible replacement for dragging, used by the item menu (no arrow glyphs)
export function move(items, id, dir) {
  const it = items.find((x) => x.id === id); if (!it) return null;
  if (it.parent) { const sib = kids(items, it.parent), j = sib.findIndex((x) => x.id === id), o = sib[j + dir]; if (!o) return null; const arr = items.slice(), a = arr.indexOf(it), b = arr.indexOf(o); arr[a] = o; arr[b] = it; return arr; }
  const tp = tops(items), k = tp.findIndex((x) => x.id === id), o2 = tp[k + dir]; if (!o2) return null;
  const blocks = tp.map((t) => [t].concat(kids(items, t.id))), tmp = blocks[k]; blocks[k] = blocks[k + dir]; blocks[k + dir] = tmp; return [].concat(...blocks);
}
// add an item right after another (a sub-item stays under its parent; a top item goes after its own sub-items)
export function insertAfter(items, id, item) {
  if (items.length >= LIM.items) return null; const i = items.findIndex((x) => x.id === id); if (i < 0) return null;
  const it = items[i], isSub = !!(it.parent && items.some((x) => x.id === it.parent)), n = { ...item, parent: isSub ? it.parent : null };
  let at = i + 1; if (!isSub) while (items[at] && items[at].parent === it.id) at++;
  const arr = items.slice(); arr.splice(at, 0, n); return arr;
}
export function clearTicked(items) {
  const gone = new Set(items.filter((i) => i.done).map((i) => i.id)); if (!gone.size) return null;
  return { n: gone.size, items: regroup(items.filter((i) => !gone.has(i.id)).map((i) => (i.parent && gone.has(i.parent) ? { ...i, parent: null } : i))) };
}
export const reset = (items) => items.map((i) => (i.done ? { ...i, done: false, doneAt: null } : i));
// "whose turn": none, then each person in the list, then none again (the live app cycled two fixed names)
export function nextAssignee(cur, people) { const ids = [null, ...people]; return ids[(ids.indexOf(cur || null) + 1) % ids.length]; }
// the list is private: nobody is assigned
export const clearAssignees = (items) => items.map((i) => { if (!i.assignee) return i; const { assignee, ...r } = i; return r; });
