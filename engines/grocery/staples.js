// E.staples: cycle items due and not on the list, things running low (one tap adds them), and your usuals (bought often, in no cycle yet).
import { cyclesFromSettings, dueDates } from './cycles.js';
import { newLine } from './lines.js';
import { weekStart } from './cycle.js';
import { addDays } from '../time/civil.js';

export function createStaples(E) {
  const { journal, today } = E;
  const active = async () => { const s = await E.settings(), w = s.activeWeek; return { s, w, lines: (await E.ensureWeek(w, { preview: true })).lines }; };
  const S = {
    // due in the week you are shopping for (later weeks get theirs when they come)
    due: async () => {
      const { s, w, lines } = await active(), first = weekStart(s.startDate, w), from = first > today() ? first : today(), products = await E.products(), on = new Set(lines.map((l) => l.productId)), out = new Map();
      for (const c of cyclesFromSettings(s)) { const d = dueDates(c, from, addDays(first, 6))[0]; if (!d) continue;
        for (const x of c.items) { const p = products.find((q) => q.id === x.p); if (p && !on.has(p.id) && !out.has(p.id)) out.set(p.id, { productId: p.id, name: p.name, qty: x.q, from: c.name, date: d }); } }
      return [...out.values()];
    },
    low: async () => {
      const { lines } = await active(), on = new Set(lines.filter((l) => (l.plannedQty || 0) - (l.carriedQty || 0) - (l.dismissedQty || 0) > (l.purchasedQty || 0)).map((l) => l.productId)), out = new Map(), pantry = await E.pantryMap();
      for (const n of await E.predicted()) { const d = Math.max(0, Math.floor(n.pred.daysLeft)); out.set(n.product.id, { productId: n.product.id, name: n.product.name, daysLeft: d, why: d ? 'Runs out in ' + d + (d === 1 ? ' day' : ' days') : 'Runs out today' }); }
      for (const p of await E.lowStock()) if (!out.has(p.id)) out.set(p.id, { productId: p.id, name: p.name, daysLeft: null, why: ((pantry[p.id] || {}).onHand || 0) > 0 ? 'Running low' : 'Used up' });
      return [...out.values()].filter((x) => !on.has(x.productId)).sort((a, b) => (a.daysLeft ?? 99) - (b.daysLeft ?? 99));
    },
    topUp: async (ids) => {
      const due = await S.due(), low = await S.low(), products = await E.products(), want = new Map();
      for (const x of due) want.set(x.productId, x.qty); for (const x of low) if (!want.has(x.productId)) want.set(x.productId, 1);
      if (ids) { for (const id of ids) if (!want.has(id)) want.set(id, 1); for (const id of [...want.keys()]) if (!ids.includes(id)) want.delete(id); }
      const { w, lines } = await active(); await E.ensureWeek(w); const t = journal.tx('top up'); let n = 0, name = '';
      for (const [id, q] of want) { const p = products.find((x) => x.id === id); if (!p || lines.some((l) => l.productId === id && (l.purchasedQty || 0) < l.plannedQty)) continue;
        const lid = 'staples-' + w + '-' + id + '-' + E.now().toString(36); await t.put('shopLines', lid, newLine({ week: w, productId: id, plannedQty: q, unitPrice: p.price || 0, source: 'staples', ord: 3e5 + n })); E.emit('shop.lineAdded', { lineId: lid, productId: id }); n++; name = p.name; }
      return t.done(n === 1 ? name + ' added' : n ? 'Added ' + n + ' staples' : 'Already on the list', { count: n, ...(n ? {} : { canUndo: false }) });
    },
    usuals: async ({ trips = 6, min = 4 } = {}) => {
      const done = (await E.weeks()).filter((w) => w.completed).sort((a, b) => b.week - a.week).slice(0, trips); if (done.length < 3) return [];
      const n = {}; for (const h of done) { const seen = new Set((await E.linesOf(h.week)).filter((l) => l.productId && l.purchasedQty > 0).map((l) => l.productId)); for (const id of seen) n[id] = (n[id] || 0) + 1; }
      const s = await E.settings(), inCycle = new Set(cyclesFromSettings(s).flatMap((c) => c.items.map((x) => x.p))), need = done.length < trips ? Math.ceil(done.length * min / trips) : min, products = await E.products();
      return Object.keys(n).filter((id) => n[id] >= need && !inCycle.has(id)).map((id) => ({ productId: id, name: (products.find((p) => p.id === id) || {}).name, count: n[id], of: done.length })).filter((x) => x.name).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    },
  };
  return S;
}
