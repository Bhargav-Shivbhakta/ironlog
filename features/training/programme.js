// A programme any user can create: name, start date, phases (name + weeks) and, per weekday, a workout name with its exercises.
// buildProgramme() turns the draft into the plan document the engine reads (same shape as the sample plan); draftFromPlan() goes back.
import { addDays } from '../../engines/time/civil.js';

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const emptyDraft = (today) => ({ name: 'My programme', start: today, phases: [{ name: 'Main', weeks: 12 }], days: Object.fromEntries(WEEKDAYS.map((d) => [d, { name: '', exercises: [] }])) });
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';
const num = (v, d, lo = 1, hi = 99) => { const n = Math.round(parseFloat(v)); return isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

export function validate(d) {
  if (!d.start || !/^\d{4}-\d{2}-\d{2}$/.test(d.start)) return 'Pick a start date';
  if (!d.phases.length) return 'Add at least one phase';
  if (d.phases.some((p) => !String(p.name).trim())) return 'Give every phase a name';
  if (!WEEKDAYS.some((w) => d.days[w].exercises.length)) return 'Add an exercise to at least one day';
  if (WEEKDAYS.some((w) => d.days[w].exercises.length && !String(d.days[w].name).trim())) return 'Give every training day a name';
  return null;
}

export function buildProgramme(d, { startWeight = 70 } = {}) {
  const cat = {}, used = {}, week = {}, workouts = {};
  const key = (name) => { const base = slug(name); if (!(base in used)) used[base] = name; return base; };
  for (const w of WEEKDAYS) {
    const day = d.days[w], train = day.exercises.length > 0;
    week[w] = { main: train ? String(day.name).trim() : 'Rest', cardio: train ? 'Optional' : 'Walk', purpose: train ? String(day.name).trim() : 'Recover', status: train ? 'Train' : 'Rest' };
    workouts[w] = day.exercises.map((e) => { const k = key(e.name); cat[k] = [String(e.name).trim(), e.kind || 'other', e.cue || '']; const a = num(e.a, 8), b = Math.max(a, num(e.b, a));
      return { key: k, sets: num(e.sets, 3, 1, 12), a, b, rest: num(e.rest, 90, 15, 600) }; });
  }
  let cur = d.start; const phases = d.phases.map((p, i) => { const start = cur, end = addDays(cur, num(p.weeks, 4, 1, 104) * 7 - 1); cur = addDays(end, 1);
    return { n: i + 1, name: String(p.name).trim(), short: String(p.name).trim().slice(0, 2), start, end, cardio: p.cardio || 'Easy' }; });
  const phaseWorkouts = Object.fromEntries(phases.map((p) => [p.n, workouts]));
  return { v: 1, name: d.name, effective: d.start, end: addDays(cur, -1), startWeight, days: WEEKDAYS, dshort: Object.fromEntries(WEEKDAYS.map((w) => [w, w.slice(0, 3).toLowerCase()])), cat, week, warm: {}, cool: {}, restDayNotes: {},
    phases, deloads: [], workouts: phaseWorkouts, text: { cardioJoin: ' · ', deloadCardio: 'easy', deloadRestMax: 60, deloadPlan: '{sets} sets of {a}-{b}. {note}', deloadNote: 'Deload', taperNote: 'Taper', topSet: '' },
    surya: { dflt: { rounds: '3', note: '' } }, prep: { dflt: '' }, rules: [], mealSplit: [] };
}

export function draftFromPlan(json, today) {
  const d = emptyDraft(today); if (!json) return d;
  d.name = json.name || 'My programme'; d.start = json.effective || today;
  d.phases = (json.phases || []).map((p) => ({ name: p.name, weeks: Math.max(1, Math.round((Date.parse(p.end) - Date.parse(p.start)) / 604800000)), cardio: p.cardio }));
  if (!d.phases.length) d.phases = emptyDraft(today).phases;
  const w1 = (json.workouts && (json.workouts[1] || Object.values(json.workouts)[0])) || {};
  for (const w of WEEKDAYS) { const wk = (json.week || {})[w] || {}, list = w1[w] || [];
    d.days[w] = { name: list.length ? wk.main || '' : '', exercises: list.map((x) => ({ name: ((json.cat || {})[x.key] || [x.key])[0], sets: x.sets, a: x.a, b: x.b, rest: x.rest, kind: ((json.cat || {})[x.key] || [])[1] })) }; }
  return d;
}
