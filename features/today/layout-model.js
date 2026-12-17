// Today's layout, pure (no DOM): the saved list of widgets and every edit made to it. Ported from the approved mockup
// (design/today-mockup.html: LAYOUT, PRESETS, A['lay.*'], moveToPage) with ids instead of list positions.
// A layout is an array of {id, type, size, br?, settings?}; `br` means "this widget starts a new page" (phone and tablet pages).
import { SIZES } from '../../core/widgets/layout.js';

export const PRESET_ORDER = ['diet', 'water', 'todo', 'training', 'grocery', 'schedule', 'chores', 'calendar', 'notes', 'budget', 'pledge', 'clock', 'ticks', 'skin', 'cook', 'photos', 'insights'];
export const PRESETS = [
  { id: 'balanced', name: 'Balanced', d: 'To-Do, Schedule and Calendar wide, the rest small.', size: { todo: 'M', schedule: 'M', calendar: 'M' }, order: PRESET_ORDER },
  { id: 'big', name: 'Big picture', d: 'Your day large near the top, everything else small.', size: { schedule: 'L' }, order: ['diet', 'water', 'schedule', 'todo', 'training', 'grocery', 'chores', 'calendar', 'notes', 'budget', 'pledge', 'clock', 'ticks', 'skin', 'cook', 'photos', 'insights'] },
  { id: 'compact', name: 'Compact', d: 'Every widget small: the most on each page.', size: {}, order: PRESET_ORDER },
  { id: 'focus', name: 'Focus', d: 'Diet and To-Do wide on top, daily widgets first.', size: { diet: 'M', todo: 'M' }, order: ['diet', 'todo', 'water', 'training', 'schedule', 'grocery', 'calendar', 'chores', 'budget', 'notes', 'clock', 'pledge', 'skin', 'cook', 'ticks', 'photos', 'insights'] },
];

const D = {
  compact: [['diet', 'S'], ['water', 'S'], ['todo', 'M'], ['training', 'S'], ['grocery', 'S'], ['schedule', 'M'], ['chores', 'S'], ['calendar', 'M'], ['notes', 'S'], ['budget', 'S'], ['pledge', 'S'], ['clock', 'S'], ['ticks', 'S'], ['skin', 'S'], ['cook', 'S'], ['photos', 'S'], ['insights', 'S']],
  medium: [['diet', 'M'], ['schedule', 'L'], ['todo', 'M'], ['water', 'S'], ['training', 'S'], ['calendar', 'M'], ['grocery', 'S'], ['chores', 'S'], ['budget', 'M'], ['notes', 'M'], ['pledge', 'S'], ['clock', 'S'], ['ticks', 'M'], ['skin', 'M'], ['cook', 'M'], ['photos', 'S'], ['insights', 'S']],
  expanded: [['diet', 'L'], ['schedule', 'L'], ['training', 'L'], ['todo', 'M'], ['water', 'S'], ['grocery', 'S'], ['calendar', 'M'], ['chores', 'M'], ['budget', 'M'], ['notes', 'M'], ['cook', 'M'], ['ticks', 'M'], ['skin', 'M'], ['pledge', 'S'], ['clock', 'S'], ['photos', 'S'], ['insights', 'S']],
};
// the shell's size class picks the saved layout; Large shares Expanded until W-OPEN-1 is decided (06 §6.7)
export const layoutKey = (sizeClass) => (sizeClass === 'large' ? 'expanded' : sizeClass in D ? sizeClass : 'compact');
export const defaultLayout = (key) => (D[layoutKey(key)] || D.compact).map(([type, size]) => ({ id: type + '-1', type, size }));

export const nextId = (layout, type) => { let n = 1; while (layout.some((w) => w.id === `${type}-${n}`)) n++; return `${type}-${n}`; };
const clone = (l) => l.map((w) => ({ ...w }));
const at = (l, id) => l.findIndex((w) => w.id === id);

export function add(layout, type, size = 'M') {
  if (!SIZES[size]) throw new Error('Unknown size ' + size);
  const w = { id: nextId(layout, type), type, size };
  return { layout: [w, ...clone(layout)], id: w.id };
}
export function remove(layout, id) { return clone(layout).filter((w) => w.id !== id); }
export function resize(layout, id, size) { if (!SIZES[size]) throw new Error('Unknown size ' + size); return clone(layout).map((w) => (w.id === id ? { ...w, size } : w)); }
export function setSettings(layout, id, settings) { return clone(layout).map((w) => (w.id === id ? { ...w, settings: { ...(w.settings || {}), ...settings } } : w)); }
export function move(layout, id, delta) {
  const l = clone(layout), i = at(l, id), j = i + delta;
  if (i < 0 || j < 0 || j >= l.length) return l;
  l.splice(j, 0, l.splice(i, 1)[0]); return l;
}
// dropped on another widget: it takes that widget's place
export function moveOnto(layout, id, targetId) {
  const l = clone(layout), i = at(l, id), j = at(l, targetId);
  if (i < 0 || j < 0 || i === j) return l;
  l.splice(j, 0, l.splice(i, 1)[0]); return l;
}

export function presetOf(layout) {
  const p = PRESETS.find((P) => {
    const o = P.order.filter((k) => layout.some((w) => w.type === k));
    return layout.length === o.length && layout.every((w, i) => w.type === o[i] && w.size === (P.size[w.type] || 'S') && !w.br);
  });
  return p ? p.id : '';
}
// A preset keeps every widget (unknown ones go last at their own size) and drops page breaks; settings and ids stay.
export function applyPreset(layout, id) {
  const P = PRESETS.find((x) => x.id === id); if (!P) return clone(layout);
  const used = new Set(), out = [];
  for (const k of P.order) for (const w of layout) if (w.type === k && !used.has(w.id)) { used.add(w.id); const { br, ...rest } = w; out.push({ ...rest, size: P.size[k] || 'S' }); }
  for (const w of layout) if (!used.has(w.id)) { const { br, ...rest } = w; out.push(rest); }
  return out;
}

// Move a widget to page n (0-based). pages = ids on each dealt page, in order. It goes first on that page; later widgets reflow.
export function moveToPage(layout, id, n, pages) {
  const l = clone(layout), i = at(l, id); if (i < 0) return { layout: l, pos: -1 };
  const [w] = l.splice(i, 1); delete w.br;
  const flat = []; pages.forEach((pg, k) => pg.forEach((x) => { if (x !== id) { const idx = at(l, x); if (idx >= 0) flat.push([idx, k]); } }));
  const on = flat.filter((f) => f[1] === n), after = flat.filter((f) => f[1] > n);
  const pos = on.length ? on[0][0] : after.length ? after[0][0] : l.length;
  if (n > 0) w.br = true;
  if (pos < l.length && l[pos].br) delete l[pos].br;
  if (!on.length && pos < l.length) l[pos].br = true;
  l.splice(pos, 0, w);
  return { layout: l, pos };
}

// Undo and redo over whole snapshots (any JSON). push(current) before a change; undo(current) / redo(current) return the state to show.
export function createHistory(limit = 50) {
  let past = [], future = [];
  const j = JSON.stringify;
  return {
    push(s) { past.push(j(s)); if (past.length > limit) past.shift(); future = []; },
    undo(cur) { if (!past.length) return null; future.push(j(cur)); return JSON.parse(past.pop()); },
    redo(cur) { if (!future.length) return null; past.push(j(cur)); return JSON.parse(future.pop()); },
    canUndo: () => past.length > 0, canRedo: () => future.length > 0, clear() { past = []; future = []; },
  };
}
