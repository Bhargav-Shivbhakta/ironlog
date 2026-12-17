// Training, Diet, Water adapters: store records (docs/DATA-MODEL.md §3.3) -> the inputs of T1-T4, D1-D5, X1-X3, X5. Uses the Training engine's own functions.
import { bestE1rm, countedSets, isWarmup } from '../../training/sets.js';
import { muscleVolume, muscleGroupFor, setVolumeKg } from '../../training/muscles.js';
import { by, within, sum, dayOf, num, addDays, weekStartOf, daysBetween } from './util.js';

// a workout record has exercises as a map {exerciseId: {name, unit, sets}}; the Training engine works on {date, exercises:[{id, name, sets}]}
export const liftsOf = (workouts) => by(workouts).map((w) => ({ date: w.date, exercises: Object.entries(w.exercises || {}).map(([id, e]) => Object.assign({ id }, e)) }));
const unitFor = (lifts) => { const u = {}; for (const w of lifts) for (const e of w.exercises) if (e.unit) u[e.id] = e.unit; return (id) => u[id] || 'kg'; };

export function e1rmInput(lifts, today, weeks = 8) {
  const count = {};
  for (const w of lifts) for (const e of w.exercises) if (countedSets(e.sets).length) { const k = String(e.name || '').trim(); count[k] = (count[k] || 0) + 1; }
  const names = Object.keys(count).sort((a, b) => count[b] - count[a]), lift = names.find((n) => /squat/i.test(n)) || names[0];
  if (!lift) return null;
  const from = addDays(weekStartOf(today, 'mon'), -7 * (weeks - 1)), best = new Map(); let sessions = 0;
  for (const w of lifts) for (const e of w.exercises) {
    if (String(e.name || '').trim() !== lift) continue;
    const v = bestE1rm(e.sets); if (v == null || w.date < from || w.date > today) continue;
    sessions++; const k = weekStartOf(w.date, 'mon'); if (!best.has(k) || best.get(k) < v) best.set(k, v);
  }
  return { lift: lift.toLowerCase(), sessions, weekly: [...best].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([key, value]) => ({ key, value: Math.round(value * 2) / 2 })) };
}
export function muscleInput(lifts, today, weeks = 8) {
  const uf = unitFor(lifts), cur = muscleVolume(lifts, today, uf), usual = {}, MAIN = { Biceps: 'Arms', Triceps: 'Arms' };
  const fold = (o) => { const r = {}; for (const [g, v] of Object.entries(o)) { const k = MAIN[g] || g; if (['Legs', 'Back', 'Chest', 'Shoulders', 'Arms', 'Core'].includes(k)) r[k] = (r[k] || 0) + v; } return r; };
  for (let i = 1; i <= 4; i++) for (const [g, v] of Object.entries(fold(muscleVolume(lifts, addDays(today, -7 * i), uf).vol))) usual[g] = (usual[g] || 0) + v / 4;
  const now = fold(cur.vol), first = lifts.length ? lifts[0].date : today, have = Math.min(weeks, Math.floor(daysBetween(first, today) / 7)), days = {};
  for (const [g, d] of Object.entries(cur.days)) { const k = (MAIN[g] || g).toLowerCase(); days[k] = (days[k] || 0) + d.length; }
  const list = Object.keys(Object.assign({}, usual, now)).map((m) => ({ muscle: m, week: Math.round(now[m] || 0), usual: Math.round(usual[m] || 0) }));
  for (const m of ['legs', 'back', 'chest', 'shoulders', 'arms', 'core']) if (days[m] == null) days[m] = 0;
  return { weeks: have, days, list };
}
export function legsInput(lifts, today, weeks = 8) {
  const uf = unitFor(lifts), byDate = new Map(); for (const w of lifts) (byDate.get(w.date) || byDate.set(w.date, []).get(w.date)).push(w);   // index by day: one pass, not one pass per day
  const legs = (d) => { let t = 0; for (const w of byDate.get(d) || []) for (const e of w.exercises) if (muscleGroupFor(e) === 'Legs') t += sum(e.sets.map((s) => setVolumeKg(uf, e.id, s))); return t; };
  const days = Array.from({ length: weeks * 7 }, (_, i) => legs(addDays(today, -1 - i)));
  return { last48: Math.round(days[0] + days[1]), usual: Math.round(sum(days) / (days.length / 2)), weeks };
}
// plan weeks: trainingPlan record {week: {Monday: {status: 'Train'}, ...}} gives the planned days; done = distinct workout dates (warm-up only days do not count)
const DAYNAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export function planInput(plan, workouts, today, weeks = 4) {
  const week = plan && plan.week; if (!week) return null;
  const planned = (d) => { const s = week[DAYNAMES[(((daysBetween('1970-01-04', d) % 7) + 7) % 7)]]; return !!s && s.status === 'Train'; };
  const trained = new Set(by(workouts).filter((w) => Object.values(w.exercises || {}).some((e) => (e.sets || []).some((s) => !isWarmup(s)))).map((w) => w.date));
  const out = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = addDays(weekStartOf(today, 'mon'), -7 * i), ds = Array.from({ length: 7 }, (_, k) => addDays(start, k));
    const due = ds.filter((d) => d < today && planned(d)).length, toCome = ds.filter((d) => d >= today && planned(d)).length;
    out.push({ label: i === 0 ? 'This week' : i === 1 ? 'Last week' : i + ' weeks ago', done: Math.min(ds.filter((d) => trained.has(d)).length, due + toCome), due, toCome });
  }
  return { weeks: out.filter((w, i) => w.due + w.toCome > 0 || i === weeks - 1).slice(-weeks) };
}
export const sleepInput = (checkins) => ({ nights: by(checkins).filter((c) => num(c.sleep) != null).map((c) => ({ date: c.date, hours: +c.sleep })) });
export const weighInsInput = (checkins) => by(checkins).filter((c) => num(c.weightKg != null ? c.weightKg : c.weight) > 0).map((c) => ({ date: c.date, weight: +(c.weightKg != null ? c.weightKg : c.weight) }));
export const sessionsInput = (lifts) => { const uf = unitFor(lifts); return lifts.map((w) => ({ date: w.date, volume: Math.round(sum(w.exercises.flatMap((e) => e.sets.map((s) => setVolumeKg(uf, e.id, s))))) })).filter((s) => s.volume > 0); };   // unitFor once, not per set (was n squared)

// ---- Diet and water -----------------------------------------------------------------------------------------------------
const eaten = (e) => (e.status || 'eaten') === 'eaten';
const kcalOf = (e) => num(e.nutrition && (e.nutrition.calories != null ? e.nutrition.calories : e.nutrition.kcal)) || 0;
const protOf = (e) => num(e.nutrition && e.nutrition.protein) || 0;
export function dietDays(diary, from, to) {
  const m = new Map();
  for (const e of within(diary, from, to).filter(eaten)) { const d = m.get(e.date) || { date: e.date, kcal: 0, g: 0, meals: 0 }; d.kcal += kcalOf(e); d.g += protOf(e); d.meals++; m.set(e.date, d); }
  return [...m.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
}
export function proteinInput(diary, goals, today) {
  const t = (goals || []).find((g) => g.id === 'targets'), days = dietDays(diary, addDays(today, -6), today).filter((d) => d.date <= today && d.g > 0);
  return { target: t ? t.protein : null, days: days.map((d) => ({ date: d.date, g: Math.round(d.g) })) };
}
// energy: the Diet engine's energyCard() result for today comes from the caller (it needs body stats); the adapter adds the meal count
export const energyInput = (card, diary, today, extra = {}) => (card ? Object.assign({}, card, { meals: dietDays(diary, today, today).reduce((s, d) => s + d.meals, 0) }, extra) : null);
export function goalInput(goals, weighIns) {
  const s = (goals || []).find((g) => g.id === 'setup');
  return s && s.goalWeightKg != null ? { goalKg: s.goalWeightKg, startKg: s.startWeightKg != null ? s.startWeightKg : weighIns.length ? weighIns[0].weight : s.goalWeightKg } : null;
}
export const waterInput = (water, today) => ({ days: by(water).filter((w) => w.date < today && w.date >= addDays(today, -7)).map((w) => ({ date: w.date, ml: sum((w.sips || []).map((s) => s.ml)), goalMl: +w.goalMl || 2000 })) });
export const seriesDaily = (rows, f) => by(rows).map((r) => ({ key: dayOf(r), value: f(r) })).filter((p) => p.value != null);
