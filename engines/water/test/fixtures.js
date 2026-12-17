// Made-up water data, from a seeded generator (no real person's numbers).
import { addDays } from '../../time/civil.js';
export const rng = (seed) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
export const TODAY = '2026-12-14';
export function randomState(r, today = TODAY) {
  const pick = (a) => a[Math.floor(r() * a.length)];
  const w = { goal: pick([1500, 2000, 2500, 3000, 3500]), unit: pick(['ml', 'oz']), start: pick(['06:00', '07:00', '08:30']), end: pick(['20:00', '21:00', '22:00']),
    match: r() < 0.7, repeat: r() < 0.7, rem: r() < 0.8, every: pick([1, 2, 3]), snooze: 15, notif: false, cup: 250, bottle: 500, third: 300,
    sips: {}, log: {}, plans: {}, goals: {}, sync: {}, template: [] };
  let n = 0;
  for (let i = 0; i < 12; i++) {
    const d = addDays(today, -i), c = Math.floor(r() * 7); w.sips[d] = [];
    for (let k = 0; k < c; k++) w.sips[d].push({ id: 'x' + n++, ml: pick([150, 200, 250, 300, 500, 750]), at: r() < 0.15 ? null : 420 + Math.floor(r() * 800), src: 'btn' });
    if (r() < 0.5) w.goals[d] = pick([1800, 2000, 2500]);
  }
  const items = Array.from({ length: Math.floor(r() * 6) }, (_, i) => ({ id: 'q' + n++, time: 480 + i * 120 + Math.floor(r() * 3) * 15, ml: pick([250, 300, 500]), remind: r() < 0.8, ...(r() < 0.15 ? { skipped: true } : {}) }));
  if (items.length) { w.plans[today] = items; for (const p of items) if (r() < 0.5) w.sips[today].push({ id: 'x' + n++, ml: p.ml, at: p.time, plan: p.id, src: 'plan' }); }
  if (r() < 0.5) w.template = items.slice(0, 3).map((p) => ({ time: p.time, ml: p.ml, remind: p.remind }));
  if (r() < 0.3) delete w.plans[today];
  return w;
}
export const clone = (x) => JSON.parse(JSON.stringify(x));
