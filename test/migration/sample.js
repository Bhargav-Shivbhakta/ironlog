'use strict';
// MADE-UP sample of the OLD data shape (invented names and numbers; no real data). Two logins, Alex and Sam, and Jo,
// a household member without a login. Paths are relative to users/{uid}, as in tools/data/audit-export.js.
const j = v => ({ json: JSON.stringify(v), updatedAt: 1 });
const cfg = { hid: 'h1', time: '2027-01-10T00:00:00.000Z', people: { alex: 'uidAlex', sam: 'uidSam' }, noLogin: { jo: 'pJo' } };
function sample() {
  const docs = {};
  for (const p of ['alex', 'sam']) {
    docs['profiles/' + p] = { heightCm: 170 };
    for (const [i, day] of ['2027-01-04', '2027-01-05', '2027-01-07'].entries()) {
      docs['profiles/' + p + '/workoutLogs/' + day + ':normal:mon'] = { date: day, day: 'mon', mode: 'normal',
        exercises: [{ id: 'sq', name: 'Squat', sets: [{ weight: 40, reps: 8, effort: 7 }, { weight: 40, reps: 8, effort: 8 }] },
                    { id: 'bp', name: 'Bench', sets: [{ weight: 30, reps: 10, effort: 7 }] }],
        sessions: [{ durationSec: 3000 + i }], sessionDurationSec: 3000 + i };
      docs['profiles/' + p + '/cardioLogs/' + day] = { date: day, entries: [{ machine: 'bike', duration: 20, distance: 5 }, { machine: 'walk', duration: 15 }] };
      docs['profiles/' + p + '/dailyLogs/' + day] = { date: day, day: 'mon', weight: 70 + i, sleep: 7, steps: 5000, water: i === 2 ? 2.5 : 1, habits: { a: true }, adherence: 80 };
    }
    docs['hub-profiles/' + p[0].toUpperCase() + p.slice(1) + '/water'] = j({ goal: 2500, unit: 'ml', sips: {
      '2027-01-04': [{ id: 's1', ml: 250, at: 1 }, { id: 's2', ml: 500, at: 2 }], '2027-01-05': [{ id: 's3', ml: 300, at: 3 }] }, plans: {} });
    docs['todo-profiles/' + p[0].toUpperCase() + p.slice(1) + '/data/tasks'] = j([
      { id: 't1', title: p + ' task one', done: false }, { id: 't2', title: p + ' task two', done: true, doneAt: '2027-01-02' }]);
  }
  docs['profiles/alex/meta/dietTargetsOverride'] = { calories: 1800 };
  docs['todo-shared/tasks'] = j([{ id: 's1', title: 'Pay the invoice', done: false }, { id: 's2', title: 'Odd one', done: false, misplaced: true }]);
  docs['apps/nourish-diet-v2/data/state'] = j({
    profiles: { alex: { name: 'Alex', goals: { calories: 2000, protein: 120 } }, sam: { name: 'Sam', goals: { calories: 1700, protein: 100 } } },
    foods: [{ id: 'f1', name: 'Rice', calories: 130 }, { id: 'f2', name: 'Egg', calories: 78 }],
    recipes: [{ id: 'r1', profileId: 'alex', name: 'Rice bowl', items: [{ foodId: 'f1', qty: 100, unit: 'g' }] }, { id: 'r2', profileId: 'sam', shared: true, name: 'Pot', items: [] }],
    meals: [{ id: 'm1', profileId: 'alex', slot: 'breakfast', name: 'Eggs' }, { id: 'm2', profileId: 'sam', slot: 'lunch', name: 'Bowl' }],
    diary: [{ id: 'd1', date: '2027-01-04', profileId: 'alex', name: 'Eggs', status: 'eaten', servings: 1, nutrition: { calories: 156 } },
            { id: 'd2', date: '2027-01-04', profileId: 'sam', name: 'Bowl', status: 'eaten', servings: 2, recipeServings: 2, nutrition: { calories: 520 } },
            { id: 'd3', date: '2027-01-05', profileId: 'alex', name: 'Rice', status: 'planned', nutrition: { calories: 130 } }] });
  docs['apps/chores/data/chores'] = j([
    { id: 'c1', name: 'Bins', freqType: 'weekly', days: ['tue'], assignedTo: ['Alex', 'Jo'], rotationEnabled: true, rotationMembers: ['Alex', 'Sam', 'Jo'], rotationIndex: 1, lastCompleted: '2027-01-04' },
    { id: 'c2', name: 'Dishes', freqType: 'daily', assignedTo: ['Sam'] }]);
  docs['apps/chores/data/history'] = j([
    { id: 'h1', choreId: 'c1', date: '2027-01-04', by: 'Alex & Jo', rating: 4 },
    { id: 'h2', date: '2027-01-05', task: 'Dishes', by: 'Sam' },                      // no choreId: matched by name
    { id: 'h3', date: '2027-01-05', task: 'Mystery', by: 'Pat' }]);                   // unmatched, unknown name
  docs['apps/chores/data/people'] = j(['Alex', 'Sam', 'Jo']);
  const shared = { id: 'e1', title: 'Dinner out', date: '2027-01-08', shared: true };
  docs['schedule-profiles/Alex/data/events'] = j([shared, { id: 'e2', title: 'Dentist', date: '2027-01-09', ownerProfile: 'alex' }]);
  docs['schedule-profiles/Sam/data/events'] = j([shared, { id: 'e3', title: 'Class', date: '2027-01-09', ownerProfile: 'sam' }, { id: 'e2', title: 'Dentist (edited)', date: '2027-01-09', ownerProfile: 'alex' }]);
  return { docs };
}
module.exports = { sample, cfg };
