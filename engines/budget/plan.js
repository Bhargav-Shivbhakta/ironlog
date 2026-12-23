// Planning the month (rating gap 3): a budget suggested from what you really spent, which categories are fixed and which are flexible,
// what is left of the flexible ones, and the money to set aside each month for bills that are not monthly (sinking funds). Pure; reads the book.
import { categorySpend, L } from './month.js';
import { spendKey, ymAdd, daysBetween } from './dates.js';
import { BILL_MONTHS, round2 } from './core.js';
import { isMonthly } from './bills.js';

const n = (v) => Number(v) || 0;
const keyBack = (key, k) => { const [y, m0] = ymAdd(+key.slice(0, 4), +key.slice(5, 7) - 1, -k); return y + '-' + String(m0 + 1).padStart(2, '0'); };
// a round number a little above the average: to 5 under 100, to 10 under 1,000, to 50 above
export const roundUp = (v) => { if (v <= 0) return 0; const s = v < 100 ? 5 : v < 1000 ? 10 : 50; return Math.ceil(v / s - 1e-9) * s; };

// -> [{scope, id, name, budget, months: [oldest..newest], avg, suggested, kind: 'fixed'|'flexible'|'new', change}]; the last `months` full budget months
export function suggestBudgets(book, today, { months = 3 } = {}) {
  const now = spendKey(today), keys = Array.from({ length: months }, (_, i) => keyBack(now, months - i)), out = [];
  for (const sc of ['personal', 'shared']) {
    const tx = L(book, sc, 'transactions').filter((t) => t.status !== 'review');
    for (const c of L(book, sc, 'categories')) {
      const m = keys.map((k) => round2(categorySpend(tx, c.id, k))), used = m.filter((x) => x > 0);
      if (!used.length && !(n(c.budget) > 0)) continue;
      const avg = round2(m.reduce((s, x) => s + x, 0) / months), lo = Math.min(...m), hi = Math.max(...m);
      // fixed: every month has spending and the months stay within 10% of the average (rent, insurance); too little history is "new"
      const kind = used.length < 2 ? 'new' : used.length === months && avg > 0 && (hi - lo) / avg <= 0.1 ? 'fixed' : 'flexible';
      const suggested = roundUp(kind === 'fixed' ? hi : avg);
      out.push({ scope: sc, id: c.id, name: c.name, budget: n(c.budget), months: m, avg, suggested, kind, change: round2(suggested - n(c.budget)) });
    }
  }
  return out.sort((a, b) => b.avg - a.avg);
}
// flexible categories this month: their budgets, what is spent, what is left (fixed and non-monthly needs are already spoken for)
export function flexLeft(book, today, suggestions = suggestBudgets(book, today)) {
  const key = spendKey(today); let budget = 0, spent = 0;
  for (const s of suggestions) if (s.kind === 'flexible' && s.budget > 0) { budget += s.budget; spent += categorySpend(L(book, s.scope, 'transactions'), s.id, key); }
  return { budget: round2(budget), spent: round2(spent), left: round2(budget - spent) };
}
// bills that come every 3, 6 or 12 months -> what to set aside a month so each is covered when it is due
export function sinkingFunds(book, today) {
  const out = [];
  for (const sc of ['personal', 'shared']) for (const b of L(book, sc, 'bills')) {
    if (isMonthly(b) || !(n(b.amount) > 0)) continue; const cycle = BILL_MONTHS[b.freq] || 12;
    const daysTo = b.nextDue ? daysBetween(today, b.nextDue) : null, monthsTo = daysTo == null ? cycle : Math.max(1, Math.min(cycle, Math.ceil(daysTo / 30.44)));
    out.push({ scope: sc, id: b.id, name: b.name, amount: n(b.amount), freq: b.freq, cycle, perMonth: round2(n(b.amount) / cycle), nextDue: b.nextDue || null, monthsTo, catchUp: round2(n(b.amount) / monthsTo) });
  }
  return out.sort((a, b) => (a.nextDue || '9') < (b.nextDue || '9') ? -1 : 1);
}
export const sinkingTotal = (funds) => round2(funds.reduce((s, f) => s + f.perMonth, 0));
