// Made-up sample data for the dev build and the tests (no real person's numbers). A plan whose phases surround "today" and whose
// week is laid out from today's weekday: today is a Push day, then Legs, Rest, Pull, Legs, Upper, Rest. Eight weeks of history
// with small steady gains, one missed session, check-ins for the last days, and a few cardio sessions.
import { addDays, weekday } from '../../engines/time/civil.js';
import { dayName } from '../../engines/training/index.js';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const CYCLE = ['Push day', 'Legs', 'Rest', 'Pull day', 'Legs', 'Upper body', 'Rest'];
const CAT = {
  bp: ['Bench press', 'barbell', 'Elbows in'], ohp: ['Overhead press', 'barbell', 'Ribs down'], idp: ['Incline dumbbell press', 'dumbbell', 'Slow lower'], fly: ['Cable fly', 'cable', 'Soft elbows'], tri: ['Triceps pushdown', 'cable', 'Pin elbows'],
  sq: ['Back squat', 'barbell', 'Chest up'], rdl: ['Romanian deadlift', 'barbell', 'Hips back'], lp: ['Leg press', 'machine', 'Full range'], lc: ['Leg curl', 'machine', 'Control'],
  dl: ['Deadlift', 'barbell', 'Bar close'], lat: ['Lat pulldown', 'cable', 'Chest to bar'], row: ['Seated row', 'cable', 'Squeeze'], face: ['Face pull', 'cable', 'Elbows high'], curl: ['Biceps curl', 'dumbbell', 'No swing'],
  inc: ['Incline bench press', 'barbell', 'Shoulders back'], pu: ['Pull-up', 'bodyweight', 'Full hang'], arn: ['Arnold press', 'dumbbell', 'Rotate'], crow: ['Cable row', 'cable', 'Tall chest'],
};
const BY = {
  'Push day': [['bp', 4, 6, 8, 120], ['ohp', 3, 8, 10, 90], ['idp', 3, 10, 12, 90], ['fly', 3, 12, 15, 60], ['tri', 3, 10, 12, 60]],
  Legs: [['sq', 4, 5, 8, 150], ['rdl', 3, 8, 10, 120], ['lp', 3, 10, 12, 90], ['lc', 3, 10, 12, 60]],
  'Pull day': [['dl', 3, 5, 6, 180], ['lat', 3, 8, 10, 90], ['row', 3, 10, 12, 90], ['face', 3, 12, 15, 60], ['curl', 3, 10, 12, 60]],
  'Upper body': [['inc', 4, 6, 8, 120], ['pu', 3, 6, 8, 120], ['arn', 3, 8, 10, 90], ['crow', 3, 10, 12, 90]],
};
const START = { bp: 57.5, ohp: 32.5, idp: 20, fly: 12.5, tri: 22.5, sq: 77.5, rdl: 67.5, lp: 135, lc: 37.5, dl: 107.5, lat: 52.5, row: 47.5, face: 17.5, curl: 11, inc: 47.5, pu: 0, arn: 14, crow: 42.5 };

export function samplePlan(today) {
  const w0 = weekday(today), dayOf = (k) => DAYS[(w0 + 6 + k) % 7];            // k days after today -> weekday name
  const week = {}, workouts = {}, warm = {}, cool = {};
  CYCLE.forEach((name, k) => {
    const d = dayOf(k), rest = name === 'Rest';
    week[d] = { main: name, cardio: rest ? 'Walk 30 min' : 'Treadmill 15 min', purpose: rest ? 'Recover' : name, status: rest ? 'Rest' : 'Train' };
    workouts[d] = (BY[name] || []).map(([key, sets, a, b, rest2]) => ({ key, sets, a, b, rest: rest2 }));
    if (!rest) { warm[d] = ['5 minutes easy on the bike', 'Arm circles and band pull-aparts', 'Two easy sets of the first lift']; cool[d] = 'Stretch 5 min'; }
  });
  const dshort = Object.fromEntries(DAYS.map((d) => [d, d.slice(0, 3).toLowerCase()]));
  return {
    v: 1, effective: addDays(today, -120), end: addDays(today, 200), startWeight: 80, days: DAYS, dshort, cat: CAT, week, warm, cool, restDayNotes: {},
    phases: [{ n: 1, name: 'Base', short: 'B', start: addDays(today, -120), end: addDays(today, 200), cardio: '15 min easy' }], deloads: [],
    workouts: { 1: workouts }, text: { cardioJoin: ' · ', deloadCardio: 'easy', deloadRestMax: 60, deloadPlan: '{sets} sets of {a}-{b}. {note}', deloadNote: 'Deload', taperNote: 'Taper', topSet: '' },
    surya: { dflt: { rounds: '3', note: '' } }, prep: { dflt: '' }, rules: [], mealSplit: [],
  };
}
export const sampleProfile = (today) => ({
  name: 'Alex', habits: [{ key: 'stretch', label: 'Stretch 10 minutes' }, { key: 'bed', label: 'In bed by 23:00' }, { key: 'snacks', label: 'No snacks after dinner' }], waterTarget: 2.5,
  weekSchedule: Object.fromEntries(Object.entries(samplePlan(today).week).map(([d, w]) => [d, { status: w.status }])), program: { startDate: addDays(today, -120) }, targets: { steps: 9000 },
  // lighter plan on period days (TRN-061/084): fewer sets, same days
  periodCardio: { Monday: 'Easy walk, 20 min', Tuesday: 'Easy walk, 20 min', Wednesday: 'Rest or a gentle walk', Thursday: 'Easy walk, 20 min', Friday: 'Easy walk, 20 min', Saturday: 'Gentle walk', Sunday: 'Rest' },
});

// Writes the history through the engine (so the same events and records as real use). Deterministic: a small integer hash, no clock, no random.
// Long-content variant for the overflow pass: very long exercise names (German-style compound words, ~30% longer), 12 extra exercises
// on every training day, 6-digit weights and cardio minutes.
export function longify(plan) {
  const L = 'Einarmiges Schrägbankdrücken-Hantelvariante mit kontrollierter Exzentrik und Pausenatmung: ';
  const cat = Object.fromEntries(Object.entries(plan.cat || {}).map(([k, v]) => [k, [L + v[0], v[1], v[2]]]));
  const extra = Array.from({ length: 12 }, (_, i) => { cat['z' + i] = ['Zusatzübung Nummer ' + (i + 1) + ' Überlangername', 'machine', 'cue']; return { key: 'z' + i, sets: 3, a: 8, b: 12, rest: 60 }; });
  const workouts = Object.fromEntries(Object.entries(plan.workouts || {}).map(([n, days]) => [n, Object.fromEntries(Object.entries(days).map(([d, l]) => [d, l.length ? l.concat(extra) : l]))]));
  return { ...plan, cat, workouts, week: Object.fromEntries(Object.entries(plan.week || {}).map(([d, w]) => [d, { ...w, main: w.status === 'Rest' ? w.main : 'Oberkörper-Kraftausdauertraining Schwerpunkt Schultergürtel' }])) };
}
export async function seedSample({ engine, store }, today, { long = false } = {}) {
  const plan = long ? longify(samplePlan(today)) : samplePlan(today); let missed = 0;
  await store.create('trainingPlan', { json: JSON.stringify(plan) }, { id: 'plan' });
  const CATL = long ? plan.cat : CAT; if (long) for (let i = 0; i < 12; i++) START['z' + i] = 123450 + i;
  for (let back = 1; back <= 56; back++) {
    const date = addDays(today, -back), dn = dayName(date), w = plan.week[dn]; if (!w || w.status !== 'Train') continue;
    if (back === 9 && ++missed) continue;                                         // one session missed
    const wk = Math.floor(back / 7);
    const exs = plan.workouts[1][dn].map((p) => {
      const base = START[p.key] + (p.key === 'pu' ? 0 : Math.floor((7 - wk) / 3) * 2.5), n = p.sets;
      return { id: 'n-' + plan.dshort[dn] + '-' + p.key, name: CATL[p.key][0], sets: Array.from({ length: n }, (_, i) => ({ weight: base, reps: Math.max(p.a, p.b - i - ((back + i) % 2)), effort: i === n - 1 ? 9 : 6 })) };
    });
    await engine.saveWorkout({ date, day: dn, exercises: exs });
    await engine.finishWorkout({ date, day: dn, startedAt: 1700000000000, endedAt: 1700000000000 + (48 + (back % 7)) * 60000 });
  }
  const form = (back, sleep, energy) => ({ weight: 78 + (back % 3) * 0.1, sleep, energy, knee: 2, hunger: 5, steps: 7000 + back * 100 });
  for (let back = 1; back <= 4; back++) await engine.saveCheckin(addDays(today, -back), form(back, 7 + (back % 2) * 0.5, 7), sampleProfile(today));
  for (const back of [3, 10, 17, 24]) await engine.cardio.save({ date: addDays(today, -back), machine: 'Treadmill', duration: 15, speed: 5.5, incline: 4 });
}
