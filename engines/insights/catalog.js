// The list of things a person can pick in the custom builder (analytics-ten.md §9 step 1). Each is a tracked series of {key: date, value}.
// grain: how the series is stored ('day' or 'week'); agg: how days become a week; derive 'change': the week-to-week change of a level (strength).
// advice: what to say when MORE of it goes with more of the other thing (`high`) or with less (`low`).
export const CATALOG = {
  protein: { id: 'protein', app: 'diet', label: 'Protein', short: 'protein', topic: 'protein', col: 'Protein a day', unit: ' g', grain: 'day', agg: 'mean', kinds: ['diary'],
    advice: { high: { headline: 'Try eating more protein.', action: { id: 'diet.addProteinSnack', label: 'Add a protein snack' } } } },
  calories: { id: 'calories', app: 'diet', label: 'Food eaten', short: 'food', topic: 'food', col: 'Food a day', unit: ' kcal', grain: 'day', agg: 'mean', kinds: ['diary'], advice: {} },
  water: { id: 'water', app: 'diet', label: 'Water', short: 'water', topic: 'water', col: 'Water a day', unit: ' ml', grain: 'day', agg: 'mean', kinds: ['water'],
    advice: { high: { headline: 'Try drinking a bit more.', action: { id: 'diet.addWater', label: 'Add 250 ml' } } } },
  sleep: { id: 'sleep', from: (d) => d.sleep && d.sleep.nights && d.sleep.nights.map((n) => ({ key: n.date, value: n.hours })), app: 'clock', label: 'Sleep', short: 'sleep', topic: 'sleep', col: 'Sleep a night', unit: ' h', grain: 'day', agg: 'mean', kinds: ['checkins'],
    advice: { high: { headline: 'Try an earlier night.', action: { id: 'schedule.earlyNight', label: 'Plan an early night' } } } },
  squat: { id: 'squat', app: 'training', label: 'Squat strength', short: 'squat', topic: 'lifting', col: 'Squat gain', unit: ' kg', grain: 'week', agg: 'mean', derive: 'change', kinds: ['workouts'],
    from: (d) => d.e1rm && d.e1rm.weekly, advice: {} },
  volume: { id: 'volume', app: 'training', label: 'Weekly lifting', short: 'lifting', topic: 'lifting', col: 'Lifted a week', unit: ' kg', grain: 'day', agg: 'sum', kinds: ['workouts'], advice: {} },
  sessions: { id: 'sessions', app: 'training', label: 'Sessions', short: 'sessions', topic: 'training', col: 'Sessions a week', unit: '', grain: 'day', agg: 'sum', kinds: ['workouts'], advice: {} },
  focus: { id: 'focus', app: 'clock', label: 'Focus time', short: 'focus', topic: 'focus', col: 'Focus a week', unit: ' h', grain: 'day', agg: 'sum', kinds: ['focusSessions'], advice: {} },
  eatingOut: { id: 'eatingOut', app: 'budget', label: 'Eating out', short: 'eating out', topic: 'eating out', col: 'Eating out a week', unit: '', grain: 'day', agg: 'sum', kinds: ['transactions'], advice: {} },
  skinRoutine: { id: 'skinRoutine', app: 'skin', label: 'Skin routine kept', short: 'skin routine', topic: 'skin', col: 'Routine a week', unit: '', grain: 'day', agg: 'sum', kinds: ['skinDone'], advice: {} },
  weightChange: { id: 'weightChange', app: 'training', label: 'Weight change', short: 'weight', topic: 'weight', col: 'Weight change', unit: ' kg', grain: 'week', agg: 'mean', derive: 'change', kinds: ['checkins'],
    from: (d) => d.weighIns && d.weighIns.map((w) => ({ key: w.date, value: w.weight })), advice: {} },
  energyRating: { id: 'energyRating', app: 'training', label: 'Energy', short: 'energy', topic: 'energy', col: 'Energy rating', unit: '', grain: 'day', agg: 'mean', kinds: ['checkins'], advice: {} },
  skinFlare: { id: 'skinFlare', app: 'skin', label: 'Flare-ups', short: 'flare-up', topic: 'skin', col: 'Flare-ups', unit: '', grain: 'day', agg: 'sum', kinds: ['skinCheckins'], advice: {} },
  snacksBought: { id: 'snacksBought', app: 'grocery', label: 'Snacks bought', short: 'snacks', topic: 'snacks', col: 'Snacks a week', unit: '', grain: 'day', agg: 'sum', kinds: ['shopLines'], advice: {} },
  daysOver: { id: 'daysOver', app: 'diet', label: 'Days over target', short: 'days over target', topic: 'eating', col: 'Days over target', unit: '', grain: 'day', agg: 'sum', kinds: ['diary'], advice: {} },
  legDay: { id: 'legDay', app: 'training', label: 'Leg days', short: 'leg days', topic: 'leg days', col: 'Leg day', unit: '', grain: 'day', agg: 'sum', kinds: ['workouts'], advice: {} },
  choreEffort: { id: 'choreEffort', app: 'chores', label: 'Chore effort', short: 'chore effort', topic: 'chores', col: 'Chore effort', unit: ' min', grain: 'day', agg: 'sum', kinds: ['choreLog'], advice: {} },
  pledgeKept: { id: 'pledgeKept', app: 'pledge', label: 'Pledges kept', short: 'pledges', topic: 'pledges', col: 'Pledges kept', unit: '', grain: 'day', agg: 'sum', kinds: ['pledges'], advice: {} },
};
