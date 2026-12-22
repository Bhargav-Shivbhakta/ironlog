// A programme any user can create: name, start date, phases (name + weeks) and, per weekday, a workout name with its exercises.
// buildProgramme() turns the draft into the plan document the engine reads (same shape as the sample plan); draftFromPlan() goes back.
import { addDays } from '../../engines/time/civil.js';

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const emptyDraft = (today) => ({ deload: { on: true, every: 4 }, diet: { on: false }, name: 'My programme', start: today, phases: [{ name: 'Main', weeks: 12 }], days: Object.fromEntries(WEEKDAYS.map((d) => [d, { name: '', exercises: [] }])) });
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';
const num = (v, d, lo = 1, hi = 99) => { const n = Math.round(parseFloat(v)); return isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

export function validate(d) {
  if (!d.start || !/^\d{4}-\d{2}-\d{2}$/.test(d.start)) return 'Pick a start date';
  if (!d.phases.length) return 'Add at least one phase';
  if (d.phases.some((p) => !String(p.name).trim())) return 'Give every phase a name';
  if (d.deload && d.deload.on && !(+d.deload.every >= 2 && +d.deload.every <= 12)) return 'Deload: pick every 2 to 12 weeks';
  if (d.diet && d.diet.on && d.phases.some((p) => !(+p.kcal >= 1000 && +p.kcal <= 8000 && +p.protein >= 20 && +p.protein <= 400))) return 'Diet menu: enter calories (1000 to 8000) and protein (20 to 400 g) for every phase';
  if (!WEEKDAYS.some((w) => d.days[w].exercises.length)) return 'Add an exercise to at least one day';
  if (WEEKDAYS.some((w) => d.days[w].exercises.length && !String(d.days[w].name).trim())) return 'Give every training day a name';
  return null;
}

export function buildProgramme(d, { startWeight = null } = {}) {
  const cat = {}, used = {}, week = {}, workouts = {};
  const key = (name) => { const base = slug(name); if (!(base in used)) used[base] = name; return base; };
  for (const w of WEEKDAYS) {
    const day = d.days[w], train = day.exercises.length > 0;
    week[w] = { main: train ? String(day.name).trim() : 'Rest', cardio: train ? 'Optional' : 'Walk', purpose: train ? String(day.name).trim() : 'Recover', status: train ? 'Train' : 'Rest' };
    workouts[w] = day.exercises.map((e) => { const k = key(e.name); cat[k] = [String(e.name).trim(), e.kind || 'other', e.cue || '']; const a = num(e.a, 8), b = Math.max(a, num(e.b, a));
      return { key: k, sets: num(e.sets, 3, 1, 12), a, b, rest: num(e.rest, 90, 15, 600) }; });
  }
  const cool = Object.fromEntries(WEEKDAYS.filter((w) => d.days[w].exercises.length && String(d.days[w].cool || '').trim()).map((w) => [w, String(d.days[w].cool).trim()]));
  const goal = parseFloat(d.targetWeight), rules = String(d.rules || '').split('\n').map((x) => x.trim()).filter(Boolean);
  let cur = d.start; const phases = d.phases.map((p, i) => { const start = cur, end = addDays(cur, num(p.weeks, 4, 1, 104) * 7 - 1); cur = addDays(end, 1);
    return { n: i + 1, name: String(p.name).trim(), short: String(p.name).trim().slice(0, 2), start, end, cardio: p.cardio || 'Easy', ...(d.diet && d.diet.on ? { kcal: Math.round(+p.kcal), protein: Math.round(+p.protein) } : {}) }; });
  const every = d.deload && d.deload.on ? Math.round(+d.deload.every) : 0, deloads = [];
  if (every) phases.forEach((p) => { const wk = Math.round((Date.parse(p.end) - Date.parse(p.start)) / 604800000 + 0.1); for (let k = every; k <= wk; k += every) deloads.push({ start: addDays(p.start, (k - 1) * 7), end: addDays(p.start, k * 7 - 1), label: 'Deload', taper: false }); });
  const phaseWorkouts = Object.fromEntries(phases.map((p) => [p.n, workouts]));
  return { v: 1, name: d.name, effective: d.start, end: addDays(cur, -1), startWeight, days: WEEKDAYS, dshort: Object.fromEntries(WEEKDAYS.map((w) => [w, w.slice(0, 3).toLowerCase()])), cat, week, warm: {}, cool, restDayNotes: {}, ...(goal > 0 ? { targetWeight: goal } : {}), ...(rules.length ? { trainingRules: rules } : {}),
    phases, deloads, deloadEvery: every, workouts: phaseWorkouts, text: { cardioJoin: ' · ', deloadCardio: 'easy', deloadRestMax: 60, deloadPlan: '{sets} sets of {a}-{b}. {note}', deloadNote: 'Deload', taperNote: 'Taper', topSet: '' },
    surya: { dflt: { rounds: '3', note: '' } }, prep: { dflt: '' }, rules: [], mealSplit: [] };
}

export function draftFromPlan(json, today) {
  const d = emptyDraft(today); if (!json) return d;
  d.name = json.name || 'My programme'; d.start = json.effective || today;
  d.phases = (json.phases || []).map((p) => ({ name: p.name, weeks: Math.max(1, Math.round((Date.parse(p.end) - Date.parse(p.start)) / 604800000)), cardio: p.cardio, kcal: p.kcal, protein: p.protein }));
  if (!d.phases.length) d.phases = emptyDraft(today).phases;
  d.deload = { on: (json.deloads || []).length > 0, every: json.deloadEvery || 4 };
  d.diet = { on: d.phases.some((p) => p.kcal > 0) };
  d.targetWeight = json.targetWeight || ''; d.rules = [].concat(json.trainingRules || []).join('\n');
  const w1 = (json.workouts && (json.workouts[1] || Object.values(json.workouts)[0])) || {};
  for (const w of WEEKDAYS) { const wk = (json.week || {})[w] || {}, list = w1[w] || [];
    d.days[w] = { name: list.length ? wk.main || '' : '', ...((json.cool || {})[w] ? { cool: json.cool[w] } : {}), exercises: list.map((x) => ({ name: ((json.cat || {})[x.key] || [x.key])[0], sets: x.sets, a: x.a, b: x.b, rest: x.rest, kind: ((json.cat || {})[x.key] || [])[1] })) }; }
  return d;
}
// the phases as Diet's programme menu wants them (docs: features/diet/README.md): dates from the built plan, calories and protein from the draft
export const dietProgramme = (plan, name) => ({ id: 'training-programme', name, link: { app: 'training', id: 'plan' }, phases: plan.phases.map((p) => ({ id: 'ph' + p.n, name: p.name, from: p.start, to: p.end, kcal: p.kcal, protein: p.protein })) });
