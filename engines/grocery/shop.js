// Shopping mode and Finish trip (Grocery 10, p8 and p10). The views are pure over the model's plain items, so a redraw after a tick or an Undo needs no read;
// finishing is one action with one Undo (leftovers moved to a week or a store, or dropped).
import * as Aisle from './aisle.js';
import { remaining, itemName } from './lines.js';
import { round } from './units.js';

export const sectionOrder = (settings, store) => {
  const own = ((settings || {}).stores || []).find((x) => x.name === store), base = own && Array.isArray(own.sections) ? own.sections : Aisle.orderFor(((settings || {}).aisle || {})[store]);
  return base.concat(Aisle.DEFAULT_SECTIONS.filter((x) => !base.includes(x)));
};
const price = (x) => (x.pp != null ? x.pp : x.p) || 0;
export const sectionFor = (x, products = []) => { const p = x.pid ? products.find((q) => q.id === x.pid) : null; return p && p.section ? Aisle.sectionOf(p.section) : x.c || 'Pantry'; };

// items: model lines [{id, n, s, c, q, b, p, pp, rem, done, pid}]. store: the one being shopped (the biggest open one when not named).
export function tripView({ items, settings, aisle = null, products = [], store = null }) {
  const names = [...new Set(items.map((x) => x.s))], openN = (s) => items.filter((x) => x.s === s && !x.done).length;
  names.sort((a, b) => openN(b) - openN(a));
  const cur = names.includes(store) ? store : names[0] || null, mine = items.filter((x) => x.s === cur);
  const order = aisle && aisle[cur] ? aisle[cur] : sectionOrder(settings, cur);
  const sections = order.map((section) => ({ section, lines: mine.filter((x) => !x.done && sectionFor(x, products) === section) })).filter((g) => g.lines.length);
  return { store: cur, stores: names.map((name) => ({ name, left: openN(name), n: items.filter((x) => x.s === name).length })), sections,
    cart: mine.filter((x) => x.done), left: mine.filter((x) => !x.done).length,
    spent: round(items.reduce((a, x) => a + (x.b || 0) * price(x), 0), 2), toGo: round(items.reduce((a, x) => a + (x.rem || 0) * (x.p || 0), 0), 2),
    bought: items.filter((x) => x.done).length, of: items.length };
}

// decisions: [{id, qty, to}] where to is a week number, 'drop', or 'store:<name>' (next week, bought at that store)
export async function finishTrip(g, week, decisions) {
  const by = new Map(decisions.map((d) => [d.id, d])), rem = await g.remainder(week), products = await g.products(), next = week + 1, moved = [];
  const list = rem.map((x) => {
    const d = by.get(x.id) || {}, to = String(d.to || next), store = to.startsWith('store:') ? to.slice(6) : null, qty = d.qty != null ? d.qty : remaining(x);
    const target = to === 'drop' ? 0 : store ? next : +to;
    if (store && qty > 0) moved.push({ name: itemName(x, products), pid: x.productId || null, id: x.id, store });
    return { id: x.id, move: target > 0 && qty > 0, qty, to: target };
  });
  return g.journal.group('finish trip', async () => {
    const r = await g.rollover(week, list, true); if (r.error) return r;
    if (moved.length) {
      const lines = await g.linesOf(next);
      for (const m of moved) {
        const x = lines.find((l) => l.id === 'roll-' + week + '-' + m.id) || lines.find((l) => (m.pid ? l.productId === m.pid : itemName(l, products) === m.name) && remaining(l) > 0);
        if (x) await g.stores.assignLine(x.id, m.store);
      }
    }
    return { ...r, canUndo: true };
  });
}
