// Net-worth history (budget-ten #17): one snapshot a month, kept inside the Budget settings record (settings.netWorth = {'2026-11': {...}}).
// The latest snapshot of a month is overwritten as the month goes, so the number you see for a month is its last known one.
import { accountStats } from './wealth.js';
import { monthKey, ymAdd, pad2 } from './dates.js';
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
export function snapshot(book, today) { const s = accountStats(book); return { date: today, accounts: r2(s.total), invest: r2(s.investTotal), debt: r2(s.debtTotal), net: r2(s.netWorth) }; }
// {key: snapshot} after taking today's; nothing is taken for an empty book (no accounts, investments or debts)
export function record(history = {}, book, today) { const s = snapshot(book, today); if (!s.accounts && !s.invest && !s.debt) return history; return { ...history, [monthKey(today)]: s }; }
// the line: last `months` months ending this month; a month with no snapshot is null (a gap, never a guess)
export function series(history = {}, today, months = 12) {
  const y = +today.slice(0, 4), m0 = +today.slice(5, 7) - 1, out = [];
  for (let i = months - 1; i >= 0; i--) { const [ty, tm] = ymAdd(y, m0, -i), key = ty + '-' + pad2(tm + 1), s = history[key]; out.push({ key, net: s ? s.net : null, accounts: s ? s.accounts : null, invest: s ? s.invest : null, debt: s ? s.debt : null }); }
  return out;
}
// the change since the first and the previous snapshot in the line, or null when there is only one point
export function change(points) {
  const have = points.filter((p) => p.net != null); if (have.length < 2) return null;
  const first = have[0], prev = have[have.length - 2], last = have[have.length - 1];
  return { since: r2(last.net - first.net), sinceKey: first.key, month: r2(last.net - prev.net), prevKey: prev.key, last: last.net };
}
// a table for the same numbers (U-10, accessible): newest first
export const table = (points) => points.filter((p) => p.net != null).slice().reverse().map((p, i, a) => ({ key: p.key, net: p.net, accounts: p.accounts, invest: p.invest, debt: p.debt, diff: i < a.length - 1 ? r2(p.net - a[i + 1].net) : null }));
