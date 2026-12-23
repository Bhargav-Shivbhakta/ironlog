// plan.js: the part that first-paint code needs, kept in its own file so a first paint does not carry the rest of the module (the original re-exports it).
import { RULES } from './config.js';
import { minutes } from './units.js';
import { total, goalFor } from './totals.js';
import { planOf, planList, fill } from './plan-read.js';
export function remember(w, ctx) { const p = planOf(w, ctx.today, ctx); if (w.repeat && p) w.template = p.map((x) => ({ time: x.time, ml: x.ml, remind: x.remind !== false })); }
export function autoPlan(w, ctx) {
  const d = ctx.today, pl = planList(w, d, ctx), s0 = minutes(w.start), e0 = minutes(w.end), step = w.every * 60, left = Math.max(0, goalFor(w, d, ctx.today) - total(w, d));
  const kept = pl.filter((p) => fill(w, p, d) > 0 || p.skipped), times = [];
  let tm = ctx.now < s0 ? s0 : Math.max(s0, Math.ceil((ctx.now + 1) / step) * step);
  for (; tm <= e0; tm += step) times.push(tm);
  if (!times.length) return null;
  const each = Math.max(RULES.minPlanMl, Math.round(left / times.length / RULES.planRoundMl) * RULES.planRoundMl);
  w.plans[d] = kept.concat(times.map((m) => ({ id: 'p' + ctx.id(), time: m, ml: each, remind: true })));
  remember(w, ctx);
  return { count: times.length, each, left, first: times[0] };
}

