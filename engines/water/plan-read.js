// plan.js: the part that first-paint code needs, kept in its own file so a first paint does not carry the rest of the module (the original re-exports it).
import { RULES } from './config.js';
import { sipsOf } from './totals.js';
export function planOf(w, d, ctx) {
  if (Array.isArray(w.plans[d])) return w.plans[d];
  if (d === ctx.today && w.repeat && w.template.length) return (w.plans[d] = w.template.map((t, i) => ({ id: 't' + d + '-' + i, time: t.time, ml: t.ml, remind: t.remind !== false })));
  return null;
}
export const planList = (w, d, ctx) => planOf(w, d, ctx) || [];
export const fill = (w, p, d) => sipsOf(w, d).filter((s) => s.plan === p.id).reduce((a, s) => a + s.ml, 0);
export function status(w, p, d, ctx) {
  const f = fill(w, p, d);
  if (f >= p.ml - 1) { const l = sipsOf(w, d).filter((s) => s.plan === p.id); return { s: 'done', at: l.length ? l[l.length - 1].at : null, fill: f }; }
  if (p.skipped) return { s: 'skipped', fill: f };
  const n = d === ctx.today ? ctx.now : 1440;
  if (n < p.time) return { s: 'up', fill: f };
  if (n < p.time + RULES.dueWindowMin) return { s: 'due', fill: f };
  return { s: 'missed', fill: f };
}
export function next(w, d, ctx) { return planList(w, d, ctx).slice().sort((a, b) => a.time - b.time).find((p) => status(w, p, d, ctx).s !== 'done' && !p.skipped) || null; }
