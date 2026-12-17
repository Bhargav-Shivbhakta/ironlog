// The view model: everything the views read, in one object per draw. Built from the engine (never from the DOM). Locked lists come through engine.view (sealed when locked).
import * as LST from '../../engines/notes/list.js';
import { dueShort } from '../../engines/notes/dates.js';
import { COLORS } from '../../engines/notes/config.js';

export const COLS = [['', 'No colour', 'var(--color-fill)', 'var(--color-line-strong)'], ['grocery', 'Green', 'var(--app-grocery-soft)', 'var(--app-grocery-graphic)'], ['diet', 'Orange', 'var(--app-diet-soft)', 'var(--app-diet-graphic)'], ['skin', 'Pink', 'var(--app-skin-soft)', 'var(--app-skin-graphic)'], ['schedule', 'Violet', 'var(--app-schedule-soft)', 'var(--app-schedule-graphic)'], ['clock', 'Blue', 'var(--app-clock-soft)', 'var(--app-clock-graphic)']];
void COLORS;
export const colOf = (L) => COLS.find((x) => x[0] === (L.col || '')) || COLS[0];
export const kidsOf = (L, id) => L.items.filter((x) => x.parent === id);
export const mixed = (L, it) => { const k = kidsOf(L, it.id); return k.length && !it.done && k.some((x) => x.done); };
export const counts = (L) => { const p = LST.prog(L.items); return { n: p.n, d: p.d, left: p.n - p.d, ticked: L.items.filter((x) => x.done).length, pct: p.pct }; };
export const nextUndone = (L) => LST.nextUndone(L.items);
export function summary(L, today) { if (L.locked) return L.sealed ? 'Locked' : 'Locked · open'; const due = L.due ? ' · due ' + dueShort(L.due, today) : ''; if (L.kind === 'note') return (L.share === 'both' ? 'Shared note' : 'Note') + due; const c = counts(L); return (!c.n ? 'No items yet' : c.left ? c.left + ' left' : 'All ticked') + due; }
export async function buildModel(engine, UI) {
  const today = engine.today(), people = engine.people(), me = engine.meId(), out = [];
  for (const h of engine.ordered('edit')) {
    const v = h.locked ? await engine.view(h.id) : null, items = h.locked ? (v.items || []) : engine.itemsOf(h.id).slice();
    out.push({ id: h.id, n: h.locked ? v.title : h.title, kind: h.type === 'note' ? 'note' : 'check', pin: !!h.pin, share: h.space === 'me' ? 'me' : 'both', space: h.space, due: h.due || '', rem: h.due ? h.remind : 'off', col: h.color || '', ago: engine.agoOf(h.id), html: h.locked ? (v.html || '') : h.html || '', items, tags: h.tags || [], locked: !!h.locked, sealed: !!(v && v.sealed), shopping: !!h.shopping, autoSort: !!h.autoSort, hide: h.hide, reset: engine.resetText(h.id), att: (h.attachments || []).length, canWrite: engine.canWrite(h.id), role: engine.roleOf(h.id) });
  }
  const by = new Map(out.map((x) => [x.id, x])), cur = by.get(UI.cur) || out[0] || null; if (cur) UI.cur = cur.id;
  return { engine, today, people, me, lists: out, by, cur, UI, counts: engine.counts(), due: engine.dueNow(), nameOf: (id) => (people.find((p) => p.id === id) || {}).name || '', initial: (id) => ((people.find((p) => p.id === id) || {}).name || '?').slice(0, 1).toUpperCase(), partner: people.find((p) => p.id !== me) || null };
}
