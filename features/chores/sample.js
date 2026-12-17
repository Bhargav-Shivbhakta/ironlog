// Made-up sample household for the dev page and the tests: Alex (you), Sam, and (with ?people=3) Robin. Monday 14 December, 9:40.
import { addDays } from '../../engines/time/civil.js';

export const PEOPLE = ['alex', 'sam', 'robin'];
export const NAMES = { alex: 'Alex', sam: 'Sam', robin: 'Robin' };
// [id, name, room, minutes, who, days until due (negative = late, null = as needed), time, steps, supplies]
const C = [
  ['c1', 'Clean the fridge', 'Kitchen', 15, 'alex', -2, '', ['Take everything out and bin old food', 'Wipe the shelves with warm soapy water', 'Dry, then put things back'], ['Sponge', 'Dish soap', 'Cloth']],
  ['c2', 'Laundry', 'Utility', 20, 'alex', 0, '18:00', ['Sort lights and darks', 'Wash at 40°', 'Hang to dry'], ['Detergent']],
  ['c3', 'Vacuum the living room', 'Living room', 25, 'alex', 0, '', ['Clear the floor', 'Vacuum under the sofa', 'Empty the bin'], ['Vacuum bags']],
  ['c4', 'Take out recycling', 'Hall', 5, 'sam', 0, '20:00', ['Rinse jars', 'Flatten boxes'], ['Recycling bags']],
  ['c5', 'Mop the kitchen floor', 'Kitchen', 15, 'sam', 0, '', ['Sweep first', 'Mop with warm water'], ['Floor cleaner']],
  ['c6', 'Water the plants', 'Living room', 5, 'sam', 0, '', ['Check the soil first', 'Water until it drains'], []],
  ['c7', 'Wipe the kitchen counters', 'Kitchen', 5, 'alex', 0, '', ['Clear the counters', 'Spray and wipe'], ['Kitchen spray']],
  ['c8', 'Change the bed sheets', 'Bedroom', 15, 'alex', 0, '', ['Strip the bed', 'Put on fresh sheets', 'Start a wash'], ['Clean sheets']],
  ['c9', 'Clean the bathroom', 'Bathroom', 30, 'alex', 3, '', ['Toilet and sink', 'Shower and tiles', 'Mirror and floor'], ['Bathroom spray', 'Scrub brush']],
  ['c10', 'Dust the shelves', 'Living room', 10, 'sam', 4, '', ['Top to bottom'], ['Duster']],
  ['c11', 'Descale the kettle', 'Kitchen', 10, 'sam', null, '', ['Boil water with vinegar', 'Rinse twice'], ['White vinegar']],
  ['c12', 'Defrost the freezer', 'Kitchen', 40, 'alex', 13, '', ['Move food to the cool box', 'Let it melt, towel the floor', 'Wipe and switch back on'], ['Towels']],
];
// sample: {people: 2|3, long: false}; `long` makes names and rooms much longer (the long-content test)
export async function seedSample({ engine, store }, today, { long = false, robin = false, big = false } = {}) {
  const stretch = (s) => (long ? (s === 'Vacuum the living room' ? 'Wohnzimmerteppichstaubsaugerreinigungsarbeiten' : s + ' and then the very long hallway behind the second door of the north wing') : s);
  for (const [id, name, room, min, who, due, time, steps, sup] of C) {
    const f = { name: stretch(name), room: long ? room + ' with the extra long annex' : room, estimatedMinutes: min, assignedTo: [robin && id === 'c6' ? 'robin' : who], steps, suppliesList: sup, supplies: sup.join(', '), dueTime: time || null, effort: min >= 25 ? 3 : min <= 5 ? 1 : 2, notes: null };
    if (due === null) Object.assign(f, { freqType: 'asNeeded', lastCompleted: null });
    else Object.assign(f, { freqType: 'everyNDays', freqDays: 7, lastCompleted: addDays(today, due - 7) });
    await store.create('chores', f, { id });
  }
  if (big) for (let i = 1; i <= 80; i++) await store.create('chores', { name: 'Extra job number ' + i, room: 'Room ' + (i % 9), estimatedMinutes: i === 7 ? 123456 : 5 + (i % 40), assignedTo: [i % 3 === 0 ? 'sam' : 'alex'], freqType: 'everyNDays', freqDays: 7, lastCompleted: addDays(today, -7 - (i % 3)), effort: 2, notes: null }, { id: 'x' + i });
  const meDone = await engine.done('c7', { who: 'alex', when: 'now' }); void meDone;       // Alex wiped the counters at 8:40
  await engine.done('c6', { who: 'sam' });                                                 // Sam watered the plants
  await engine.later('c8', { days: 2 });                                                   // the sheets wait until Wednesday
  return true;
}
// sixteen weeks of made-up history so the fair-share view and the insight cards have something to show
export async function seedHistory({ store }, today) {
  const ops = []; let n = 0;
  for (let i = 3; i < 60; i += 2) { const who = i % 5 === 0 ? 'sam' : 'alex', cid = i % 3 ? 'c9' : 'c1', d = addDays(today, -i); ops.push({ op: 'create', kind: 'choreLog', id: 'h' + ++n, data: { choreId: cid, date: d, task: cid === 'c9' ? 'Clean the bathroom' : 'Clean the fridge', by: who === 'alex' ? 'Alex' : 'Sam', doers: [who], points: cid === 'c9' ? 3 : 2 } }); }
  await store.batch(ops);
}
