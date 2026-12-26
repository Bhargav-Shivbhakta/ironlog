// Ready programmes (training-ten #12): general templates any user can start from, built from movement slots, so every programme has the same structure and
// every exercise is in the exercise library (features/training/library/exercises.json, free-exercise-db) with equipment the person has.
// They are general training templates, not medical or coaching advice. Status: written by us, NOT yet reviewed by a qualified coach (training-ten §5 asks for that).
// readyProgrammes() lists them; readyDraft(id, today) gives the draft that features/training/programme.js (validate, buildProgramme) turns into the plan the engine reads.

import { weekday } from '../time/civil.js';

// equipment sets, the same as features/training/library.js PRESETS (gym = anything)
export const KITS = { gym: 'Gym', home: 'Dumbbells and bands', none: 'No equipment' };
// slot -> [exercise name, library equipment] per kit; null = the slot is left out with that kit
const SLOTS = {
  squat: { gym: ['Barbell Squat', 'barbell'], home: ['Goblet Squat', 'kettlebells'], none: ['Bodyweight Squat', 'body only'] },
  hinge: { gym: ['Romanian Deadlift', 'barbell'], home: ['Stiff-Legged Dumbbell Deadlift', 'dumbbell'], none: ['Single Leg Glute Bridge', 'body only'] },
  dead: { gym: ['Barbell Deadlift', 'barbell'], home: ['Kettlebell One-Legged Deadlift', 'kettlebells'], none: ['Single Leg Glute Bridge', 'body only'] },
  press: { gym: ['Barbell Bench Press - Medium Grip', 'barbell'], home: ['Dumbbell Bench Press', 'dumbbell'], none: ['Pushups', 'body only'] },
  incline: { gym: ['Barbell Incline Bench Press - Medium Grip', 'barbell'], home: ['Incline Dumbbell Press', 'dumbbell'], none: ['Push Up to Side Plank', 'body only'] },
  overhead: { gym: ['Standing Military Press', 'barbell'], home: ['Dumbbell Shoulder Press', 'dumbbell'], none: ['Push Up to Side Plank', 'body only'] },
  row: { gym: ['Bent Over Barbell Row', 'barbell'], home: ['One-Arm Dumbbell Row', 'dumbbell'], none: ['Superman', 'body only'] },
  pulldown: { gym: ['Wide-Grip Lat Pulldown', 'cable'], home: ['Chin-Up', 'body only'], none: ['Chin-Up', 'body only'] },
  lunge: { gym: ['Dumbbell Lunges', 'dumbbell'], home: ['Dumbbell Lunges', 'dumbbell'], none: ['Bodyweight Walking Lunge', 'body only'] },
  legs2: { gym: ['Leg Press', 'machine'], home: ['Split Squats', 'body only'], none: ['Split Squats', 'body only'] },
  curl: { gym: ['Lying Leg Curls', 'machine'], home: ['Ball Leg Curl', 'exercise ball'], none: ['Single Leg Glute Bridge', 'body only'] },
  glute: { gym: ['Barbell Hip Thrust', 'barbell'], home: ['Single Leg Glute Bridge', 'body only'], none: ['Butt Lift (Bridge)', 'body only'] },
  calf: { gym: ['Standing Calf Raises', 'machine'], home: ['Calf Raise On A Dumbbell', 'dumbbell'], none: null },
  biceps: { gym: ['Barbell Curl', 'barbell'], home: ['Dumbbell Bicep Curl', 'dumbbell'], none: null },
  biceps2: { gym: ['Hammer Curls', 'dumbbell'], home: ['Hammer Curls', 'dumbbell'], none: null },
  triceps: { gym: ['Triceps Pushdown', 'cable'], home: ['Tricep Dumbbell Kickback', 'dumbbell'], none: ['Bench Dips', 'body only'] },
  triceps2: { gym: ['Lying Triceps Press', 'e-z curl bar'], home: ['Band Skull Crusher', 'bands'], none: null },
  raise: { gym: ['Side Lateral Raise', 'dumbbell'], home: ['Side Lateral Raise', 'dumbbell'], none: null },
  rear: { gym: ['Face Pull', 'cable'], home: ['Band Pull Apart', 'bands'], none: ['Superman', 'body only'] },
  fly: { gym: ['Dumbbell Flyes', 'dumbbell'], home: ['Dumbbell Flyes', 'dumbbell'], none: null },
  core: { gym: ['Hanging Leg Raise', 'body only'], home: ['Plank', 'body only'], none: ['Plank', 'body only'] },
  core2: { gym: ['Plank', 'body only'], home: ['Crunches', 'body only'], none: ['Crunches', 'body only'] },
};
const MAIN = new Set(['squat', 'hinge', 'dead', 'press', 'incline', 'overhead', 'row', 'pulldown']);
// sets x reps and rest (s) per goal, for main lifts and for the rest
export const GOALS = { strength: { name: 'Strength', main: [4, 4, 6, 150], acc: [3, 8, 10, 90] }, muscle: { name: 'Muscle', main: [3, 8, 12, 90], acc: [3, 10, 15, 60] }, fit: { name: 'General fitness', main: [3, 10, 15, 60], acc: [2, 12, 15, 45] } };
const D = { A: { name: 'Full body A', s: ['squat', 'press', 'row', 'core'] }, B: { name: 'Full body B', s: ['hinge', 'overhead', 'pulldown', 'lunge', 'core2'] }, C: { name: 'Full body C', s: ['legs2', 'incline', 'row', 'glute', 'core'] },
  S1: { name: 'Strength A', s: ['squat', 'press', 'row'] }, S2: { name: 'Strength B', s: ['squat', 'overhead', 'dead'] },
  UA: { name: 'Upper A', s: ['press', 'row', 'overhead', 'pulldown', 'biceps', 'triceps'] }, LA: { name: 'Lower A', s: ['squat', 'curl', 'legs2', 'calf', 'core'] },
  UB: { name: 'Upper B', s: ['incline', 'pulldown', 'raise', 'row', 'triceps2', 'biceps2'] }, LB: { name: 'Lower B', s: ['hinge', 'lunge', 'glute', 'calf', 'core2'] },
  PU: { name: 'Push', s: ['press', 'overhead', 'incline', 'raise', 'triceps'] }, PL: { name: 'Pull', s: ['pulldown', 'row', 'rear', 'biceps', 'biceps2'] }, LG: { name: 'Legs', s: ['squat', 'hinge', 'lunge', 'calf', 'core'] },
  CH: { name: 'Chest', s: ['press', 'incline', 'fly', 'triceps'] }, BK: { name: 'Back', s: ['pulldown', 'row', 'rear', 'biceps'] }, LE: { name: 'Legs', s: ['squat', 'curl', 'legs2', 'calf'] },
  SH: { name: 'Shoulders', s: ['overhead', 'raise', 'rear', 'core'] }, AR: { name: 'Arms', s: ['biceps', 'triceps', 'biceps2', 'triceps2', 'core2'] } };
// split -> name, level, weekday -> day template
const SPLITS = {
  full2: { name: 'Full body, 2 days', level: 'Beginner', days: { Monday: 'A', Thursday: 'B' } },
  full3: { name: 'Full body, 3 days', level: 'Beginner', days: { Monday: 'A', Wednesday: 'B', Friday: 'C' } },
  strength3: { name: 'Strength basics, 3 days', level: 'Beginner', days: { Monday: 'S1', Wednesday: 'S2', Friday: 'S1' }, goals: ['strength'], kits: ['gym', 'home'] },
  upper4: { name: 'Upper and lower, 4 days', level: 'Intermediate', days: { Monday: 'UA', Tuesday: 'LA', Thursday: 'UB', Friday: 'LB' } },
  ppl3: { name: 'Push, pull, legs, 3 days', level: 'Intermediate', days: { Monday: 'PU', Wednesday: 'PL', Friday: 'LG' } },
  mix5: { name: 'Upper, lower, push, pull, legs, 5 days', level: 'Intermediate', days: { Monday: 'UA', Tuesday: 'LA', Thursday: 'PU', Friday: 'PL', Saturday: 'LG' } },
  ppl6: { name: 'Push, pull, legs, 6 days', level: 'Advanced', days: { Monday: 'PU', Tuesday: 'PL', Wednesday: 'LG', Thursday: 'PU', Friday: 'PL', Saturday: 'LG' } },
  split5: { name: 'One area a day, 5 days', level: 'Intermediate', days: { Monday: 'CH', Tuesday: 'BK', Wednesday: 'LE', Thursday: 'SH', Friday: 'AR' } },
};
const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const exOf = (slot, kit, goal) => { const x = SLOTS[slot][kit]; if (!x) return null; const [sets, a, b, rest] = GOALS[goal][MAIN.has(slot) ? 'main' : 'acc']; return { name: x[0], kind: x[1], cue: '', sets, a, b, rest }; };
// a day's exercises, each name once (two slots can give the same move with little equipment)
const dayOf = (t, kit, goal) => { const seen = new Set(); return D[t].s.map((s) => exOf(s, kit, goal)).filter((e) => e && !seen.has(e.name) && seen.add(e.name)); };
const minutes = (list) => Math.round(list.reduce((m, e) => m + e.sets * (e.rest + 45), 0) / 60 / 5) * 5;

// CEO 2026-12-22: shown as awaiting a coach's review until the CEO's reviewer has been through them; set to 'reviewed' with the reviewer's name then
export const REVIEW = 'awaiting';
let cache = null;
// every ready programme: {id, name, split, kit, goal, level, days: n, perWeek: [weekday], minutes: per session (about), summary}
export function readyProgrammes() {
  if (cache) return cache; const out = [];
  for (const [sid, sp] of Object.entries(SPLITS)) for (const kit of sp.kits || Object.keys(KITS)) for (const goal of sp.goals || Object.keys(GOALS)) {
    const days = Object.entries(sp.days).map(([w, t]) => [w, dayOf(t, kit, goal)]), mins = Math.max(...days.map(([, l]) => minutes(l)));
    out.push({ id: `${sid}-${kit}-${goal}`, name: `${sp.name} · ${GOALS[goal].name}`, split: sid, kit, goal, level: sp.level, days: days.length, perWeek: days.map(([w]) => w), minutes: mins, review: REVIEW,
      summary: `${days.length} days a week, about ${mins} min. ${KITS[kit]}. ${sp.level}.` });
  }
  return (cache = out);
}
// filter by what the person has and wants: {kit?, days?, goal?}; best fit first (same days, then fewer)
export function pickReady({ kit = null, days = null, goal = null } = {}) {
  return readyProgrammes().filter((p) => (!kit || p.kit === kit) && (!goal || p.goal === goal) && (!days || p.days <= days)).sort((a, b) => (days ? Math.abs(days - a.days) - Math.abs(days - b.days) : 0) || a.days - b.days);
}
// the draft for features/training/programme.js (same shape as emptyDraft); null for an unknown id
export function readyDraft(id, today) {
  const p = readyProgrammes().find((x) => x.id === id); if (!p) return null; const sp = SPLITS[p.split];
  return { deload: { on: true, every: 4 }, diet: { on: false }, name: p.name, start: today, ready: p.id, phases: [{ name: 'Build', weeks: 8 }, { name: 'Push on', weeks: 8 }],
    days: Object.fromEntries(WEEK.map((w) => [w, sp.days[w] ? { name: D[sp.days[w]].name, exercises: dayOf(sp.days[w], p.kit, p.goal) } : { name: '', exercises: [] }])) };
}
// The first workout (first-run setup, launch check 2026-12-26): the 3-day full-body programme for the person's kit, turned so its first day is TODAY
// (today, +2 days, +4 days), so a new user who answers "Where do you train?" has a real workout to start straight away. `starter` marks it as the
// setup's own, so running setup again may replace it, never a programme the person made or picked.
export const STARTER = 'full3';
export function starterDraft(kit, today) {
  const k = KITS[kit] ? kit : 'gym', sp = SPLITS[STARTER], order = Object.values(sp.days), wd = (weekday(today) + 6) % 7;   // 0 = Monday
  const days = Object.fromEntries(WEEK.map((w) => [w, { name: '', exercises: [] }]));
  order.forEach((t, i) => { days[WEEK[(wd + 2 * i) % 7]] = { name: D[t].name, exercises: dayOf(t, k, 'fit') }; });
  return { deload: { on: true, every: 4 }, diet: { on: false }, name: 'Full body starter', start: today, starter: k, phases: [{ name: 'Build', weeks: 8 }, { name: 'Push on', weeks: 8 }], days };
}
