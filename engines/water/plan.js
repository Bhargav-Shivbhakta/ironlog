// The day's plan of drinks. Ported from assets/app.js (waterPlan, wFill, wStatus, waterNearest, waterPlanChanged, the Auto-plan handler).
// A planned drink is {id, time (minutes), ml, remind, skipped}; a drink counts for it through sip.plan. In place on `w`; ctx = {today, now, id}.
import { RULES } from './config.js';
import { minutes } from './units.js';
import { sipsOf, total, goalFor } from './totals.js';
import { planOf, planList, fill, status, next } from './plan-read.js';
import { remember, autoPlan } from './plan-auto.js';
export { remember, autoPlan } from './plan-auto.js';
export { planOf, planList, fill, status, next } from './plan-read.js';

// today's plan; with "repeat the plan every day" the saved template fills an empty today
export function nearest(w, d, at, ctx) {
  return planList(w, d, ctx).filter((p) => !p.skipped && fill(w, p, d) < p.ml - 1)
    .sort((a, b) => (at == null ? a.time - b.time : Math.abs(a.time - at) - Math.abs(b.time - at) || a.time - b.time))[0];
}
// the drink the widget calls "next": the first one, by time, that is neither drunk nor skipped (design/widgets/water.html nextP)
// today's plan was edited: remember it as the daily plan when it repeats
export function addPlanned(w, time, ml, ctx) {
  if (!planOf(w, ctx.today, ctx)) w.plans[ctx.today] = [];
  const p = { id: 'p' + ctx.id(), time, ml, remind: true }; planOf(w, ctx.today, ctx).push(p); remember(w, ctx); return p;
}
export function removePlanned(w, id, ctx) {
  const pl = planOf(w, ctx.today, ctx), i = pl ? pl.findIndex((z) => z.id === id) : -1; if (i < 0) return null;
  const p = pl.splice(i, 1)[0]; remember(w, ctx); return { p, i };
}
// the rest of the day: every `w.every` hours from now to the end of the day, the water still to drink split evenly (live Auto-plan)