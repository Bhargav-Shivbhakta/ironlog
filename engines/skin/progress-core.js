// progress.js: the part that first-paint code needs, kept in its own file so a first paint does not carry the rest of the module (the original re-exports it).
import { addDays } from './civil.js';
export function completion(keysFor, date, log) {
  const keys = keysFor(date); if (!keys || !keys.length) return { done: 0, total: 0, pct: 0 };
  const done = keys.filter((k) => !!log[k]).length; return { done, total: keys.length, pct: Math.round(done / keys.length * 100) };
}
export const full = (c) => c.total > 0 && c.pct === 100;
export function streak(keysFor, log, today, cap = 365) {
  let n = 0, d = today;
  for (let i = 0; i < cap; i++) { if (full(completion(keysFor, d, log))) { n++; d = addDays(d, -1); } else break; }
  return n;
}
export function heat(keysFor, log, today, n) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = addDays(today, -i), c = completion(keysFor, d, log); let lv = 0;
    if (c.total > 0) lv = c.pct >= 100 ? 4 : c.pct >= 67 ? 3 : c.pct >= 34 ? 2 : c.pct > 0 ? 1 : 0;
    out.push({ date: d, pct: c.pct, total: c.total, lv, future: d > today });
  }
  return out;
}
