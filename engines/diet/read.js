// The read side of Diet: what the Today widget's first screen shows, from the stored records and nothing else. Pure and small (no engine, no sheets,
// no automations, no Grocery, no writes), so the widget's first paint can load it alone (features/diet/peek.js) and the full model (features/diet/model.js)
// builds the same day from the same function. The plan of a day is written by the engine (diary.seedPlan), never here: a day that is not seeded yet reads as
// the rows seedPlan would write (seeded below on a copy, with fixed ids that are never stored).
import { dayRows, totals, goals as goalsOf } from './diary-day.js';
import { choices } from './recipes-core.js';
import { planRows } from './plan-rows.js';
import { GOALS_IDS } from './keys.js';
import { addDays, weekday } from '../time/civil.js';

export const WINDOW_DAYS = 14;                            // the diary window one load reads (the engine and the peek read the same)
export const goalsFromTargets = (t) => (t ? { calories: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat } : { calories: 2000, protein: 120, carbs: 220, fat: 65 });
const fmtKcal = (n) => Math.round((n && n.calories) || 0);

// The Diet ring divided by meal (here, not in its own file, so the first paint loads one chunk less): one segment a meal, sized by its calories, in day order, then what
// was added. The maths is the original Hub widget's (assets/app.js dietPaint "ring"; test/ring.test.js runs that code beside this): the whole circle is the larger of the goal
// and everything on the day, each segment gives up `gap` of its length so neighbours do not touch, and a meal with no calories draws nothing.
export const RING_R = 60, RING_GAP = 3;
export function ringSegments({ rows = [], extras = [], goal = 0, nextId = null }) {
  const circle = 2 * Math.PI * RING_R, kcal = (r) => (r.n && r.n.calories) || 0;
  const day = rows.map((r, i) => ({ r, at: r.t == null ? 9999 + i : r.t })).sort((a, b) => a.at - b.at).map((x) => x.r);
  const total = Math.max(day.concat(extras).reduce((s, r) => s + kcal(r), 0), goal, 1);
  let used = 0;
  return day.map((r) => [r, r.status === 'eaten' ? 'eaten' : r.status === 'skipped' ? 'skip' : 'plan']).concat(extras.map((r) => [r, 'extra'])).map(([r, state]) => {
    const seg = { row: r, state, next: state === 'plan' && nextId != null && r.id === nextId, len: Math.max(0, (kcal(r) / total) * circle - RING_GAP), offset: -(used / total) * circle, circle };
    used += kcal(r); return seg;
  });
}
// the ring settings as stored (goals/prefs `ring`): by meal and "kcal left" unless the person chose otherwise
export const cleanRing = (x) => ({ mode: x && x.mode === 'single' ? 'single' : 'meal', centre: x && x.centre === 'eaten' ? 'eaten' : 'left' });

// foods, recipes, meals, the diary window and the targets record -> {me, S, targets}. `owner` reads the partner (server, cold cache; the store's permit decides).
export async function readBase(store, { owner = null, today, days = WINDOW_DAYS } = {}) {
  const me = owner || store.me(), o = owner ? { owner, source: 'server' } : {}, from = addDays(today, -days);
  const [foods, recipes, meals, diary, targets] = await Promise.all([
    store.query('foods'), store.query('recipes'), store.query('meals', [], o), store.query('diary', [['date', '>=', from]], o), store.get({ kind: 'goals', id: GOALS_IDS.targets, owner: owner || undefined }, o),
  ]);
  return { me, S: { foods, recipes, meals, diary, profiles: { [me]: { goals: goalsFromTargets(targets) } }, pantry: [] }, targets };
}
// the day as the engine's seedPlan will write it (the same rows, plan-rows.js), on a copy: nothing is stored. The ids are 'v:<meal id>', which no stored id looks like.
export function withPlan(S, me, date, today) {
  if (date < today || !S.meals || !S.diary) return S;
  return { ...S, diary: S.diary.concat(planRows(S, me, date).map((p) => ({ id: 'v:' + p.m.id, date, profileId: me, mealId: p.m.id, name: p.name, detail: p.detail, icon: p.icon, servings: 1, recipeServings: 1, nutrition: p.nutrition, status: 'planned', note: '' }))) };
}
// habits: the person's own list (record `habits`: {list, log}), ticks per day; the streak counts back from the viewed day
export function habitsOf(H, d) {
  const log = (H && H.log) || {}, out = [];
  for (const h of (H && H.list) || []) { const on = !!(log[d] || {})[h.id]; let streak = 0; for (let i = on ? 0 : 1; i < 90; i++) { if (!(log[addDays(d, -i)] || {})[h.id]) break; streak++; } out.push({ id: h.id, name: h.name, on, streak }); }
  return out;
}
// the one pinned food of Today's one-tap log: {hasWhey, pinName, wheyP}
export function pinView(S, foodId) {
  const w = foodId ? (S.foods || []).find((f) => f.id === foodId) || null : null;
  return { hasWhey: !!w, pinName: w ? w.name : '', wheyP: w ? Math.round(w.protein * (w.defaultQty || w.basis) / w.basis) : 0 };
}
// The records the first screen reads besides the base: habits, the pinned food, the open weekly proposal. One parallel read.
export async function readExtras(store) {
  const [H, pin, prop, prefs] = await Promise.all([store.get({ kind: 'goals', id: GOALS_IDS.habits }), store.get({ kind: 'goals', id: GOALS_IDS.pin }), store.get({ kind: 'goals', id: GOALS_IDS.proposal }), store.get({ kind: 'goals', id: GOALS_IDS.prefs })]);
  return { habits: H || { list: [], log: {} }, pinId: (pin && pin.foodId) || null, openProposal: prop && prop.state === 'open' ? prop : null, ring: prefs && prefs.ring };
}

// The object the widget views draw, for the day `off` days from today. `S` already holds the day's plan (the engine seeded it, or withPlan did).
// o: {today, off, targets (record or null), habits ({list, log}), trainday (today's training-day override from the device store, or null)}
export function dayView(S, me, { today, off = 0, targets = null, habits = { list: [], log: {} }, trainday = null, ring = null }) {
  const d = addDays(today, off), mondayOf = (x) => addDays(x, -((weekday(x) + 6) % 7)), dr = dayRows(S, me, d, today), t = totals(S, me, d, today), goals = { ...goalsOf(S, me) };
  const entry = (id) => (S.diary || []).find((x) => x.id === id);
  const rows = dr.rows.map((r) => ({ key: r.key, id: r.id, name: r.name, slot: r.slot, time: r.time, t: r.t, status: r.status, kcal: fmtKcal(r.n), protein: Math.round(r.n.protein || 0), n: r.n, choice: r.choice, nChoices: r.choice ? choices(S, r.meal).groups[Object.keys(choices(S, r.meal).groups)[0]].length : 0, detail: r.detail, meal: r.meal, mealId: r.meal && r.meal.id, note: (entry(r.id) || {}).note || '' }));
  const extras = dr.extras.map((r) => ({ key: r.key, id: r.id, name: r.name, slot: 'Extra', time: '', t: 1e9, status: 'eaten', kcal: fmtKcal(r.n), protein: Math.round(r.n.protein || 0), n: r.n, extra: true, detail: r.detail, quick: r.quick }));
  const sorted = rows.slice().sort((a, b) => (a.t || 0) - (b.t || 0));
  const open = sorted.filter((r) => r.status !== 'eaten'), eaten = sorted.filter((r) => r.status === 'eaten').concat(extras).reverse();
  const start = mondayOf(d), week = []; for (let i = 0; i < 7; i++) { const wd = addDays(start, i); week.push({ date: wd, off: off + (i - ((weekday(d) + 6) % 7)), k: wd <= today ? Math.round(totals(S, me, wd, today).calories) : 0, future: wd > today, day: ['M', 'T', 'W', 'T', 'F', 'S', 'S'][i], num: +wd.slice(8) }); }
  const hs = habitsOf(habits, d), ov = d === today ? trainday : null; if (ov && !ov.no) goals.goals = { ...goals.goals, protein: ov.protein, calories: ov.kcal };
  return { ring: cleanRing(ring), trainNote: ov && !ov.no ? ov.note : '', trainOff: !!(ov && ov.no), date: d, off, rows: open.concat(eaten), sorted, planned: sorted.filter((r) => r.status === 'planned'), t, goals: goals.goals, hasTargets: !!targets, targets, totals: t, left: goals.goals.calories - t.calories, next: sorted.find((r) => r.status === 'planned') || null,
    week, weekStart: start, habits: hs, hab: hs.map((h) => h.on), eatenCt: rows.filter((r) => r.status === 'eaten').length + extras.length, count: rows.length + extras.length, isToday: off === 0 };
}
