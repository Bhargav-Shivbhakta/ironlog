// Debts, accounts and CDs, investments: the numbers on those screens. Ported from apps/budget.html (renderDebt, debtsDueSoon,
// accountInterestPreview, renderAccountsStats, accountsMaturingSoon, renderInvestments) plus NEW payoff plans (debt strategy was only a label).
import { scoped } from './month.js';
import { nextDueDay, addDays } from './dates.js';
import { round2 } from './core.js';

const n = (v) => Number(v) || 0;
// ---- debts ----
// the live list: highest APR first, with "~N mo at min payment" (balance ÷ minimum, interest ignored)
export function debtRows(book) {
  const rows = scoped(book, 'debts').sort((a, b) => (b.apr || 0) - (a.apr || 0));
  return { rows: rows.map((d) => ({ ...d, months: d.min > 0 ? Math.ceil(n(d.balance) / d.min) : null })), total: rows.reduce((s, d) => s + n(d.balance), 0), count: rows.length };
}
export function debtsDueSoon(book, within, today) {
  return scoped(book, 'debts').filter((d) => d.dueDay && (() => { const x = nextDueDay(d.dueDay, today).in; return x >= 0 && x <= within; })());
}
// NEW: a real payoff plan. strategy 'avalanche' (highest APR first), 'snowball' (smallest balance first) or 'none'; extra = money on top of the minimums each month.
// Interest is balance × APR ÷ 12 each month. Returns {months, interest, date, order, paid}; months = null if it never ends within 600 months.
export function payoffPlan(debts, { strategy = 'avalanche', extra = 0, today } = {}) {
  let ds = debts.map((d) => ({ id: d.id, name: d.name, bal: n(d.balance), apr: n(d.apr), min: n(d.min) })).filter((d) => d.bal > 0);
  const pick = strategy === 'snowball' ? (a, b) => a.bal - b.bal : strategy === 'avalanche' ? (a, b) => b.apr - a.apr : (a, b) => 0;
  const order = [], series = [round2(ds.reduce((s, d) => s + d.bal, 0))]; let months = 0, interest = 0;
  while (ds.length && months < 600) {
    months++;
    ds.forEach((d) => { const i = round2(d.bal * d.apr / 100 / 12); d.bal = round2(d.bal + i); interest += i; });
    let pool = extra + ds.reduce((s, d) => s + d.min, 0);
    ds.sort(pick);
    for (const d of ds) { const p = Math.min(d.bal, d.min, pool); d.bal = round2(d.bal - p); pool -= p; }
    for (const d of ds) { if (pool <= 0) break; if (strategy === 'none') break; const p = Math.min(d.bal, pool); d.bal = round2(d.bal - p); pool -= p; }
    ds.filter((d) => d.bal <= 0.004).forEach((d) => order.push({ id: d.id, name: d.name, month: months }));
    ds = ds.filter((d) => d.bal > 0.004); series.push(round2(ds.reduce((s, d) => s + d.bal, 0)));
  }
  if (ds.length) return { months: null, interest: round2(interest), date: null, order, paid: false, series };
  let date = null; if (today) { const y = +today.slice(0, 4), m = +today.slice(5, 7) - 1 + months; date = `${y + Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}`; }
  return { months, interest: round2(interest), date, order, paid: true, series };
}
// ---- accounts ----
export const futureValue = (p, apy, comp, termMonths) => { const r = n(apy), t = n(termMonths) / 12, c = parseInt(comp, 10) || 1; return r > 0 && t > 0 ? p * Math.pow(1 + (r / 100) / c, c * t) : p; };
export function interestPreview(f) { const p = parseFloat(f.balance) || 0, fv = futureValue(p, parseFloat(f.apy) || 0, f.compound, parseInt(f.term, 10) || 0); return { fv, interest: fv - p, has: (parseFloat(f.apy) || 0) > 0 && (parseInt(f.term, 10) || 0) > 0 }; }
export function accountStats(book) {
  const all = scoped(book, 'accounts'), total = all.reduce((s, a) => s + n(a.balance), 0);
  const liquid = all.filter((a) => a.type !== 'CD').reduce((s, a) => s + n(a.balance), 0);
  const interest = all.reduce((s, a) => { const r = n(a.apy), c = n(a.compound) || 1, t = n(a.term) / 12, p = n(a.balance); if (!r || !t) return s; return s + (p * Math.pow(1 + (r / 100) / c, c * t) - p); }, 0);
  const debtTotal = scoped(book, 'debts').reduce((s, d) => s + n(d.balance), 0), investTotal = scoped(book, 'investments').reduce((s, i) => s + n(i.value), 0);
  return { total, liquid, interest, netWorth: total + investTotal - debtTotal, debtTotal, investTotal };
}
export function accountsMaturingSoon(book, within, today) {
  const cutoff = addDays(today, within);
  return scoped(book, 'accounts').filter((a) => a.maturity && /^\d{4}-\d{2}-\d{2}$/.test(a.maturity) && a.maturity >= today && a.maturity <= cutoff);
}
// ---- investments ----
export function investmentStats(book) {
  const rows = scoped(book, 'investments'), basis = rows.reduce((s, h) => s + n(h.basis), 0), value = rows.reduce((s, h) => s + n(h.value), 0), ret = value - basis;
  return { rows: rows.map((h) => { const r = n(h.value) - n(h.basis); return { ...h, ret: r, pct: h.basis > 0 ? r / h.basis * 100 : 0 }; }), basis, value, ret, pct: basis > 0 ? ret / basis * 100 : 0 };
}
