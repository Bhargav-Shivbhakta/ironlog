// What Budget provides to the other apps (contract.js PROVIDES.budget). Reads and writes only through the Budget engine.
import * as Bills from '../../../engines/budget/bills.js';
import { allowance, defaultFoodCats, foodSpent } from '../../../engines/budget/food.js';
import { monthKey } from '../../../engines/budget/dates.js';
import { myShareOf } from '../../../engines/budget/month.js';

export function createBudgetAdapter(h) {
  const E = () => h.engine('budget'), today = () => h.today();
  const all = async () => { const b = await (await E()).book(); return ['personal', 'shared'].flatMap((scope) => (b[scope].bills || []).map((x) => ({ ...x, scope }))); };
  const shape = (b) => { const t = today(), st = Bills.status(b, t); return { id: b.id, name: b.name, amount: Number(b.amount) || 0, due: Bills.dueDate(b, t), paid: st === 'paid', status: st, daysAway: Bills.daysAway(b, t), scope: b.scope }; };
  const find = async (id) => (await all()).find((b) => b.id === id) || null;
  const api = {
    async bill(id) { const b = await find(id); return b ? shape(b) : null; },
    // To-Do's Up next source: bills due today or late, paid in one tap
    async upNext({ day }) { return (await all()).map(shape).filter((b) => !b.paid && b.due <= day).map((b) => ({ ref: b.id, title: 'Pay ' + b.name, sub: String(b.amount), min: 540, act: 'pay' })); },
    async pay(id) { const b = await find(id); if (!b) return { ok: false, message: 'Bill not found' }; const r = await (await E()).payBill(b.scope, id); return { ok: !!r.ok, message: r.msg, undo: r.undo, amount: r.amount }; },
    async unpay(id) { const b = await find(id); if (!b) return { ok: false }; const r = await (await E()).unpayBill(b.scope, id); return { ok: !!r.ok, undo: r.undo }; },
    async overdue() { return (await all()).map(shape).filter((b) => b.status === 'overdue'); },
    async billsDue(within = 3) { return (await all()).map(shape).filter((b) => !b.paid && b.daysAway <= within && b.status !== 'overdue').concat((await all()).map(shape).filter((b) => b.status === 'overdue')); },
    // an expense from another app (a finished trip). `category` is a name; it is made if missing. Returns {id, undo}.
    async addExpense({ date, amount, category, note, sourceId, scope = 'personal' }) {
      const e = await E(), b = await e.book(), cats = b[scope].categories || []; let c = cats.find((x) => x.name.toLowerCase() === String(category).toLowerCase());
      if (!c) { await e.put('categories', scope, { name: category, budget: 0, color: '#AD7B20' }); c = (await e.book())[scope].categories.find((x) => x.name === category); }
      const r = await e.addTxn({ amount, type: 'expense', scope, categoryId: c && c.id, date: date || today(), note: note || '', who: h.me() });
      if (!r.ok) throw new Error(r.error || 'Not saved'); return { id: r.id, scope, undo: r.undo };
    },
    async removeExpense(id, scope = 'personal') { const r = await (await E()).deleteTxn(scope, id); return { ok: !!r.ok }; },
    // the food limit: what is left of the month's food money after what was spent and what is planned (Diet's plan, Grocery's list)
    async foodAllowance({ planned = 0 } = {}) {
      const e = await E(), b = await e.book(), t = today(), s = (await e.settings()).food || {}, cats = (b.personal.categories || []).concat(b.shared.categories || []), ids = s.cats || defaultFoodCats(cats);
      const spent = ['personal', 'shared'].reduce((sum, sc) => sum + foodSpent((b[sc].transactions || []).filter((x) => monthKey(x.date) === monthKey(t)), ids, sc === 'shared' ? (x) => myShareOf(x, h.me()) : undefined), 0);
      return { limit: Number(s.limit) || 0, spent: Math.round(spent * 100) / 100, planned, ...allowance({ limit: Number(s.limit) || 0, spent, planned, today: t }) };
    },
    // what is left for food this month (Grocery's "Why?" in Shopping): the food limit, else the Groceries categories' budgets; hasLimit false when neither is set
    async monthLeft() {
      const a = await api.foodAllowance();
      if (a.limit > 0) return { hasLimit: true, limit: a.limit, spent: a.spent, left: Math.round((a.limit - a.spent) * 100) / 100 };
      const e = await E(), b = await e.book(), month = monthKey(today()); let limit = 0, spent = 0;
      for (const sc of ['personal', 'shared']) for (const c of (b[sc].categories || []).filter((x) => /^grocer/i.test(x.name) && Number(x.budget) > 0)) {
        limit += Number(c.budget); spent += foodSpent((b[sc].transactions || []).filter((x) => monthKey(x.date) === month), [c.id], sc === 'shared' ? (x) => myShareOf(x, h.me()) : undefined);
      }
      return { hasLimit: limit > 0, limit, spent: Math.round(spent * 100) / 100, left: Math.round((limit - spent) * 100) / 100 };
    },
    async setFoodLimit(limit) { const e = await E(); await e.settings({ food: { ...((await e.settings()).food || {}), limit } }); e.emit('budget.foodLimitChanged', { limit }); return { ok: true }; },
  };
  return api;
}
