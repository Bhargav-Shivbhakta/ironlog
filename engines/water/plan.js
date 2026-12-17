// The day's plan of drinks. Ported from assets/app.js (waterPlan, wFill, wStatus, waterNearest, waterPlanChanged, the Auto-plan handler).
// A planned drink is {id, time (minutes), ml, remind, skipped}; a drink counts for it through sip.plan. In place on `w`; ctx = {today, now, id}.
import { RULES } from './config.js';
import { minutes } from './units.js';
import { sipsOf, total, goalFor } from './totals.js';

// today's plan; with "repeat the plan every day" the saved template fills an empty today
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
export function nearest(w, d, at, ctx) {
  return planList(w, d, ctx).filter((p) => !p.skipped && fill(w, p, d) < p.ml - 1)
    .sort((a, b) => (at == null ? a.time - b.time : Math.abs(a.time - at) - Math.abs(b.time - at) || a.time - b.time))[0];
}
// the drink the widget calls "next": the first one, by time, that is neither drunk nor skipped (design/widgets/water.html nextP)
export function next(w, d, ctx) { return planList(w, d, ctx).slice().sort((a, b) => a.time - b.time).find((p) => status(w, p, d, ctx).s !== 'done' && !p.skipped) || null; }
// today's plan was edited: remember it as the daily plan when it repeats
export function remember(w, ctx) { const p = planOf(w, ctx.today, ctx); if (w.repeat && p) w.template = p.map((x) => ({ time: x.time, ml: x.ml, remind: x.remind !== false })); }
export function addPlanned(w, time, ml, ctx) {
  if (!planOf(w, ctx.today, ctx)) w.plans[ctx.today] = [];
  const p = { id: 'p' + ctx.id(), time, ml, remind: true }; planOf(w, ctx.today, ctx).push(p); remember(w, ctx); return p;
}
export function removePlanned(w, id, ctx) {
  const pl = planOf(w, ctx.today, ctx), i = pl ? pl.findIndex((z) => z.id === id) : -1; if (i < 0) return null;
  const p = pl.splice(i, 1)[0]; remember(w, ctx); return { p, i };
}
// the rest of the day: every `w.every` hours from now to the end of the day, the water still to drink split evenly (live Auto-plan)
export function autoPlan(w, ctx) {
  const d = ctx.today, pl = planList(w, d, ctx), s0 = minutes(w.start), e0 = minutes(w.end), step = w.every * 60, left = Math.max(0, goalFor(w, d, ctx.today) - total(w, d));
  const kept = pl.filter((p) => fill(w, p, d) > 0 || p.skipped), times = [];
  let tm = ctx.now < s0 ? s0 : Math.max(s0, Math.ceil((ctx.now + 1) / step) * step);
  for (; tm <= e0; tm += step) times.push(tm);
  if (!times.length) return null;
  const each = Math.max(RULES.minPlanMl, Math.round(left / times.length / RULES.planRoundMl) * RULES.planRoundMl);
  w.plans[d] = kept.concat(times.map((m) => ({ id: 'p' + ctx.id(), time: m, ml: each, remind: true })));
  remember(w, ctx);
  return { count: times.length, each };
}
