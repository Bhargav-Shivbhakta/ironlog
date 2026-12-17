// Shared helpers for the adapters: plain records in (as the store returns them), plain series out. Pure.
import { addDays, weekStartOf, daysBetween } from '../../time/civil.js';

export const by = (rows, key = 'date') => (rows || []).filter((r) => r && !r.deleted && r[key]).slice().sort((a, b) => (a[key] < b[key] ? -1 : 1));
export const within = (rows, from, to, key = 'date') => (rows || []).filter((r) => r[key] >= from && r[key] <= to);
export const sum = (a) => a.reduce((s, x) => s + (+x || 0), 0);
export const dayOf = (r) => r.date || r.id;
export const num = (v) => (v == null || v === '' || isNaN(+v) ? null : +v);
export const weekKeys = (today, n) => Array.from({ length: n }, (_, i) => addDays(weekStartOf(today, 'mon'), -7 * (n - 1 - i)));
export { addDays, weekStartOf, daysBetween };

// a daily series where a missing day means zero (days between the first record and today), so "no snacks / no leg day" is a real value
export function zeroFill(series, today) {
  if (!series.length) return [];
  const m = new Map(); for (const p of series) m.set(p.key, (m.get(p.key) || 0) + p.value);
  const first = [...m.keys()].sort()[0], out = [];
  for (let d = first; d < today; d = addDays(d, 1)) out.push({ key: d, value: m.get(d) || 0 });
  return out;
}
