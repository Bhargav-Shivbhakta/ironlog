// circle.js: the part that first-paint code needs, kept in its own file so a first paint does not carry the rest of the module (the original re-exports it).
export async function assignedFor(store, date) {
  const r = await store.get({ kind: 'trainingPlan', id: 'assigned' }).catch(() => null), d = r && r.byDate && r.byDate[date];
  return d && d.exercises && d.exercises.length ? d : null;
}
export const asPlanEntries = (a, date) => a.exercises.map((e, i) => ({ id: 'as-' + date + '-' + i, name: e.name, sets: e.sets, repMin: e.a, repMax: e.b, rest: e.rest, custom: true }));

