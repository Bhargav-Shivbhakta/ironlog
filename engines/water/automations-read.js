// automations.js: the part that first-paint code needs, kept in its own file so a first paint does not carry the rest of the module (the original re-exports it).
import { RULES } from './config.js';
import { fmt } from './units.js';
import { total, goalFor } from './totals.js';
import { pace } from './pace.js';
import { planList, status } from './plan-read.js';
import { autoPlan } from './plan-auto.js';
export const AUTOMATIONS = { follow: { id: 'AUT-041', mode: 'do' }, replan: { id: 'AUT-042a', mode: 'do' }, goal: { id: 'AUT-042b', mode: 'ask' } };
export const MODES = ['do', 'ask', 'off'];
export const modeOf = (w, rule) => (MODES.includes(w.auto && w.auto[rule]) ? w.auto[rule] : AUTOMATIONS[rule].mode);

export function replanProposal(w, ctx) {
  const d = ctx.today, p = pace(w, { total: total(w, d), goal: goalFor(w, d, d), now: ctx.now, isToday: true, paceOn: true });
  if (p.kind !== 'behind' || p.ml < RULES.behindMinMl) return null;
  if (!planList(w, d, ctx).some((x) => status(w, x, d, ctx).s === 'missed')) return null;
  const copy = JSON.parse(JSON.stringify(w)), r = autoPlan(copy, ctx); if (!r) return null;
  // rating gap 4: plain words, what is left first ("1,250 ml left: one drink of 1,250 ml")
  return { count: r.count, each: r.each, text: `${fmt(w, r.left)} left: ${r.count === 1 ? 'one drink' : r.count + ' drinks'} of ${fmt(w, r.each)}` };
}
export function eveningNudge(w, ctx) {
  if (ctx.now < RULES.nudgeFrom) return null;
  const n = planList(w, ctx.today, ctx).filter((p) => status(w, p, ctx.today, ctx).s === 'missed').length; if (!n) return null;
  return { count: n, text: n + ' planned drink' + (n === 1 ? '' : 's') + ' missed' };
}

