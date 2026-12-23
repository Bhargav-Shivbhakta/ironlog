// The numbers the widget and its sheets show, from the book. Plain data out (no HTML). Shapes follow design/widgets/budget.html.
import { overviewStats, monthMyShareShared, categorySpend, myShareOf, upcomingEvents, moneySnapshot, scoped, L, catLookup, monthSpend } from './month.js';
import { status as billStatus, daysAway, dueDate, isMonthly } from './bills.js';
import { sharedBalance, unsettled, memberBalances } from './shared.js';
import { pace } from './pace.js';
import { debtsDueSoon, accountsMaturingSoon } from './wealth.js';
import { spendKey, spendRange, addDays, datesByDueDay, incomeDates } from './dates.js';
import { carryIn } from './rollover.js';
import { inCat, hasCat } from './core.js';

const n = (v) => Number(v) || 0;
// one category's "my share" this month: a shared expense counts only what you bear
function mySpendIn(book, scope, cat, key, me) {
  const t = L(book, scope, 'transactions').filter((x) => x.type === 'expense' && hasCat(x, cat.id) && spendKey(x.date) === key), frac = (x) => (n(x.amount) ? inCat(x, cat.id) / n(x.amount) : 0);
  return scope === 'shared' ? t.reduce((s, x) => s + myShareOf(x, me) * frac(x), 0) : t.reduce((s, x) => s + inCat(x, cat.id), 0);
}
export function monthFigures(book, today, me) {
  const key = spendKey(today), ov = overviewStats(book, today, me), rows = [];
  ['personal', 'shared'].forEach((sc) => L(book, sc, 'categories').filter((c) => n(c.budget) > 0).forEach((c) => { const carry = carryIn(c, key, (k) => mySpendIn(book, sc, c, k, me)); rows.push({ id: c.id, scope: sc, name: c.name, budget: n(c.budget) + carry, carry, spent: Math.round(mySpendIn(book, sc, c, key, me) * 100) / 100, color: c.color }); }));
  const limit = rows.reduce((s, c) => s + c.budget, 0), spent = Math.round(ov.totalSpent * 100) / 100;
  const p = pace({ limit, spent, today });
  return { limit, spent, left: limit - spent, pace: p, cats: rows, closest: rows.slice().sort((a, b) => b.spent / b.budget - a.spent / a.budget), hasLimit: limit > 0, day: p.day, days: p.days, daysLeft: p.daysLeft, income: Math.round(L(book, 'personal', 'transactions').concat(L(book, 'shared', 'transactions')).filter((t) => t.type === 'income' && spendKey(t.date) === key).reduce((s, t) => s + n(t.amount), 0) * 100) / 100 };
}
// what is coming: bills (paid ones shown as paid), debt minimums, paydays, for the next 30 days
export function coming(book, today, catName) {
  const end = addDays(today, 30), out = [];
  scoped(book, 'bills').forEach((b) => {
    const st = billStatus(b, today), d = dueDate(b, today);
    if (!isMonthly(b) && d > end) return;
    out.push({ kind: 'bill', scope: b._scope, id: b.id, name: b.name, amount: n(b.amount), date: d, paid: st === 'paid', status: st, days: daysAway(b, today) });
  });
  scoped(book, 'debts').forEach((d) => { if (!d.dueDay || !(n(d.min) > 0)) return; const x = datesByDueDay(d.dueDay, today, end)[0]; if (x) out.push({ kind: 'debt', scope: d._scope, id: d.id, name: d.name, amount: n(d.min), date: x, paid: false, status: 'upcoming' }); });
  scoped(book, 'income').forEach((i) => { const x = incomeDates(i, today, end)[0]; if (x) out.push({ kind: 'pay', scope: i._scope, id: i.id, name: i.name, amount: n(i.amount), date: x, paid: false }); });
  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === 'pay' ? -1 : 1));
}
// things that need you right now (the widget's line): bills not paid and due within 7 days (or late), and shared money to settle
export function needs(book, today, me, members = null) {
  const o = [];
  scoped(book, 'bills').forEach((b) => { const st = billStatus(b, today); if (st !== 'paid' && daysAway(b, today) <= 7) o.push({ kind: 'bill', scope: b._scope, id: b.id, name: b.name, amount: n(b.amount), date: dueDate(b, today), status: st }); });
  const bal = sharedBalance(L(book, 'shared', 'transactions'), me), mb = members && members.length > 2 ? memberBalances(L(book, 'shared', 'transactions'), me, members) : null;
  if (mb ? mb.some((x) => Math.abs(x.amount) > 0.004) : Math.abs(bal) > 0.004) o.push({ kind: 'settle', amount: mb ? mb.reduce((s, x) => s + Math.abs(x.amount), 0) : Math.abs(bal), balance: mb ? mb.reduce((s, x) => s + x.amount, 0) : bal, count: unsettled(L(book, 'shared', 'transactions')).length });
  debtsDueSoon(book, 5, today).forEach((d) => o.push({ kind: 'debt', scope: d._scope, id: d.id, name: d.name, amount: n(d.min) }));
  accountsMaturingSoon(book, 30, today).forEach((a) => o.push({ kind: 'maturity', scope: a._scope, id: a.id, name: a.name, date: a.maturity }));
  const review = L(book, 'personal', 'transactions').concat(L(book, 'shared', 'transactions')).filter((t) => t.status === 'review').length;
  if (review) o.push({ kind: 'review', count: review });
  return o;
}
// the next 30 days of the balance: today's balance, the rest of this month's budget spread over its days, the next months at the same pace,
// dated bills, debt minimums, repeats and pay on their day. {pts[0..30], end, min, minDay, minDate}
export function projection(book, today, me) {
  const mf = monthFigures(book, today, me), snap = moneySnapshot(book, today), pts = []; let bal = snap.bank; pts.push(bal);
  const left = Math.max(0, mf.limit - mf.spent), dl = mf.daysLeft + 1, ev = upcomingEvents(book, addDays(today, 1), addDays(today, 30), today);
  for (let i = 1; i <= 30; i++) {
    const d = addDays(today, i), same = spendKey(d) === spendKey(today);
    bal -= same ? left / Math.max(1, dl) : mf.limit / spendRange(spendKey(d)).days;
    ev.filter((e) => e.date === d).forEach((e) => { bal += e.kind === 'in' ? e.amount : -e.amount; });
    pts.push(bal);
  }
  const min = Math.min(...pts), minDay = pts.indexOf(min);
  return { pts, end: pts[30], min, minDay, minDate: addDays(today, minDay), start: pts[0] };
}
export const recent = (book, filter = 'all', limit = 5, today) => {
  const f = filter === 'Mine' || filter === 'personal' ? 'personal' : filter === 'Shared' || filter === 'shared' ? 'shared' : 'all';
  return scoped(book, 'transactions').filter((t) => t.status !== 'review' && (f === 'all' || t._scope === f))
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || n(b.createdAt) - n(a.createdAt)).slice(0, limit);
};
export { catLookup, monthSpend, monthMyShareShared, categorySpend };
