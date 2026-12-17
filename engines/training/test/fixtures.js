// Made-up sample data for the Training engine tests. No personal values.
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const PLAN = {
  v: 1, effective: '2026-01-05', end: '2026-06-28', startWeight: 80, heightCm: 175, targetLow: 70, targetHigh: 74, targetCentral: 72,
  days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  dshort: { Monday: 'mon', Tuesday: 'tue', Wednesday: 'wed', Thursday: 'thu', Friday: 'fri', Saturday: 'sat', Sunday: 'sun' },
  phases: [
    { n: 1, name: 'Base', short: 'B', start: '2026-01-05', end: '2026-02-15', cardio: '20 min easy' },
    { n: 2, name: 'Build', short: 'U', start: '2026-02-16', end: '2026-04-12', cardio: '30 min steady' },
    { n: 3, name: 'Peak', short: 'P', start: '2026-04-13', end: '2026-06-28', cardio: '40 min steady' },
  ],
  deloads: [{ start: '2026-02-09', end: '2026-02-15', label: 'Deload', taper: false }, { start: '2026-06-22', end: '2026-06-28', label: 'Taper', taper: true }],
  rules: ['Sleep first'], mealSplit: [],
  cat: { sq: ['Back Squat', 'barbell', 'Chest up'], bp: ['Bench Press', 'barbell', 'Elbows in'], row: ['Cable Row', 'cable', 'Squeeze'], curl: ['Biceps Curl', 'dumbbell', 'No swing'], lp: ['Leg Press', 'machine', 'Full range'] },
  workouts: {
    1: { Monday: [{ key: 'sq', sets: 3, a: 8, b: 10, rest: 120 }, { key: 'bp', sets: 3, a: 8, b: 10, rest: 90 }], Wednesday: [{ key: 'row', sets: 3, a: 10, b: 12, rest: 75 }, { key: 'curl', sets: 2, a: 10, b: 12, rest: 60 }], Friday: [{ key: 'lp', sets: 4, a: 10, b: 12, rest: 90 }] },
    2: { Monday: [{ key: 'sq', sets: 4, a: 6, b: 8, rest: 150, top: [4, 6], back: [3, 8, 10], drop: 10 }, { key: 'bp', sets: 3, a: 6, b: 8, rest: 120 }], Wednesday: [{ key: 'row', sets: 4, a: 8, b: 10, rest: 90 }], Friday: [{ key: 'lp', sets: 4, a: 8, b: 10, rest: 90 }] },
    3: { Monday: [{ key: 'sq', sets: 5, a: 3, b: 5, rest: 180, top: [3, 5], back: [4, 5, 6], drop: 15 }], Wednesday: [{ key: 'bp', sets: 5, a: 3, b: 5, rest: 180 }], Friday: [{ key: 'lp', sets: 3, a: 6, b: 8, rest: 120 }] },
  },
  warm: { Monday: ['Hip circles', 'Bodyweight squat'], Wednesday: ['Band pull-apart', 'Arm swings', 'Scapular push-up'], Friday: ['Leg swings'] },
  cool: { Monday: 'Walk 5 min', Wednesday: 'Stretch chest', Friday: 'Foam roll' },
  week: {
    Monday: { main: 'Lower', cardioKind: 'Bike', purpose: { le: 1, lo: 'Learn the lifts', hi: 'Push the lifts' }, status: 'Train' },
    Tuesday: { main: 'Rest', cardio: 'Walk 30 min', purpose: 'Recover', status: 'Rest' },
    Wednesday: { main: { le: 2, lo: 'Upper', hi: 'Upper heavy' }, cardioKind: 'Row', purpose: 'Upper body', status: 'Train' },
    Thursday: { main: 'Rest', cardio: 'Off', purpose: 'Recover', status: 'Rest' },
    Friday: { main: 'Legs', cardioKind: 'Run', purpose: 'Leg volume', status: 'Train' },
    Saturday: { main: 'Long walk', cardio: 'Walk 60 min', purpose: 'Easy', status: 'Recovery' },
    Sunday: { main: 'Rest', cardio: 'Off', purpose: 'Rest', status: 'Rest' },
  },
  restDayNotes: { Tuesday: 'Walk and stretch', Sunday: 'Full rest' },
  text: { topSet: 'Top set {t1}-{t2} reps, then {bs} back-off sets of {b1}-{b2} (drop {drop}%)', deloadPlan: '{sets} sets of {a}-{b}. {note}', taperNote: 'Taper: light and fast', deloadNote: 'Deload: half the volume', coolNote: 'Cool down after cardio', cardioJoin: ' · ', deloadCardio: 'easy 15 min', deloadRestMax: 90, taperWarmItems: 1 },
  surya: {
    taper: { rounds: '2', note: 'Taper week' }, deload: { rounds: '3', note: 'Deload week' }, dflt: { rounds: '4', note: 'Normal' },
    ramp: { phase: 1, steps: [[2, 2], [4, 3], [8, 4]], max: 5, note: 'Session {n}' },
    windows: [{ phase: 2, start: '2026-03-01', end: '2026-03-14', rounds: '5', note: 'Extra rounds' }, { start: '2026-05-01', end: '2026-05-07', rounds: '6', note: 'Any phase window' }],
  },
  prep: { taper: 'Prep: taper', deload: 'Prep: deload', byPhase: { 3: 'Prep: peak' }, windows: [{ start: '2026-02-20', end: '2026-02-27', text: 'Prep: window' }], dflt: 'Prep: normal' },
  diet: { profileId: 'x' }, menus: {},
};

const NAMES = ['Back Squat', 'Bench Press', 'Leg Press', 'Cable Row', 'Biceps Curl', 'Plank', 'Leg Curl', 'Shoulder Press', 'Lateral Raise', 'Triceps Pushdown', 'Hip Thrust', 'Farmers Walk', 'Hammer Curl', 'Pull-up', 'Chest Fly', 'Dead Bug'];
export const NAME_LIST = NAMES;
const pad = (n) => String(n).padStart(2, '0');
export const keyOf = (t) => { const d = new Date(t); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };

// A made-up history: sessions on random distinct dates, exercises with a per-day id variant (same name, different id), odd gaps in the data on purpose.
export function makeHistory(seed, { sessions = 40, endDate = '2026-09-30', allowSameDay = false } = {}) {
  const r = rng(seed), out = [], used = new Set(), end = Date.parse(endDate + 'T00:00:00Z');
  for (let i = 0; i < sessions; i++) {
    let date; let tries = 0;
    do { date = keyOf(end - Math.floor(r() * 120) * 86400000); tries++; } while (!allowSameDay && used.has(date) && tries < 50);
    if (!allowSameDay && used.has(date)) continue; used.add(date);
    const nEx = 1 + Math.floor(r() * 4), exercises = [];
    for (let e = 0; e < nEx; e++) {
      const name = NAMES[Math.floor(r() * NAMES.length)] + (r() < 0.15 ? '  ' : ''), dayv = ['mon', 'thu', 'sun'][Math.floor(r() * 3)];
      const base = 20 + Math.floor(r() * 12) * 5, sets = [], nSets = Math.floor(r() * 5); // 0 sets happens
      for (let s = 0; s < nSets; s++) {
        const set = {};
        if (r() > 0.08) set.weight = r() < 0.05 ? 0 : base + Math.floor(r() * 3) * 2.5; else set.weight = null;
        if (r() > 0.08) set.reps = 3 + Math.floor(r() * 12); else set.reps = null;
        if (r() < 0.6) set.effort = Math.floor(r() * 10) + 1;
        sets.push(set);
      }
      exercises.push({ id: `${dayv}-${name.trim().toLowerCase().replace(/\s+/g, '')}`, name, sets });
    }
    out.push({ date, day: 'X', mode: 'regular', exercises });
  }
  return out;
}
