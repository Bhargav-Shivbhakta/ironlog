// Made-up sample data for the dev page and the tests: three people, seven pledges (the mockup's), a long-content variant. Nothing here is real.
import { addDays } from '../../engines/time/civil.js';
export const PEOPLE = [{ uid: 'alex', name: 'Alex' }, { uid: 'sam', name: 'Sam' }, { uid: 'kim', name: 'Kim' }];
const upTo = (n, skip = []) => Array.from({ length: n }, (_, i) => i).filter((i) => !skip.includes(i));
// t = how many days ago the pledge started (today is day t); ticked = day numbers kept
const LIST = [
  { id: 'sg', title: 'No sugar after 8 pm', why: 'Sleep better and wake up clear-headed.', length: 21, t: 12, misses: 2, prize: 'Movie night', ticked: upTo(12, [0]) },
  { id: 'st', title: '10-minute stretch', why: 'Less stiff after long days at the desk.', length: 30, t: 7, misses: 3, prize: 'Yoga class with Sam', ticked: upTo(7, [3]) },
  { id: 'sk', title: 'Skin routine every day', why: 'Give the new routine a fair test.', kind: 'linked', src: { type: 'skin' }, length: 14, t: 5, misses: 1, prize: 'Face mask night', ticked: upTo(6) },
  { id: 'rd', title: 'Read 20 minutes', why: 'Finish the book club book before January.', days: [1, 2, 3, 4, 5], length: 28, t: 20, misses: 2, prize: 'A new book', ticked: 'weekdays-but-17' },
  { id: 'wa', title: 'Drink 2 litres a day', why: 'Fewer afternoon headaches.', kind: 'linked', src: { type: 'watern', litres: 2 }, length: 14, t: 14, misses: 1, prize: 'Spa afternoon', ticked: upTo(14, [6]) },
  { id: 'up', title: 'Up by 7:00', why: 'Mornings for myself before work.', length: 30, t: 10, misses: 3, prize: 'Weekend brunch', ticked: [0, 1, 3, 5, 6, 8] },
  { id: 'wk', title: 'Walk 8,000 steps', why: '', kind: 'linked', src: { type: 'steps', min: 8000 }, length: 21, t: 40, misses: 2, prize: 'Concert tickets', ticked: upTo(21, [4]), claimed: true },
];
const LONG = { sg: 'Skip the sugar in every single thing I drink and eat after eight in the evening, even at parties', up: 'Be out of bed and by the window before seven, with the phone left charging in the other room' };
export const SAMPLE = LIST;
// seed(engine, store, today, {long, empty, many}) -> makes the pledges and the facts the linked ones read
export async function seedSample({ engine, store }, today, { long = false, many = 0, empty = false, extra = false } = {}) {
  if (empty) return;
  // ?extra=1: a quit pledge that counts money and time back, and a timer pledge (rating gaps 4 and 5), both made up
  if (extra) {
    const s = addDays(today, -9), log = {}; for (let i = 1; i <= 4; i++) log[addDays(today, -i)] = 1;
    await engine.add({ title: long ? 'No takeaway on weeknights, cooking at home with whatever is in the fridge instead' : 'No takeaway on weeknights', kind: 'own', quit: true, length: 30, start: s, misses: 2, slips: { [addDays(today, -7)]: 1 }, save: { money: 12.5, minutes: 40 }, prize: { name: 'A good knife' } });
    await engine.add({ title: 'Practise guitar', kind: 'own', length: 21, start: addDays(today, -4), misses: 2, timer: { min: 15 }, log, prize: { name: 'New strings' } });
  }
  for (const s of LIST) {
    const start = addDays(today, -s.t), days = s.days || [0, 1, 2, 3, 4, 5, 6], log = {};
    const idx = s.ticked === 'weekdays-but-17' ? upTo(20).filter((i) => i !== 17) : s.ticked;
    for (const i of idx) { const d = addDays(start, i); if (days.includes(new Date(d + 'T12:00:00Z').getUTCDay())) log[d] = 1; }
    if (s.kind === 'linked') await facts(store, s, start, idx);
    await engine.add({ title: long && LONG[s.id] ? LONG[s.id] : s.title, why: s.why, kind: s.kind || 'own', src: s.src || null, days, length: s.length, start, misses: s.misses, prize: { name: long ? s.prize + ' with the whole family at the big place across town' : s.prize }, log: s.kind === 'linked' && !s.claimed ? {} : log, claimed: s.claimed ? Date.parse(today + 'T09:00:00Z') : null, ...(s.id === 'sg' ? { remind: { on: true, onlyIfNotDone: true, early: true } } : {}) });
  }
  for (let i = 0; i < many; i++) await engine.add({ title: 'Extra pledge number ' + (i + 1), kind: 'own', length: 30, start: addDays(today, -3), misses: 5, prize: { name: 'Treat ' + (i + 1) }, log: { [addDays(today, -1)]: 1 } });
}
// the facts a linked pledge reads: made-up water, steps and skin days so syncLinked ticks the same days as the mockup
async function facts(store, s, start, idx) {
  for (const i of idx) { const d = addDays(start, i);
    if (s.src.type === 'watern') await store.create('water', { date: d, totalMl: 2300 }, { id: d });
    else if (s.src.type === 'steps') await store.create('checkins', { date: d, steps: 9000 }, { id: d });
    else if (s.src.type === 'skin') await store.create('skinDone', { date: d, done: true }, { id: d + ':am' });
  }
}
