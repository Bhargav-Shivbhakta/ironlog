// Envelope budgets (budget-ten Should 13): a category with `rollover` carries what is left over (or over-spent) into the next month,
// from the month it was switched on (`rolloverFrom`, 'YYYY-MM'). Nothing before that month is touched. Pure; the caller says what was spent in a month.
import { ymAdd, pad2 } from './dates.js';

const MAX_MONTHS = 36;
const key = (y, m0) => `${y}-${pad2(m0 + 1)}`;
export const prevMonth = (k) => { const [y, m0] = ymAdd(+k.slice(0, 4), +k.slice(5, 7) - 1, -1); return key(y, m0); };
// the amount carried INTO month `k`: for each month from rolloverFrom up to the one before k, (budget + what came in) − spent
export function carryIn(cat, k, spentIn) {
  const from = cat && cat.rollover ? String(cat.rolloverFrom || '') : ''; if (!/^\d{4}-\d{2}$/.test(from) || from >= k) return 0;
  let m = from, bal = 0; for (let g = 0; g < MAX_MONTHS && m < k; g++) { bal = (Number(cat.budget) || 0) + bal - (Number(spentIn(m)) || 0); const [y, m0] = ymAdd(+m.slice(0, 4), +m.slice(5, 7) - 1, 1); m = key(y, m0); }
  return Math.round(bal * 100) / 100;
}
// zero-based plan: what the budgets use of the monthly income, and what is left to give a job (negative: the budgets are more than the income)
const PER_MONTH = { monthly: 1, biweekly: 26 / 12, weekly: 52 / 12 };
export const monthlyIncome = (sources) => Math.round((sources || []).reduce((s, i) => s + (Number(i.amount) || 0) * (PER_MONTH[String(i.frequency || 'monthly').toLowerCase()] || 0), 0) * 100) / 100;
export function plan(categories, sources) {
  const budgeted = Math.round((categories || []).filter((c) => c.kind !== 'income').reduce((s, c) => s + (Number(c.budget) || 0), 0) * 100) / 100, income = monthlyIncome(sources);
  return { budgeted, income, left: Math.round((income - budgeted) * 100) / 100 };
}
