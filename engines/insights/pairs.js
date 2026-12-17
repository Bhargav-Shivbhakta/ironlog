// Put two tracked series on the same weeks and pair them (analytics-ten.md §9 "How it is worked out").
import { weekStartOf, addDays } from '../time/civil.js';
import { mean } from './stats.js';

// series: [{key, value}] (daily or weekly), returns a Map weekStart -> value, for complete weeks inside [today - weeks*7, today]
export function toWeeks(series, entry, today, weeks) {
  const from = addDays(weekStartOf(today, 'mon'), -weeks * 7), thisWeek = weekStartOf(today, 'mon'), groups = new Map();
  for (const p of series || []) {
    if (p.value == null) continue;
    const wk = weekStartOf(p.key, 'mon');
    if (wk < from || wk >= thisWeek) continue;                       // this week is not finished: left out
    (groups.get(wk) || groups.set(wk, []).get(wk)).push(p.value);
  }
  const out = new Map();
  for (const [k, v] of groups) out.set(k, entry.agg === 'sum' ? v.reduce((s, x) => s + x, 0) : mean(v));
  if (entry.derive === 'change') {                                   // level -> gain over the previous week (only when that week is there)
    const lvl = new Map(out); out.clear();
    for (const [k, v] of lvl) { const prev = lvl.get(addDays(k, -7)); if (prev != null) out.set(k, v - prev); }
  }
  return out;
}
// lag 'same': the second thing in the same week; 'next': in the week after the first
export function pairWeeks(a, b, lag = 'same') {
  const pairs = [];
  for (const [k, va] of a) { const kb = lag === 'next' ? addDays(k, 7) : k, vb = b.get(kb); if (vb != null) pairs.push({ key: k, a: va, b: vb }); }
  return pairs.sort((x, y) => (x.key < y.key ? -1 : 1));
}
