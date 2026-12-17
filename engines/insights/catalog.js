// The list of things a person can pick in the custom builder (analytics-ten.md §9 step 1). Each is a tracked series of {key: date, value}.
// grain: how the series is stored ('day' or 'week'); agg: how days become a week; derive 'change': the week-to-week change of a level (strength).
// advice: what to say when MORE of it goes with more of the other thing (`high`) or with less (`low`).
export const CATALOG = {
  protein: { id: 'protein', app: 'diet', label: 'Protein', short: 'protein', topic: 'protein', col: 'Protein a day', unit: ' g', grain: 'day', agg: 'mean', kinds: ['diary'],
    advice: { high: { headline: 'Try eating more protein.', action: { id: 'diet.addProteinSnack', label: 'Add a protein snack' } } } },
  calories: { id: 'calories', app: 'diet', label: 'Food eaten', short: 'food', topic: 'food', col: 'Food a day', unit: ' kcal', grain: 'day', agg: 'mean', kinds: ['diary'], advice: {} },
  water: { id: 'water', app: 'diet', label: 'Water', short: 'water', topic: 'water', col: 'Water a day', unit: ' ml', grain: 'day', agg: 'mean', kinds: ['water'],
    advice: { high: { headline: 'Try drinking a bit more.', action: { id: 'diet.addWater', label: 'Add 250 ml' } } } },
  sleep: { id: 'sleep', app: 'clock', label: 'Sleep', short: 'sleep', topic: 'sleep', col: 'Sleep a night', unit: ' h', grain: 'day', agg: 'mean', kinds: ['checkins'],
    advice: { high: { headline: 'Try an earlier night.', action: { id: 'schedule.earlyNight', label: 'Plan an early night' } } } },
  squat: { id: 'squat', app: 'training', label: 'Squat strength', short: 'squat', topic: 'lifting', col: 'Squat gain', unit: ' kg', grain: 'week', agg: 'mean', derive: 'change', kinds: ['workouts'],
    from: (d) => d.e1rm && d.e1rm.weekly, advice: {} },
  volume: { id: 'volume', app: 'training', label: 'Weekly lifting', short: 'lifting', topic: 'lifting', col: 'Lifted a week', unit: ' kg', grain: 'day', agg: 'sum', kinds: ['workouts'], advice: {} },
  sessions: { id: 'sessions', app: 'training', label: 'Sessions', short: 'sessions', topic: 'training', col: 'Sessions a week', unit: '', grain: 'day', agg: 'sum', kinds: ['workouts'], advice: {} },
  focus: { id: 'focus', app: 'clock', label: 'Focus time', short: 'focus', topic: 'focus', col: 'Focus a week', unit: ' h', grain: 'day', agg: 'sum', kinds: ['focusSessions'], advice: {} },
  eatingOut: { id: 'eatingOut', app: 'budget', label: 'Eating out', short: 'eating out', topic: 'eating out', col: 'Eating out a week', unit: '', grain: 'day', agg: 'sum', kinds: ['transactions'], advice: {} },
  skinRoutine: { id: 'skinRoutine', app: 'skin', label: 'Skin routine kept', short: 'skin routine', topic: 'skin', col: 'Routine a week', unit: '', grain: 'day', agg: 'sum', kinds: ['skinDone'], advice: {} },
};
