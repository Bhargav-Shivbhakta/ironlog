// Read the other apps' records through the store and turn them into the plain facts `evaluate` (sources.js) needs. One read per kind, shared by every pledge.
// Record shapes follow docs/DATA-MODEL.md and the sibling engines: workouts {date, day, exercises:[{sets:[{weight, reps, type?}]}]}, checkins {date, weight, steps, sleep},
// cardio {date, entries|machine}, water {date, totalMl, goalMl, sips}, diary {date, status, nutrition, servings, recipeServings, replaced}, tasks {due, done, completedOn},
// skinDone {date, done?}, chores {id, name, freqType, freqDays, days, assignedTo, active}, choreLog {choreId, date, kind?}, dailyScores {date, score}, focusSessions {date, minutes}.
// Anything a sibling has not built yet gives empty facts, never an error (the pledge then simply does not tick, and the sheet says why).
// ports (all optional): blocksOn(date) -> [{name, start 'HH:MM', done}] from Schedule; waterGoalMl() -> number; dietGoal(date) -> {kcal, protein}; weightGoal() -> {start, startDate, target, endDate, band}
import { addDays } from '../time/civil.js';
import { NEEDS } from './sources.js';

const arr = (x) => (Array.isArray(x) ? x : []);
const num = (x) => Number(x) || 0;
const setVol = (s) => num(s.weight) * num(s.reps);
const working = (s) => !s || s.type !== 'warmup';
export function needsOf(pledges) { const n = new Set(); for (const p of pledges) if (p.kind === 'linked' && p.src && NEEDS[p.src.type]) NEEDS[p.src.type].forEach((x) => n.add(x)); return n; }
export const earliest = (pledges) => pledges.reduce((m, p) => (!m || p.start < m ? p.start : m), null);

export async function loadFacts({ store, ports = {}, today }, needs, from) {
  const f = {}, q = (kind, where = [['date', '>=', from]]) => store.query(kind, where).then((r) => arr(r).filter((x) => !x.deleted), () => []);
  const jobs = [];
  if (needs.has('gym')) jobs.push(Promise.all([q('checkins', [['date', '>=', addDays(from, -7)]]), q('workouts')]).then(([ck, wo]) => {
    f.trained = []; f.weighed = []; f.steps = {}; f.weights = {};
    ck.forEach((v) => { if (v.habits && v.habits.workout) f.trained.push(v.date); if (num(v.weight) > 0) { f.weighed.push(v.date); f.weights[v.date] = num(v.weight); } if (num(v.steps) > 0) f.steps[v.date] = num(v.steps); });
    wo.forEach((v) => { if (arr(v.exercises).some((e) => arr(e.sets).some(working))) f.trained.push(v.date); });
  }));
  if (needs.has('sleep')) jobs.push(q('checkins').then((ck) => { f.sleep = {}; ck.forEach((v) => { if (num(v.sleep) > 0) f.sleep[v.date] = num(v.sleep); }); }));
  if (needs.has('cardio')) jobs.push(q('cardio').then((c) => { f.cardio = c.filter((v) => arr(v.entries).length || v.machine).map((v) => v.date); }));
  if (needs.has('lifts')) jobs.push(q('workouts', [['date', '>=', addDays(from, -120)]]).then((w) => {
    f.lifts = w.map((v) => { let vol = 0; arr(v.exercises).forEach((e) => arr(e.sets).filter(working).forEach((s) => { vol += setVol(s); })); return { date: v.date, label: v.day || '', vol }; }).filter((r) => r.vol > 0);
  }));
  if (needs.has('water')) jobs.push(q('water').then((w) => {
    const base = num(ports.waterGoalMl && ports.waterGoalMl()) || 2500; f.water = {};
    w.forEach((v) => { const total = v.totalMl != null ? num(v.totalMl) : arr(v.sips).reduce((a, s) => a + num(s.ml), 0); f.water[v.date] = { total, goal: num(v.goalMl) > 0 ? num(v.goalMl) : base }; });
  }));
  if (needs.has('diet')) jobs.push(q('diary').then((rows) => {
    f.dietMeals = {}; f.dietNutrition = {};
    rows.forEach((x) => {
      if (x.replaced) return; const r = (f.dietMeals[x.date] = f.dietMeals[x.date] || { t: 0, e: 0 }); r.t++; const eaten = (x.status || 'eaten') === 'eaten'; if (eaten) r.e++;
      if (!eaten) return; const k = (x.servings || 1) / (x.recipeServings || 1), n = x.nutrition || {}, a = (f.dietNutrition[x.date] = f.dietNutrition[x.date] || { k: 0, p: 0 });
      a.k += (n.calories || 0) * k; a.p += (n.protein || 0) * k;
    });
  }));
  if (needs.has('tasks')) jobs.push(store.query('tasks', []).then((t) => {
    f.tasksDue = {}; f.doneOn = {};
    arr(t).filter((x) => !x.deleted).forEach((x) => { if (x.due) { const r = (f.tasksDue[x.due] = f.tasksDue[x.due] || { t: 0, d: 0 }); r.t++; if (x.done) r.d++; } if (x.done && x.completedOn) f.doneOn[x.completedOn] = (f.doneOn[x.completedOn] || 0) + 1; });
  }, () => { f.tasksDue = {}; f.doneOn = {}; }));
  if (needs.has('skin')) jobs.push(q('skinDone', [['date', '>=', addDays(from, -120)]]).then((rows) => { f.skinCnt = {}; rows.forEach((x) => { if (x.done !== false && x.date) f.skinCnt[x.date] = (f.skinCnt[x.date] || 0) + 1; }); }));
  if (needs.has('chores')) jobs.push(Promise.all([store.query('chores', []).catch(() => []), q('choreLog', [['date', '>=', addDays(from, -120)]])]).then(([cl, log]) => {
    f.chores = arr(cl).filter((c) => !c.deleted && c.active !== false && (!arr(c.assignedTo).length || arr(c.assignedTo).includes(ports.me || (store.me && store.me()))));
    f.choreDone = {}; log.forEach((x) => { if (x.kind) return; const key = x.choreId || 'n:' + x.task; (f.choreDone[key] = f.choreDone[key] || new Set()).add(x.date); });
  }));
  if (needs.has('scores')) jobs.push(q('dailyScores').then((rows) => { f.scores = {}; rows.forEach((x) => { f.scores[x.date] = num(x.score); }); }));
  if (needs.has('focus')) jobs.push(q('focusSessions').then((rows) => { f.focus = {}; rows.forEach((x) => { f.focus[x.date] = (f.focus[x.date] || 0) + num(x.minutes != null ? x.minutes : x.min); }); }));
  if (needs.has('blocks') && ports.blocksOn) jobs.push((async () => { f.blocks = {}; const days = []; for (let d = from; d <= today; d = addDays(d, 1)) days.push(d); await Promise.all(days.map(async (d) => { f.blocks[d] = arr(await ports.blocksOn(d).catch(() => [])); })); })());
  if (ports.external && (needs.has('github') || needs.has('strava'))) jobs.push(Promise.resolve(ports.external(needs, from)).then((x) => Object.assign(f, x), () => {}));
  await Promise.all(jobs); return f;
}
