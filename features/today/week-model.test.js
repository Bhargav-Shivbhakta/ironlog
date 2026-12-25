// Today's Week (week-model.js, week-view.js): every day of this week, from the apps' own items (routine blocks and busy times left out), timed things first,
// each item linked into its own app and each day into Calendar; phone shows three and "N more", the laptop everything. Made-up data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weekModel, mondayOf, hrefOf, dayHref, timeOf } from './week-model.js';
import { weekHTML, weekShell } from './week-view.js';

const items = [
  { id: 'e1', ref: 'e1', src: 'event', title: 'Team call', date: '2026-12-21', t: 840 },
  { id: 'chore:c1', ref: 'c1', src: 'chore', title: 'Laundry', date: '2026-12-21', t: null },
  { id: 'task:t1', ref: 't1', src: 'task', title: 'Pay the plumber', date: '2026-12-24', t: 360 },
  { id: 'dl:b1', ref: 'b1', src: 'deadline', title: 'Rent due', date: '2026-12-24', t: null },
  { id: 'chore:c2', ref: 'c2', src: 'chore', title: 'Change the sheets', date: '2026-12-24', t: null },
  { id: 'chore:c3', ref: 'c3', src: 'chore', title: 'Recycling', date: '2026-12-24', t: null },
  { id: 'routine:x', ref: 'x', src: 'routine', title: 'Deep work', date: '2026-12-24', t: 540 },
  { id: 'busy:1', src: 'busy', title: 'Busy', date: '2026-12-22', t: 600 },
  { id: 'e2', ref: 'e2', src: 'event', title: 'Christmas', date: '2026-12-25', t: null },
  { id: 'e3', ref: 'e3', src: 'event', title: 'Next week', date: '2026-12-28', t: 600 },
];
const meals = [{ id: 'm1', date: '2026-12-22', status: 'planned', name: 'Tofu stir-fry', slotName: 'Dinner', profileId: 'me' }, { id: 'm2', date: '2026-12-22', status: 'planned', name: 'Seeded', quick: true, profileId: 'me' }, { id: 'm3', date: '2026-12-23', status: 'eaten', name: 'Eaten', profileId: 'me' }, { id: 'm4', date: '2026-12-23', status: 'planned', name: 'Theirs', profileId: 'sam' }];

test('the week: Monday to Sunday, the apps\' items, routine and busy left out, timed first', () => {
  assert.equal(mondayOf('2026-12-24'), '2026-12-21'); assert.equal(mondayOf('2026-12-27'), '2026-12-21'); assert.equal(mondayOf('2026-12-21'), '2026-12-21');
  const W = weekModel({ items, meals, from: '2026-12-21', today: '2026-12-24', me: 'me' });
  assert.deepEqual(W.days.map((d) => d.dow + d.n), ['Mon21', 'Tue22', 'Wed23', 'Thu24', 'Fri25', 'Sat26', 'Sun27']); assert.equal(W.span, '21 to 27 December'); assert.ok(W.thisWeek);
  assert.ok(W.days[3].today); assert.deepEqual(W.days[3].items.map((x) => x.title), ['Pay the plumber', 'Rent due', 'Change the sheets', 'Recycling'], 'no routine block; the timed task first');
  assert.deepEqual(W.days[1].items.map((x) => x.title), ['Dinner: Tofu stir-fry'], 'a planned meal; no busy time, no seeded or eaten meal'); assert.deepEqual(W.days[2].items, [], 'another person\'s meal is not mine');
  assert.equal(W.count, 8); assert.equal(W.days[4].items[0].allDay, true);
  assert.equal(timeOf(W.days[0].items[0], (s) => s), '14:00'); assert.equal(timeOf(W.days[4].items[0], (s) => s), 'all day'); assert.equal(timeOf(W.days[0].items[1], (s) => s), '');
});
test('a tap on an item opens it in its app; a day opens in Calendar; an app the person does not have is left out', () => {
  assert.equal(hrefOf({ src: 'task', ref: 't1' }), '#todo?open=td.task%7Ct1'); assert.equal(hrefOf({ src: 'chore', ref: 'c1' }), '#chores?open=c.open%7Cc1');
  assert.equal(hrefOf({ src: 'event', id: 'e1@2026-12-21' }), '#calendar?open=cal.item%7Ce1%402026-12-21'); assert.equal(hrefOf({ src: 'deadline', ref: 'b1' }), '#budget'); assert.equal(dayHref('2026-12-24'), '#calendar?open=cal.day%7C2026-12-24');
  const W = weekModel({ items, meals, from: '2026-12-21', today: '2026-12-24', me: 'me', owned: (a) => a !== 'chores' && a !== 'diet' });
  assert.ok(!W.days.some((d) => d.items.some((x) => x.app === 'chores' || x.app === 'diet')));
  assert.equal(weekModel({ items, from: '2026-11-30', today: '2026-12-24' }).span, '30 November to 6 December');
});
test('the page: phone rows with three and "N more", laptop seven columns with everything, the switch on both', () => {
  const W = weekModel({ items, meals, from: '2026-12-21', today: '2026-12-24', me: 'me' }), ph = weekHTML(W), lap = weekHTML(W, { lap: true });
  assert.match(ph, /role="radiogroup" aria-label="Day or week"/); assert.match(ph, /aria-checked="true" data-act="today.view\|week"/);
  assert.match(ph, /<h1>This week<\/h1>/); assert.match(ph, /21 to 27 December · 8 things/); assert.match(ph, /1 more/); assert.doesNotMatch(lap, /more</); assert.match(lap, /tw--lap/);
  assert.equal((ph.match(/class="tw-it"/g) || []).length, 7); assert.equal((lap.match(/class="tw-it"/g) || []).length, 8);
  assert.match(ph, /aria-current="date"/); assert.match(ph, /Thursday 24, today: open in Calendar/); assert.match(ph, /Nothing planned/);
  assert.match(weekShell(), /aria-busy="true"/);
});
