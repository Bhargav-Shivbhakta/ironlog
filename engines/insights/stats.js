// Small statistics for insights: median, a two-group comparison against normal ups and downs. No fitted model.
import { T_CRIT, RULES } from './config.js';

export const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
export function median(a) {
  const s = a.slice().sort((x, y) => x - y), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
const variance = (a) => { const m = mean(a); return a.reduce((s, x) => s + (x - m) * (x - m), 0) / (a.length - 1); };
export const range = (a) => Math.max(...a) - Math.min(...a);
export const roundTo = (x, step) => Math.round(x / step + 1e-9) * step;
export const round1 = (x) => Math.round(x * 10 + 1e-9) / 10;
export const critical = (df) => { let c = df < 1 ? Infinity : 2.326; for (const [d, v] of T_CRIT) if (d <= df) c = v; return df > 120 ? 2.326 : c; };

// pairs: [{a, b}]. Split on `a` at `cut` (a >= cut is "high"; null cut = the person's own median, values on the median are left out).
// Returns the two groups' averages of b, the gap, and whether the gap clears the normal ups and downs of b.
export function splitCompare(pairs, cut = null) {
  const med = cut == null ? median(pairs.map((p) => p.a)) : cut;
  const hi = pairs.filter((p) => (cut == null ? p.a > med : p.a >= med)).map((p) => p.b);
  const lo = pairs.filter((p) => p.a < med).map((p) => p.b);
  const out = { cut: med, nHigh: hi.length, nLow: lo.length };
  if (hi.length < 2 || lo.length < 2) return Object.assign(out, { ok: false, clear: false });
  const mh = mean(hi), ml = mean(lo), df = hi.length + lo.length - 2;
  const sp = (((hi.length - 1) * variance(hi)) + ((lo.length - 1) * variance(lo))) / df;
  const se = Math.sqrt(sp * (1 / hi.length + 1 / lo.length));
  const gap = mh - ml, t = se === 0 ? (gap === 0 ? 0 : Infinity) : gap / se, all = hi.concat(lo), rng = range(all);
  const share = rng === 0 ? 0 : Math.abs(gap) / rng;
  const sig = Math.abs(t) >= critical(df), clear = sig && share >= RULES.custom.minRangeShare;
  return Object.assign(out, { ok: true, meanHigh: mh, meanLow: ml, gap, t, share, sig, pct: ml === 0 ? Infinity : Math.abs(gap) / Math.abs(ml) * 100, clear, direction: gap > 0 ? 'higher' : gap < 0 ? 'lower' : 'same' });
}
