// The Insights page's numbers (old Hub HUB-045..050), pure: every app answers "what did you do, out of what was due, on day d?".
// A port of insBuildMods / insModPeriod / insOverallStreaks / insWeakDay (assets/app.js) to the new records. rec = {kind: [records]}.
import { addDays, weekday, weekStartOf, daysBetween } from '../../engines/time/civil.js';

export const MODS = [['schedule', 'Schedule'], ['training', 'Training'], ['diet', 'Diet'], ['chores', 'Chores'], ['todo', 'To-Do'], ['skin', 'Skin'], ['water', 'Water'], ['pledge', 'Pledge']];
export const READS = ['routines', 'blockDone', 'workouts', 'checkins', 'trainingPlan', 'diary', 'chores', 'choreLog', 'tasks', 'skinDone', 'water', 'pledges'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const live = (l) => (l || []).filter((r) => r && !r.deleted);
const day = (r) => r.date || r.id;
const first = (dates) => dates.filter(Boolean).sort()[0] || null;
const group = (rows) => { const m = new Map(); for (const r of rows) { const k = day(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return m; };

// -> {id: {since, get(d) -> {done, total, frac?} | null}}
export function mods(rec, { me, waterGoal = () => 2000 } = {}) {
  const R = (k) => live(rec[k]), out = {};
  const mine = (list) => !(list || []).length || list.includes(me);
  { const week = new Map(R('routines').map((r) => [r.weekday || r.id, (r.blocks || []).map((b) => b.id)])), ticks = group(R('blockDone').filter((r) => r.done !== false));
    out.schedule = { since: first([...ticks.keys()]), get: (d) => { const ids = week.get(DAYS[weekday(d)]) || []; if (!ids.length) return null; const t = new Set((ticks.get(d) || []).map((x) => x.blockId)); return { done: ids.filter((i) => t.has(i)).length, total: ids.length }; } }; }
  { const plan = (R('trainingPlan')[0] || {}).week, trained = new Set(R('workouts').filter((w) => Object.values(w.exercises || {}).some((e) => (e.sets || []).length)).map(day)), weighed = new Set(R('checkins').filter((c) => +(c.weightKg ?? c.weight) > 0).map(day));
    out.training = { since: first([...trained, ...weighed]), get: (d) => { const planned = !!(plan && plan[DAYS[weekday(d)]]?.status === 'Train'), done = (trained.has(d) ? 1 : 0) + (weighed.has(d) ? 1 : 0); return planned ? { done, total: 2 } : done ? { done, total: done } : null; } }; }
  { const by = group(R('diary').filter((r) => !r.replaced)), eaten = (r) => (r.status || 'eaten') === 'eaten';
    out.diet = { since: first([...by].filter(([, l]) => l.some(eaten)).map(([d]) => d)), get: (d) => { const l = by.get(d); return l ? { done: l.filter(eaten).length, total: l.length } : null; } }; }
  { const chores = R('chores').filter((c) => c.active !== false && mine(c.assignedTo)), log = R('choreLog').filter((h) => !h.kind || h.kind === 'done'), done = new Map();
    for (const h of log) { if (!done.has(h.choreId)) done.set(h.choreId, new Set()); done.get(h.choreId).add(h.date); }
    out.chores = { since: first(log.map((h) => h.date)), get: (d) => {
      let n = 0, total = 0;
      for (const c of chores) {
        const set = done.get(c.id), did = !!set?.has(d), f = c.freq || {}; let due = false;
        if (f.type === 'daily') due = true; else if (f.type === 'specificDays') due = (f.days || []).includes(weekday(d));
        else if (f.type === 'everyNDays' && set && !did) { const last = [...set].filter((x) => x < d).sort().pop(); due = !!last && daysBetween(last, d) >= (+f.every || 1); }
        if (due || did) { total++; if (did) n++; }
      }
      return total ? { done: n, total } : null;
    } }; }
  { const agg = new Map(), bump = (d, ok) => { const r = agg.get(d) || { done: 0, total: 0 }; r.total++; if (ok) r.done++; agg.set(d, r); };
    for (const t of R('tasks')) {
      if (!mine(t.assignees)) continue; const c = t.done && t.completedOn ? String(t.completedOn).slice(0, 10) : null;
      if (t.due) { bump(t.due, !!c && c <= t.due); if (c && c > t.due) bump(c, true); } else if (c) bump(c, true);
    }
    out.todo = { since: first([...agg.keys()]), get: (d) => (agg.has(d) ? { ...agg.get(d) } : null) }; }
  { const n = new Map(R('skinDone').map((r) => [day(r), Object.values(r.steps || {}).filter((s) => s === true || s?.done).length])), peak = Math.max(0, ...n.values());
    out.skin = { since: first([...n.keys()]), get: (d) => (peak ? { done: Math.min(peak, n.get(d) || 0), total: peak } : null) }; }
  { const ml = new Map(R('water').map((r) => [day(r), (r.sips || []).reduce((s, x) => s + (+(x.ml ?? x) || 0), 0)]));
    out.water = { since: first([...ml].filter(([, v]) => v > 0).map(([d]) => d)), get: (d) => { const f = Math.min(1, (ml.get(d) || 0) / (waterGoal(d) || 2000)); return { done: f >= 1 ? 1 : 0, total: 1, frac: f }; } }; }
  { const list = R('pledges').filter((p) => p.start && (!p.owner || p.owner === me)), end = (p) => addDays(p.start, (p.length || (p.weeks || 4) * 7) - 1);
    const due = (d) => list.filter((p) => d >= p.start && d <= end(p) && (p.mode === 'perweek' || p.mode === 'milestone' ? !!p.log?.[d] : (p.days || []).includes(weekday(d))));
    out.pledge = { since: first(list.map((p) => p.start)), get: (d) => { const l = due(d); return l.length ? { done: l.filter((p) => p.log?.[d]).length, total: l.length } : null; } }; }
  return out;
}

export const ratio = (v) => (v == null ? null : v.frac != null ? v.frac : v.total ? v.done / v.total : null);
const mean = (a) => { const x = a.filter((v) => v != null); return x.length ? x.reduce((s, v) => s + v, 0) / x.length : null; };
const at = (m, d, today) => (m.since && d >= m.since && d <= today ? m.get(d) : null);
// a period never includes today (it is not finished)
export function period(m, from, to, today) {
  let done = 0, total = 0, frac = false; const rates = [];
  for (let d = from; d <= to && d < today; d = addDays(d, 1)) { const v = at(m, d, today); if (!v) continue; done += v.done; total += v.total; if (v.frac != null) frac = true; const r = ratio(v); if (r != null) rates.push(r); }
  return { done, total, days: rates.length, rate: rates.length ? (frac ? mean(rates) : total ? done / total : null) : null };
}
export function weakDay(m, today) {
  const sum = Array(7).fill(0), n = Array(7).fill(0);
  for (let d = addDays(today, -28); d < today; d = addDays(d, 1)) { const r = ratio(at(m, d, today)); if (r != null) { sum[weekday(d)] += r; n[weekday(d)]++; } }
  let worst = null;
  for (let k = 0; k < 7; k++) if (n[k] >= 2 && (!worst || sum[k] / n[k] < worst.rate)) worst = { name: DAYS[k], rate: sum[k] / n[k] };
  return worst && worst.rate < 0.9 ? worst : null;
}
export function view(rec, { today, me, off = [], waterGoal } = {}) {
  const all = mods(rec, { me, waterGoal }), enabled = MODS.filter(([id]) => !off.includes(id) && all[id].since);
  const dayOf = (d) => { const by = {}; for (const [id] of enabled) by[id] = at(all[id], d, today); return { d, by, overall: mean(Object.values(by).map(ratio)) }; };
  const apps = enabled.map(([id, name]) => { const m = all[id], p = period(m, addDays(today, -7), addDays(today, -1), today), prev = period(m, addDays(today, -14), addDays(today, -8), today); return { id, name, rate: p.rate, done: p.done, total: p.total, prev: prev.rate, today: at(m, today, today), month: period(m, addDays(today, -28), addDays(today, -1), today).rate, weak: weakDay(m, today), strip: Array.from({ length: 14 }, (_, i) => addDays(today, i - 14)).map((d) => ratio(at(m, d, today))) }; });
  const overall = mean(apps.map((a) => a.rate)), before = mean(apps.map((a) => a.prev)), since = first(enabled.map(([id]) => all[id].since));
  let cur = 0, best = 0;
  if (since) {
    for (let d = since < addDays(today, -365) ? addDays(today, -365) : since; d < today; d = addDays(d, 1)) { const o = dayOf(d).overall; cur = o != null && o >= 0.8 ? cur + 1 : 0; best = Math.max(best, cur); }
    if ((dayOf(today).overall ?? 0) >= 0.8) { cur++; best = Math.max(best, cur); }
  }
  const monday = weekStartOf(today, 'mon'), map = Array.from({ length: 84 }, (_, i) => addDays(monday, i - 77)).map((d) => (d > today ? { d, by: {}, overall: null, future: true } : dayOf(d)));
  const weeks = [];
  for (let i = 0; since && i < 8; i++) { const from = addDays(monday, -7 * i), to = addDays(from, 6); if (to < since) break; const per = enabled.map(([id]) => ({ id, rate: period(all[id], from, to, today).rate })); weeks.push({ from, per, score: mean(per.map((p) => p.rate)) }); }
  const leaks = apps.filter((a) => a.rate != null && a.rate < 0.8).sort((a, b) => a.rate - b.rate);
  return { apps, all: MODS.map(([id, name]) => ({ id, name, on: !off.includes(id), has: !!all[id].since })), overall, delta: overall != null && before != null ? Math.round((overall - before) * 100) : null, streak: { cur, best }, map, weeks: weeks.filter((w) => w.score != null), leaks };
}

// ----- the lines under Training and Diet, and the days-on-plan streak (old insModExtras / insStreaks) -----
// diet: Map(date -> {kcal, protein, goalK, goalP}) for days with food logged
const lifted = (w) => Object.values(w.exercises || {}).reduce((n, e) => n + (e.sets || []).filter((x) => x.type !== 'warmup').reduce((m, x) => m + (+x.weight || 0) * (+x.reps || 0) * (e.unit === 'lb' ? 0.45359237 : 1), 0), 0);
const trainedOn = (rec) => new Set(live(rec.workouts).filter((w) => Object.values(w.exercises || {}).some((e) => (e.sets || []).length)).map(day));
const plannedOn = (rec) => { const week = (live(rec.trainingPlan)[0] || {}).week; return (d) => week?.[DAYS[weekday(d)]]?.status === 'Train'; };
export const kcalOk = (x) => !!x && x.goalK > 0 && x.kcal >= x.goalK * 0.88 && x.kcal <= x.goalK * 1.06;
export function extras(rec, { today, diet = new Map() }) {
  const out = {}, week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 7)), trained = trainedOn(rec), planned = plannedOn(rec);
  const weighed = new Set(live(rec.checkins).filter((c) => +(c.weightKg ?? c.weight) > 0).map(day)), due = week.filter(planned);
  const kg = live(rec.workouts).filter((w) => day(w) > addDays(today, -7) && day(w) <= today).reduce((n, w) => n + lifted(w), 0);
  const training = [];
  if (due.length) training.push(`Sessions ${due.filter((d) => trained.has(d)).length} of ${due.length} · weigh-ins ${week.filter((d) => weighed.has(d)).length} of 7`);
  if (kg) training.push(`Lifted ${(kg / 1000).toFixed(1)} t in 7 days`);
  if (training.length) out.training = training;
  const logged = week.map((d) => diet.get(d)).filter(Boolean), goal = logged.filter((x) => x.goalK > 0);
  if (logged.length) {
    const avg = (k) => Math.round(logged.reduce((n, x) => n + x[k], 0) / logged.length).toLocaleString();
    out.diet = [...(goal.length ? [`Calories on target ${goal.filter(kcalOk).length} of ${goal.length} · protein goal ${goal.filter((x) => x.goalP > 0 && x.protein >= x.goalP * 0.9).length} of ${goal.length}`] : []), `Average ${avg('kcal')} kcal · ${avg('protein')} g protein`];
  }
  return out;
}
// a day is on plan when calories are in range and a planned session was done; today counts once it is
export function planStreak(rec, { today, start, diet = new Map() }) {
  if (![...diet.values()].some((x) => x.goalK > 0)) return null;
  const trained = trainedOn(rec), planned = plannedOn(rec), from = start || [...diet.keys()].sort()[0], on = (d) => kcalOk(diet.get(d)) && (!planned(d) || trained.has(d));
  let cur = 0, best = 0;
  for (let d = from < addDays(today, -365) ? addDays(today, -365) : from; d < today; d = addDays(d, 1)) { cur = on(d) ? cur + 1 : 0; best = Math.max(best, cur); }
  if (on(today)) { cur++; best = Math.max(best, cur); }
  return { cur, best };
}
