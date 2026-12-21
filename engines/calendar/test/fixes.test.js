// The controls and words brought back after the review of 2026-12-21. Made-up data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './wiring.js';
import { repeatWords, parseEvent } from '../parse.js';
import { dayFrom } from '../dates.js';
import { ALERT_CHOICES, hexColor } from '../model.js';
import { linkTasks, routineItems } from '../sources.js';

const ISO = /\d{4}-\d{2}-\d{2}/;

test('a repeat can end on a day said in words', () => {
  for (const [q, until] of [['Yoga every Monday until 1 February', '2027-02-01'], ['Yoga every Monday until Feb 1, 2027', '2027-02-01'], ['Yoga every Monday till 2027-02-01', '2027-02-01']]) {
    const r = parseEvent(q, { today: '2026-12-14', nowMin: 580, people: [] });
    assert.equal(r.draft.title, 'Yoga', q); assert.equal(r.draft.repeat.until, until, q);
  }
  assert.equal(dayFrom('24 Dec', '2026-12-14'), '2026-12-24');
  assert.equal(dayFrom('30 February', '2026-12-14'), null);
  assert.match(repeatWords('Walk daily until further notice', '2026-12-14').rest, /until further notice/);
});

test('5 and 15 minute alerts are offered again; only real colours are kept', () => {
  for (const n of [0, 5, 10, 15, 30, 60, 1440]) assert.ok(ALERT_CHOICES.some(([v]) => v === n), 'alert ' + n);
  assert.equal(hexColor('#4A7CF6'), '#4A7CF6'); assert.equal(hexColor('var(--schedule)'), ''); assert.equal(hexColor('red;}'), '');
});

test('colour survives an edit; an event can sit on the partner’s calendar and move between the two', async () => {
  const E = await setup({ partner: 'sam' });
  const mine = await E.add({ title: 'Walk', date: '2026-12-15', startTime: '10:00', minutes: 30, color: '#2FA86B' });
  await E.update(mine.id, { title: 'Long walk' });
  assert.equal(E.byId(mine.id).color, '#2FA86B');
  await E.update(mine.id, { title: 'Long walk', color: null }); assert.equal(E.byId(mine.id).color, null);
  const theirs = await E.add({ title: 'Errand', date: '2026-12-15', startTime: '11:00', minutes: 30, whose: 'partner', shared: false });
  assert.ok(theirs.ok, theirs.message);
  assert.ok(E.partnerEvents().some((e) => e.title === 'Errand') && !E.events().some((e) => e.title === 'Errand'));
  // handed back to my own calendar, then Undo returns it
  const u = await E.update(theirs.id, { title: 'Errand', whose: 'me', shared: false });
  assert.ok(E.events().some((e) => e.id === u.id) && !E.partnerEvents().some((e) => e.title === 'Errand'));
  await u.undo(); assert.ok(E.partnerEvents().some((e) => e.title === 'Errand') && !E.events().some((e) => e.title === 'Errand'));
});

test('a refused write to the partner’s calendar is said plainly, not thrown', async () => {
  const E = await setup({ partner: 'sam', history: false });
  const r = await E.add({ title: 'Errand', date: '2026-12-15', startTime: '11:00', minutes: 30, whose: 'partner', shared: false });
  assert.equal(r.error, 'denied'); assert.match(r.message, /Sam/);
});

test('messages say days in words', async () => {
  const E = await setup();
  const a = await E.add({ title: 'Dentist check', date: '2026-12-15', startTime: '11:15', minutes: 30 });
  const m = await E.move(a.id, { by: 'week' }), o = await E.addOccasion({ name: 'Kim', month: 3, day: 9, categoryId: 'cat-birthday', circle: 'other' });
  for (const x of [a, m, o]) assert.doesNotMatch(x.msg, ISO, x.msg);
  assert.match(a.msg, /15 Dec, 11:15/); assert.match(o.msg, /9 Mar/);
});

test('kinds of yearly day: add one, delete one, days move and Undo brings it back', async () => {
  const E = await setup();
  const k = await E.addCategory('Memorial'), id = E.categories().find((c) => c.name === 'Memorial').id;
  assert.ok(k.msg);
  await E.addOccasion({ name: 'Kim', month: 3, day: 9, categoryId: id, circle: 'other' });
  const r = await E.removeCategory(id);
  assert.equal(r.moved, 1); assert.ok(!E.categories().some((c) => c.id === id)); assert.notEqual(E.state().occasions[0].categoryId, id);
  await r.undo(); assert.equal(E.state().occasions[0].categoryId, id);
});

test('a routine block knows the open tasks tied to it', () => {
  const items = routineItems([{ start: '07:00', end: '07:45', activity: 'Morning run' }], '2026-12-15');   // a Tuesday
  const [x] = linkTasks(items, [{ id: 't1', title: 'Plan the route', blockRefs: [{ label: 'Morning run', weekday: 'Tuesday' }] }, { id: 't2', title: 'Other day', blockRefs: [{ label: 'Morning run', weekday: 'Friday' }] }, { id: 't3', title: 'Finished', done: true, blockRefs: [{ label: 'Morning run' }] }]);
  assert.deepEqual(x.linked, [{ id: 't1', title: 'Plan the route' }]);
});
