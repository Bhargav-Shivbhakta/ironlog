// Put two tracked series on the same periods (weeks or days) and pair them (analytics-ten.md §9 "How it is worked out").
import { weekStartOf, addDays } from '../time/civil.js';
import { mean } from './stats.js';

// series: [{key, value}] -> Map period -> value, for finished periods inside the last `count` periods before today.
// grain 'week' (Monday weeks, this week left out) or 'day' (today left out). entry.agg: 'mean' | 'sum'; entry.derive 'change': gain over the previous period.
export function toPeriods(series, entry, today, count, grain = 'week') {
  const step = grain === 'week' ? 7 : 1, startOf = (k) => (grain === 'week' ? weekStartOf(k, 'mon') : k);
  const cur = startOf(today), from = addDays(cur, -count * step), groups = new Map();
  for (const p of series || []) {
    if (p.value == null) continue;
    const pk = startOf(p.key);
    if (pk < from || pk >= cur) continue;                              // the running period is not finished: left out
    (groups.get(pk) || groups.set(pk, []).get(pk)).push(p.value);
  }
  const out = new Map();
  for (const [k, v] of groups) out.set(k, entry.agg === 'sum' ? v.reduce((s, x) => s + x, 0) : mean(v));
  if (entry.derive === 'change') {
    const lvl = new Map(out); out.clear();
    for (const [k, v] of lvl) { const prev = lvl.get(addDays(k, -step)); if (prev != null) out.set(k, v - prev); }
  }
  return out;
}
export const toWeeks = (series, entry, today, weeks) => toPeriods(series, entry, today, weeks, 'week');
// lag 'same': the second thing in the same period; 'next': in the period after the first
export function pairWeeks(a, b, lag = 'same', step = 7) {
  const pairs = [];
  for (const [k, va] of a) { const kb = lag === 'next' ? addDays(k, step) : k, vb = b.get(kb); if (vb != null) pairs.push({ key: k, a: va, b: vb }); }
  return pairs.sort((x, y) => (x.key < y.key ? -1 : 1));
}
