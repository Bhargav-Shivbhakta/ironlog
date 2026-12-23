// Best time per kind, learned on the device from when the person actually acts. Simple and explainable:
// keep the last 30 minutes-of-day; group them in 30-minute buckets; the busiest bucket wins (the newest breaks a tie); the answer is the median of the times near it.
// Needs 4 samples. Until then: the default. `why` says it in words.
import { CFG, fromMin } from './config.js';

export const keyOf = (app, kind) => `${app}.${kind}`;
export const record = (model, key, minuteOfDay) => {
  const m = { ...(model || {}) }, list = [...(m[key] || []), Math.round(minuteOfDay) % 1440];
  m[key] = list.slice(-CFG.learn.keep); return m;
};
export const circ = (a, b) => { const d = Math.abs(a - b) % 1440; return Math.min(d, 1440 - d); };
export function best(model, key, fallback) {
  const L = CFG.learn, list = (model && model[key]) || [];
  if (list.length < L.minSamples) return { min: fallback, n: list.length, hits: 0, learned: false };
  const buckets = new Map();
  list.forEach((m, i) => { const b = Math.floor(m / L.bucketMin); const e = buckets.get(b) || { n: 0, last: -1 }; e.n++; e.last = i; buckets.set(b, e); });
  const top = [...buckets.entries()].sort((a, b) => b[1].n - a[1].n || b[1].last - a[1].last)[0][0];
  const centre = top * L.bucketMin + L.bucketMin / 2;
  const near = list.filter((m) => circ(m, centre) <= L.spreadMin).map((m) => { let d = m - centre; if (d > 720) d -= 1440; if (d < -720) d += 1440; return d; }).sort((a, b) => a - b);
  const med = near[Math.floor(near.length / 2)];
  return { min: (((Math.round(centre + med)) % 1440) + 1440) % 1440, n: list.length, hits: near.length, learned: true };
}
// one plain line for the "Why this time?" tap
export function why(model, key, fallback) {
  const b = best(model, key, fallback);
  return b.learned ? `You usually do this around ${fromMin(b.min)} (${b.hits} of your last ${b.n} times).` : `Not enough yet. Using ${fromMin(b.min)} until we learn your time.`;
}
