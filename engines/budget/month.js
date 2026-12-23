// The month: what was spent, the money snapshot ("left to spend"), what is coming up, the 30 / 90 day forecast, charts.
// Ported from apps/budget.html (monthSpend … moneySnapshot, upcomingEvents, computeForecast, renderOverviewStats, charts).
// `book` = {personal:{transactions, categories, bills, recurring, debts, accounts, investments, income}, shared:{same}, prefs:{acct:{}}}.
import { RECUR_LABEL, BILL_MONTHS, BILL_FREQ_LABEL, INCOME_CATS, INCLUDED_BY_DEFAULT, round2, catParts, inCat, hasCat } from './core.js';
import { monthKey, spendKey, endOfMonth, datesByDueDay, incomeDates, recurDate, billStepDate, occurrencesWithin, occurrencesByDueDay, ymAdd, pad2, addDays, daysBetween } from './dates.js';
import { isMonthly, status as billStatus, occurrences as billOccurrences } from './bills.js';

export const L = (book, scope, key) => (book && book[scope] && book[scope][key]) || [];
export const scoped = (book, key) => ['personal', 'shared'].flatMap((sc) => L(book, sc, key).map((x) => Object.assign({ _scope: sc }, x)));
export const allTxns = (book) => L(book, 'personal', 'transactions').concat(L(book, 'shared', 'transactions'));

export const monthSpend = (txns, key) => txns.filter((t) => t.type === 'expense' && spendKey(t.date) === key).reduce((s, t) => s + Number(t.amount || 0), 0);
export const monthIncome = (txns, key) => txns.filter((t) => t.type === 'income' && spendKey(t.date) === key).reduce((s, t) => s + Number(t.amount || 0), 0);
export const categorySpend = (txns, catId, key) => txns.filter((t) => t.type === 'expense' && hasCat(t, catId) && spendKey(t.date) === key).reduce((s, t) => s + inCat(t, catId), 0);
// What `me` really bears of a shared expense: if they paid, the total minus what the other owes back; if the other paid, just the owed part.
export function myShareOf(t, me) {
  if (t.shares && t.shares[me] != null) return Number(t.shares[me]) || 0;          // split among several people: your own part
  const amt = Number(t.amount) || 0;
  const owed = (t.owedAmount != null && t.owedAmount !== '') ? Number(t.owedAmount) : Math.round(amt / 2 * 100) / 100;
  return t.who === me ? Math.max(0, amt - owed) : Math.min(amt, owed);
}
export const monthMyShareShared = (sharedTxns, key, me) => sharedTxns.filter((t) => t.type === 'expense' && spendKey(t.date) === key).reduce((s, t) => s + myShareOf(t, me), 0);

export function catLookup(book) {
  const find = (scope, id) => {
    const f = (x) => x.id === id, other = scope === 'shared' ? 'personal' : 'shared', inc = (sc) => L(book, sc, 'incomeCats');
    return L(book, scope, 'categories').find(f) || inc(scope).find(f) || inc(other).find(f) || INCOME_CATS.find(f);
  };
  return { find, name: (scope, id) => { const c = find(scope, id); return c ? c.name : 'Uncategorized'; }, color: (scope, id) => { const c = find(scope, id); return c ? c.color : '#999'; } };
}

// ---- Overview ----
export function overviewStats(book, today, me) {
  const key = spendKey(today), P = L(book, 'personal', 'transactions'), S = L(book, 'shared', 'transactions');
  const mySpent = monthSpend(P, key), sharedSpent = monthSpend(S, key), totalSpent = mySpent + monthMyShareShared(S, key, me);
  const cats = L(book, 'personal', 'categories').map((c) => ({ scope: 'personal', c })).concat(L(book, 'shared', 'categories').map((c) => ({ scope: 'shared', c })));
  const budgeted = cats.filter((x) => (Number(x.c.budget) || 0) > 0);
  const totalBudget = budgeted.reduce((s, x) => s + Number(x.c.budget), 0);
  const budgetedSpent = budgeted.reduce((s, x) => s + categorySpend(L(book, x.scope, 'transactions'), x.c.id, key), 0);
  return { mySpent, sharedSpent, totalSpent, totalBudget, budgetedSpent, remaining: totalBudget - budgetedSpent };
}
// spend per category this month: {name, color, amount}, biggest first, top 8
// me (optional): a shared expense counts as your part only and its row says "(shared)", so the rows add up to "Spent"; without it the whole amounts (the live app's chart)
export function categoryChart(book, today, me = null) {
  const key = spendKey(today), by = {}, cl = catLookup(book);
  ['personal', 'shared'].forEach((sc) => L(book, sc, 'transactions').filter((t) => t.type === 'expense' && spendKey(t.date) === key).forEach((t) => { const all = me && sc === 'shared' ? myShareOf(t, me) : Number(t.amount || 0), tot = Number(t.amount) || 0; for (const p of catParts(t)) { const k = sc + ':' + p.categoryId; by[k] = (by[k] || 0) + (tot ? all * (Number(p.amount) || 0) / tot : 0); } }));
  return Object.keys(by).map((k) => { const [sc, id] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)]; return { name: cl.name(sc, id) + (me && sc === 'shared' ? ' (shared)' : ''), color: cl.color(sc, id), amount: Math.round(by[k] * 100) / 100 }; }).sort((a, b) => b.amount - a.amount).slice(0, 8);
}
// the last 6 months of "what you spent" (your own plus your share of shared)
export function trend(book, today, me) {
  const tk = spendKey(today), y = +tk.slice(0, 4), m = +tk.slice(5, 7) - 1, months = [];
  for (let i = 5; i >= 0; i--) { const [ty, tm] = ymAdd(y, m, -i); months.push(ty + '-' + pad2(tm + 1)); }
  return months.map((k) => ({ key: k, total: monthSpend(L(book, 'personal', 'transactions'), k) + monthMyShareShared(L(book, 'shared', 'transactions'), k, me), current: k === tk }));
}
// one category's progress for the month
export function catProgress(cat, txns, today) {
  const spent = categorySpend(txns, cat.id, spendKey(today)), budget = Number(cat.budget) || 0;
  return { spent, budget, pct: budget > 0 ? Math.min(100, Math.round(spent / budget * 100)) : 0, over: budget > 0 && spent > budget };
}

// ---- upcoming events, snapshot ----
export const accountIncluded = (a, prefs) => { const v = prefs && prefs.acct && prefs.acct[a.id]; if (v !== undefined) return !!v; return INCLUDED_BY_DEFAULT.indexOf(a.type) !== -1; };

// everything that will move money between from and to, soonest first. Overdue bills count as due today.
export function upcomingEvents(book, from, to, today, catName = () => 'Uncategorized') {
  const ev = [], tm = monthKey(today);
  scoped(book, 'bills').forEach((b) => {
    const amt = Number(b.amount) || 0, tag = b._scope === 'shared' ? 'Shared bill' : 'Bill';
    if (isMonthly(b)) {
      const st = billStatus(b, today);
      if (st === 'overdue' && from === today) ev.push({ date: from, title: b.name, sub: tag + ' · overdue', amount: amt, kind: 'out', overdue: true });
      datesByDueDay(b.dueDay, from, to).forEach((d) => {
        if (d.slice(0, 7) === tm && b.lastLoggedMonth === tm) return;
        if (d.slice(0, 7) === tm && st === 'overdue') return;
        ev.push({ date: d, title: b.name, sub: tag, amount: amt, kind: 'out' });
      });
    } else {
      const step = BILL_MONTHS[b.freq] || 12, day = Number(b.dueDay) || +b.nextDue.slice(8); let d = b.nextDue;
      for (let g = 0; g < 40 && d <= to; g++) {
        if (d < from) ev.push({ date: from, title: b.name, sub: tag + ' · overdue', amount: amt, kind: 'out', overdue: true });
        else ev.push({ date: d, title: b.name, sub: tag + ' · ' + BILL_FREQ_LABEL[b.freq].toLowerCase(), amount: amt, kind: 'out' });
        d = billStepDate(d, step, day);
      }
    }
  });
  scoped(book, 'debts').forEach((d) => { if (!d.dueDay || !(Number(d.min) > 0)) return; datesByDueDay(d.dueDay, from, to).forEach((x) => ev.push({ date: x, title: d.name, sub: 'Debt minimum payment', amount: Number(d.min), kind: 'out' })); });
  scoped(book, 'income').forEach((n) => { incomeDates(n, from, to).forEach((x) => ev.push({ date: x, title: n.name, sub: 'Income · ' + String(n.frequency || '').toLowerCase(), amount: Number(n.amount) || 0, kind: 'in' })); });
  ['personal', 'shared'].forEach((sc) => { L(book, sc, 'recurring').forEach((r) => {
    if (r.paused) return;
    for (let k = r.nextIndex || 0, g = 0; g < 400; k++, g++) {
      const d = recurDate(r.startDate, r.freq, k); if (!d || d > to || (r.endDate && d > r.endDate)) break;
      if (d >= from) ev.push({ date: d, title: r.note || catName(sc, r.categoryId), sub: 'Repeats · ' + (RECUR_LABEL[r.freq] || '').toLowerCase(), amount: Number(r.amount) || 0, kind: r.type === 'income' ? 'in' : 'out' });
    }
  }); });
  ev.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === 'in' ? -1 : 1));
  return ev;
}
// "Left to spend" = money in the accounts you tick + income still expected this month − bills, debt payments and repeats still to pay this month
export function moneySnapshot(book, today, catName) {
  const end = endOfMonth(today), accts = scoped(book, 'accounts').filter((a) => accountIncluded(a, book.prefs));
  const bank = accts.reduce((s, a) => s + (Number(a.balance) || 0), 0);
  const ev = upcomingEvents(book, today, end, today, catName), ins = ev.filter((e) => e.kind === 'in'), outs = ev.filter((e) => e.kind === 'out');
  const inSum = ins.reduce((s, e) => s + e.amount, 0), outSum = outs.reduce((s, e) => s + e.amount, 0);
  return { bank, accts, ev, ins, outs, inSum, outSum, left: bank + inSum - outSum, daysLeft: daysBetween(today, end) + 1, end };
}

// ---- forecast: current balances + scheduled income − bills, repeats and debt minimums, for `days` days ----
export function computeForecast(book, days, today) {
  const totalBalance = scoped(book, 'accounts').reduce((s, a) => s + (Number(a.balance) || 0), 0);
  let incomeTotal = scoped(book, 'income').reduce((s, n) => s + occurrencesWithin(n.nextDate, n.frequency, days, today) * (Number(n.amount) || 0), 0);
  const billsTotal = L(book, 'personal', 'bills').concat(L(book, 'shared', 'bills')).reduce((s, b) => s + billOccurrences(b, days, today) * (Number(b.amount) || 0), 0);
  const debtMinTotal = scoped(book, 'debts').reduce((s, d) => s + occurrencesByDueDay(d.dueDay, days, today) * (Number(d.min) || 0), 0);
  let recurIn = 0, recurOut = 0; const horizon = addDays(today, days);
  L(book, 'personal', 'recurring').concat(L(book, 'shared', 'recurring')).forEach((r) => {
    if (r.paused) return;
    for (let k = r.nextIndex || 0, g = 0; g < 500; k++, g++) {
      const d = recurDate(r.startDate, r.freq, k);
      if (!d || d > horizon || (r.endDate && d > r.endDate)) break;
      if (r.type === 'income') recurIn += Number(r.amount) || 0; else recurOut += Number(r.amount) || 0;
    }
  });
  incomeTotal += recurIn;
  return { totalBalance, incomeTotal, billsTotal: billsTotal + recurOut, debtMinTotal, projected: totalBalance + incomeTotal - (billsTotal + recurOut) - debtMinTotal };
}
export { round2 };
