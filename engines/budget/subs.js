// Find repeats in what was spent (budget-ten #12): "Netflix looks monthly. Make it recurring?" Uses only your own transactions.
import { merchantOf } from './rules.js';
import { daysBetween, addDays } from './dates.js';
const SPANS = [['weekly', 7, 1], ['biweekly', 14, 2], ['monthly', 30.4, 3], ['yearly', 365, 6]];
// txns: expenses with date, amount, note; known: existing repeats [{note, amount}] to leave out. Needs 3 in a row (2 for a yearly one).
export function findRepeats(txns, { known = [], today } = {}) {
  const by = {};
  txns.filter((t) => t.type === 'expense' && t.note && !t.recurId && !t.billId).forEach((t) => { const m = merchantOf(t.note); if (m) (by[m] = by[m] || []).push(t); });
  const out = [], skip = new Set(known.map((k) => merchantOf(k.note)));
  for (const [m, list] of Object.entries(by)) {
    if (skip.has(m) || list.length < 2) continue;
    list.sort((a, b) => (a.date < b.date ? -1 : 1));
    const gaps = list.slice(1).map((t, i) => daysBetween(list[i].date, t.date)), amts = list.map((t) => Number(t.amount)), avg = amts.reduce((s, x) => s + x, 0) / amts.length;
    if (amts.some((a) => Math.abs(a - avg) > Math.max(1, avg * 0.1))) continue;
    for (const [freq, days] of SPANS) {
      const tol = freq === 'weekly' ? 1 : freq === 'biweekly' ? 2 : freq === 'monthly' ? 3 : 7;
      if (gaps.every((g) => Math.abs(g - days) <= tol) && (list.length >= 3 || freq === 'yearly')) {
        const last = list[list.length - 1], next = addDays(last.date, Math.round(days));
        out.push({ merchant: m, note: last.note, freq, amount: Math.round(avg * 100) / 100, count: list.length, lastDate: last.date, nextDate: next, cancelReminder: addDays(next, -3), confidence: Math.min(0.95, 0.5 + 0.15 * list.length), active: !today || daysBetween(last.date, today) <= days * 2 });
        break;
      }
    }
  }
  return out.filter((r) => r.active).sort((a, b) => b.amount - a.amount);
}
