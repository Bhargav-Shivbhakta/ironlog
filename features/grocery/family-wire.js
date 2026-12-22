import { cents } from '../../engines/grocery/family.js';
// Budget for "Split in Budget's Shared": each person's part of the trip becomes one shared expense split equally, so Budget's own settle-up evens it out.
// The trip total that AUT-036 had already logged (note "Grocery trip", same day and amount) is taken out first so money is never counted twice. One Undo.
export function budgetSplitFor(engine) {
  return async (info, { date }) => {
    const e = await engine(), book = await e.book(), undo = [];
    const cat = async (scope) => { const find = async () => ((await e.book())[scope].categories || []).find((c) => c.name.toLowerCase() === 'groceries'); if (!(await find())) await e.put('categories', scope, { name: 'Groceries', budget: 0, color: (typeof document !== 'undefined' && getComputedStyle(document.documentElement).getPropertyValue('--app-grocery-graphic').trim()) || '' }); return (await find()).id; };
    for (const scope of ['personal', 'shared']) {
      const hit = (book[scope].transactions || []).find((t) => t.date === date && /^grocery trip|^groceries \(trip\)/i.test(t.note || '') && Math.abs(t.amount - info.total) < 0.005);
      if (hit) { const r = await e.deleteTxn(scope, hit.id); undo.push(r.undo); break; }
    }
    const categoryId = await cat('shared'), ids = info.people.map((p) => p.id);
    for (const p of info.people.filter((x) => x.paid > 0)) {
      const set = info.people.every((x) => x.pct != null), parts = cents(Math.round(p.paid * 100), info.people.map((x) => (set ? x.pct : 1))), shares = Object.fromEntries(ids.map((id, i) => [id, parts[i] / 100]));
      const r = await e.addTxn({ amount: p.paid, type: 'expense', scope: 'shared', categoryId, who: p.id, date, note: 'Grocery trip, split', shares });
      if (!r.ok) throw new Error(r.error || 'Not saved'); undo.push(r.undo);
    }
    return { undo: async () => { for (const u of undo.reverse()) await u(); } };
  };
}
