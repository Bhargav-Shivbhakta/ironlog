// What the Diet engine declares to the bus and the store (docs/architecture/05-event-bus.md 5.4 and 5.5, data/kinds.js).
// No new event types and no new kinds were needed; the adaptive proposal, the pace record and the targets are fixed-id records in `goals`.
export const manifest = Object.freeze({
  name: 'diet',
  emits: ['meal.logged', 'meal.skipped', 'recipe.saved', 'nutrition.goalsChanged'],
  listens: [],   // reads on demand (no cache), so nothing needs clearing when body.statsChanged / workout.finished / cardio.saved / checkin.saved arrive
  kinds: { reads: ['foods', 'recipes', 'meals', 'diary', 'goals', 'checkins', 'workouts', 'cardio'], writes: ['foods', 'recipes', 'meals', 'diary', 'goals'] },
  goalsIds: ['setup', 'targets', 'pace', 'proposal', 'allergies', 'prefs', 'habits', 'pin', 'menus'],
  deviceKeys: ['diet.mode'],
});
