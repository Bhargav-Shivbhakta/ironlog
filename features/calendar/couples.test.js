// Rating gap 8 (2026-12-24): the couples view, Day as two columns side by side. A shared event sits in both, each person's own in theirs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hourGrid, coupleCols } from './grid.js';

const it = (id, title, who, t) => ({ id, ref: id, title, who, t, dur: 60, src: 'event', date: '2026-12-14' });
const items = [it('a', 'Dentist', 'me', 600), it('b', 'Gym', 'partner', 1080), it('c', 'Dinner out', 'both', 1170), { ...it('d', 'Birthday', 'both', null) }];
const V = { day: () => items, settings: { window: undefined, filters: { show: {} } }, nowMin: 700, today: '2026-12-14', sel: '2026-12-14', partnerName: 'Sam', E: { mayChange: () => true, byId: () => ({}) } };
test('couples view: two columns named You and Sam; shared things in both, each one\'s own in theirs', () => {
  const h = hourGrid(V, ['2026-12-14'], { split: coupleCols(V) }), cols = h.split(/class="tg-col[ "]/).slice(1);
  assert.equal(cols.length, 2); assert.match(h, /tg-who"><b>You<\/b>/); assert.match(h, /tg-who"><b>Sam<\/b>/);
  assert.match(cols[0], /Dentist/); assert.doesNotMatch(cols[0], /Gym/); assert.match(cols[0], /Dinner out/);
  assert.match(cols[1], /Gym/); assert.doesNotMatch(cols[1], /Dentist/); assert.match(cols[1], /Dinner out/);
  assert.match(cols[0], /data-date="2026-12-14"/, 'the columns keep the real day, so drag and add use it');
  assert.equal((h.match(/class="tg-now"/g) || []).length, 2, 'the now-line in both');
});
test('without split: one column, as before', () => { assert.equal(hourGrid(V, ['2026-12-14']).split(/class="tg-col[ "]/).length - 1, 1); });
