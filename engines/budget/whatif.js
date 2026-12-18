// What-if planner (budget-ten #21): "what if I cut eating out by 50, or take a new job at +400, or buy a 600 thing in March?"
// Never writes anything. A scenario is a list of changes; the answer is the same plan twice (as it is, and with the changes) month by month.
// change = {id, label, amount (money in a month; negative = money out), from (0 = this month), months (null = for good), once (one-off)}
import { computeForecast } from './month.js';
import { monthFigures } from './figures.js';
import { payoffPlan, accountStats } from './wealth.js';
import { goalStatus } from './goals.js';
import { debtRows } from './wealth.js';
import { ymAdd, pad2 } from './dates.js';
const n = (v) => Number(v) || 0, r2 = (v) => Math.round(v * 100) / 100;
// the plain starting plan: a month of pay minus a month of spending (your budgets, else what you spent last month) and debt minimums
export function baseline(book, today, me, lastMonthSpent = 0) {
  const f = computeForecast(book, 30, today), mf = monthFigures(book, today, me), out = mf.limit > 0 ? mf.limit : n(lastMonthSpent) || f.billsTotal;
  const income = f.incomeTotal, debts = f.debtMinTotal, net = income - out - debts;
  return { income: r2(income), spending: r2(out), debts: r2(debts), net: r2(net), start: r2(accountStats(book).liquid), basis: mf.limit > 0 ? 'budgets' : 'last month' };
}
const applies = (c, i) => i >= (c.from || 0) && (c.once ? i === (c.from || 0) : c.months == null || i < (c.from || 0) + c.months);
export function plan(book, today, me, changes = [], { months = 12, lastMonthSpent = 0 } = {}) {
  const b = baseline(book, today, me, lastMonthSpent), rows = []; let a = b.start, w = b.start;
  const y = +today.slice(0, 4), m0 = +today.slice(5, 7) - 1, active = changes.filter((c) => n(c.amount) !== 0);
  for (let i = 0; i < months; i++) {
    const delta = active.filter((c) => applies(c, i)).reduce((s, c) => s + n(c.amount), 0);
    a += b.net; w += b.net + delta; const [ty, tm] = ymAdd(y, m0, i + 1);
    rows.push({ key: ty + '-' + pad2(tm + 1), as: r2(a), with: r2(w), diff: r2(w - a), delta: r2(delta) });
  }
  const last = rows[rows.length - 1] || { as: b.start, with: b.start, diff: 0 }, monthly = r2(active.filter((c) => !c.once && c.months == null).reduce((s, c) => s + n(c.amount), 0));
  const low = rows.reduce((m, r) => (r.with < m.with ? r : m), rows[0] || { with: b.start, key: '' });
  // what the freed money does to your debts and goals (only when the changes add money each month)
  const extra = Math.max(0, monthly), ds = debtRows(book).rows, as = ds.length ? payoffPlan(ds, { strategy: 'avalanche', extra: 0, today }) : null, ws = ds.length && extra > 0 ? payoffPlan(ds, { strategy: 'avalanche', extra, today }) : null;
  return { base: b, rows, end: { as: last.as, with: last.with, diff: last.diff }, monthly, low: { key: low.key, balance: low.with, negative: low.with < 0 }, debt: as && ws && as.paid && ws.paid ? { monthsSooner: as.months - ws.months, interestSaved: r2(as.interest - ws.interest) } : null,
    goals: ((book.settings && book.settings.goals) || []).map((g) => { const left = Math.max(0, n(g.target) - n(g.saved)), st = goalStatus(g, today); return { id: g.id, name: g.name, monthsSooner: extra > 0 && st.perMonth > 0 ? Math.max(0, Math.ceil(left / st.perMonth) - Math.ceil(left / (st.perMonth + extra))) : 0 }; }).filter((g) => g.monthsSooner > 0) };
}
// plain words first (U-10): one sentence; the numbers sit behind Why?
export function advice(p) {
  if (!p.rows.length || !p.monthly && !p.rows.some((r) => r.delta)) return 'Add a change to see what it does to your year.';
  if (p.low.negative) return 'This plan runs out of money. Try a smaller change.';
  if (p.end.diff > 0) return `This leaves you better off by the end of the year.`;
  if (p.end.diff < 0) return 'This leaves you worse off by the end of the year.';
  return 'This changes nothing by the end of the year.';
}
