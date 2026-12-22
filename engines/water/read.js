// The read side of Water: the state the engine and the Today peek both build from the stored records, and the one plain object the views draw.
// Pure and small (no engine, no sheets, no services), so the widget's first paint can load it alone (features/water/peek.js).
import { DEFAULTS, NEUTRAL_GOAL, RULES } from './config.js';
import { addDays } from '../time/civil.js';
import { total, goalFor, streak, series, sipsOf } from './totals.js';
import { minutes } from './units.js';
import { pace } from './pace.js';
import * as P from './plan-read.js';
import { eveningNudge } from './automations-read.js';

export const SETTING_KEYS = ['goal', 'unit', 'ncup', 'cup', 'nbottle', 'bottle', 'nthird', 'third', 'start', 'end', 'rem', 'match', 'notif', 'snooze', 'every', 'repeat', 'pace', 'showPlan', 'showChart', 'showPattern', 'showStreak', 'anim', 'weatherGoal', 'healthImport', 'auto', 'pantryProduct', 'drinks', 'cafLimit', 'challengeDays'];
// the first day one query reads (the engine and the peek read the same window)
export const windowFrom = (today) => addDays(today, -RULES.windowDays);
// day records -> the state's maps
export function addRecords(next, days, t) {
  for (const r of days) { next.sips[r.date] = Array.isArray(r.sips) ? r.sips : []; next.log[r.date] = next.sips[r.date].map((x) => x.ml); if (Array.isArray(r.plan)) next.plans[r.date] = r.plan; if (r.goalMl > 0) next.goals[r.date] = r.goalMl; if (r.date === t && r.bonusMl > 0) { next.bonus = r.bonusMl; next.bonusDate = t; } }
}
// the stored records -> the state (moved out of engine.load unchanged)
export function stateFrom({ set, tpl, days, today: t, personalGoal = () => null }) {
    const s = set || {}, next = { ...DEFAULTS };
    for (const k of SETTING_KEYS) if (s[k] !== undefined && s[k] !== null) next[k] = s[k];
    const pg = personalGoal(); next.goal = Number(s.goal) > 0 ? Number(s.goal) : (Number(pg) > 0 ? Number(pg) : NEUTRAL_GOAL);
    next.unit = next.unit === 'oz' ? 'oz' : 'ml'; next.drinks = Array.isArray(next.drinks) ? next.drinks : []; next.bonus = 0; next.bonusDate = null; next.sips = {}; next.log = {}; next.plans = {}; next.goals = {}; next.sync = {};
    next.template = tpl && Array.isArray(tpl.items) ? tpl.items : [];
    next.from = windowFrom(t); addRecords(next, days, t);
  return next;
}
// the object the views draw, from the state alone (what viewOf in features/water/model.js reads from the engine, for the first screen).
// What loads later (the partner's day, the weather note, an Ask-mode proposal) is left empty; the full widget fills it in once the engine is in.
export function readView(w, c, ui = { off: 0, sel: -1 }) {
  const plan = P.planList(w, c.today, c).slice().sort((a, b) => a.time - b.time).map((p) => ({ ...p, ...P.status(w, p, c.today, c) })), n = P.next(w, c.today, c);
  const all = series(w, c.today, RULES.windowDays), t = total(w, c.today), g = goalFor(w, c.today, c.today);
  return { w, total: t, goal: g, pace: pace(w, { total: t, goal: g, now: c.now, isToday: true, paceOn: w.pace !== false }), streak: streak(w, c.today), plan, next: n ? plan.find((p) => p.id === n.id) || n : null,
    sips: sipsOf(w, c.today), days: all.slice(-30), all, off: ui.off, sel: ui.sel, startMin: minutes(w.start), notice: ui.notice || null,
    nudge: eveningNudge(w, c), household: { mine: { ml: t, goal: g }, others: [], together: t, count: 1 } };      // only what the widget bodies read; the sheets' extras (modes, products, status) come with the full engine
}
