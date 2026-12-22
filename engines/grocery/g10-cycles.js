// E.cycles: create, change and remove cycles. A change re-makes the unbought cycle lines of the open weeks from this week on; bought lines stay.
import { cyclesFromSettings, dueDates, nextDue, weekFromCycles } from './cycles.js';
import { newLine, remaining } from './lines.js';
import { currentWeek } from './cycle.js';
import { addDays } from '../time/civil.js';

export function createCycles(E) {
  const { journal, today, store } = E;
  const all = async () => { const s = await E.settings(); return { s, cycles: cyclesFromSettings(s) }; };
  async function remake(t, id, before, after, s) {
    const products = await E.products(), cur = currentWeek(s.startDate, today());
    for (const h of await E.weeks()) {
      if (h.completed || h.week < cur) continue;
      const lines = await E.linesOf(h.week), was = new Set(weekFromCycles(h.week, before.filter((c) => c.id === id), s.startDate, products).map((l) => l.productId));
      const want = weekFromCycles(h.week, after.filter((c) => c.id === id), s.startDate, products);
      const mine = lines.filter((l) => l.cycle === id || (!l.cycle && l.source === 'schedule' && was.has(l.productId))), used = new Set();
      let n = 0;
      for (const d of want) { const x = mine.find((l) => !used.has(l.id) && l.productId === d.productId);
        if (x) { used.add(x.id); if (!(x.purchasedQty > 0)) await t.put('shopLines', x.id, { plannedQty: d.plannedQty, cycle: id, atStore: d.atStore || '' }); }
        else { const { id: _, ...line } = d; await t.put('shopLines', 'line-' + h.week + '-' + d.productId + '-c' + E.now().toString(36) + n++, newLine({ ...line, ord: 1e5 + n })); } }
      for (const x of mine) if (!used.has(x.id) && !(x.purchasedQty > 0) && !(x.carriedQty > 0) && !(x.dismissedQty > 0)) await t.del('shopLines', x.id);
    }
  }
  async function write(id, fn, msg) {
    const { s, cycles } = await all(), next = fn(cycles.map((c) => ({ ...c, items: (c.items || []).map((x) => ({ ...x })) })));
    if (next.error) return next;
    const t = journal.tx('cycle'); await t.put('settings', 'grocery', { cycles: next }); await remake(t, id, cycles, next, s); return t.done(msg, { id });
  }
  const clean = (items) => { const out = []; for (const x of items || []) { const q = Math.min(999, Math.max(0, Number(x.q) || 0)); if (x.p && q) { const e = out.find((o) => o.p === x.p); if (e) e.q = q; else out.push({ p: String(x.p), q }); } } return out; };
  const C = {
    list: async () => { const { cycles } = await all(), products = await E.products(), name = (p) => (products.find((q) => q.id === p) || {}).name;
      return cycles.map((c) => ({ ...c, next: nextDue(c, today()), count: (c.items || []).length, names: (c.items || []).map((x) => name(x.p)).filter(Boolean) })); },
    get: async (id) => (await C.list()).find((c) => c.id === id) || null,
    calendar: async (from = today(), days = 42) => (await all()).cycles.flatMap((c) => dueDates(c, from, addDays(from, days - 1)).map((date) => ({ date, cycleId: c.id, name: c.name }))).sort((a, b) => a.date.localeCompare(b.date)),
    save: async (f) => {
      const name = String(f.name || '').trim().slice(0, 60); if (!name) return { error: 'Give the cycle a name' };
      const id = f.id || 'c-' + E.now().toString(36) + Math.floor(E.rand() * 1e4).toString(36), unit = f.unit === 'month' ? 'month' : 'week', every = Math.min(52, Math.max(1, Math.round(+f.every) || 1));
      return write(id, (list) => { const old = list.find((c) => c.id === id), c = { id, name, every, unit, start: f.next || f.start || (old && old.start) || today(), store: f.store != null ? String(f.store) : (old && old.store) || '', items: clean(f.items || (old && old.items)), on: f.on != null ? !!f.on : old ? old.on !== false : true };
        return old ? list.map((x) => (x.id === id ? c : x)) : list.concat(c); }, name + ' saved');
    },
    remove: async (id) => { const c = await C.get(id); return c ? write(id, (list) => list.filter((x) => x.id !== id), c.name + ' removed') : { error: 'That cycle is gone' }; },
    addItem: async (id, p, q = 1) => { const c = await C.get(id), prod = await E.product(p); if (!c || !prod) return { error: 'That is gone' }; return write(id, (list) => list.map((x) => (x.id === id ? { ...x, items: clean(x.items.concat({ p, q })) } : x)), prod.name + ' added to ' + c.name); },
    removeItem: async (id, p) => { const c = await C.get(id); return c ? write(id, (list) => list.map((x) => (x.id === id ? { ...x, items: x.items.filter((i) => i.p !== p) } : x)), 'Removed from ' + c.name) : { error: 'That cycle is gone' }; },
  };
  return C;
}
