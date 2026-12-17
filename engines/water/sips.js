// Drinks of a day: add, remove, restore, set the total. Ported from assets/app.js (waterAddSip, waterRemoveSips, waterRestoreSips, waterSetTotal).
// These change `w` in place (the engine hands them a copy). ctx = {today, now (minutes), id: () => string}
import { RULES } from './config.js';
import { sipsOf, total, goalFor } from './totals.js';
import { nearest } from './plan.js';

const list = (w, d) => (w.sips[d] = Array.isArray(w.sips[d]) ? w.sips[d] : []);
function commit(w, d, ctx) { w.goals[ctx.today] = goalFor(w, ctx.today, ctx.today); w.log[d] = sipsOf(w, d).map((s) => s.ml); w.sync = w.sync || {}; w.sync[d] = total(w, d); }

// planId undefined = match the nearest open planned drink when w.match is on; null = never match
export function addSip(w, d, ml, at, planId, src, ctx) {
  let matched = null;
  if (planId === undefined && w.match) { const o = nearest(w, d, at, ctx); if (o) { planId = o.id; matched = o; } }
  if (at == null) at = matched ? matched.time : RULES.noTimeAt;
  const s = { id: ctx.id(), ml: Math.round(ml), at, src: src || 'btn' };
  if (planId) s.plan = planId;
  list(w, d).push(s); commit(w, d, ctx);
  return { s, matched };
}
export function removeSips(w, d, ids, ctx) {
  const set = new Set(ids), gone = sipsOf(w, d).filter((s) => set.has(s.id));
  w.sips[d] = sipsOf(w, d).filter((s) => !set.has(s.id)); commit(w, d, ctx); return gone;
}
export function restoreSips(w, d, gone, ctx) { list(w, d).push(...gone); commit(w, d, ctx); }
// another place (Training check-in, a health app) changed the day's total: keep the timed drinks, add or trim the difference
export function setTotal(w, d, target, ctx) {
  const arr = list(w, d); let t = total(w, d);
  if (target > t) arr.push({ id: ctx.id(), ml: target - t, at: null, src: 'import' });
  else while (t > target && arr.length) { const last = arr[arr.length - 1], ex = t - target; if (last.ml <= ex) { arr.pop(); t -= last.ml; } else { last.ml -= ex; t = target; } }
  w.log[d] = arr.map((s) => s.ml);
}
export const reached = (w, d, ctx, before) => before < goalFor(w, d, ctx.today) && total(w, d) >= goalFor(w, d, ctx.today);
