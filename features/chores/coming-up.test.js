// Coming up (CEO 2026-12-25): the chores due in the next four days under today's list, each a fit row that opens its chore; nothing due today or resting repeats.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comingUp, bodyL } from './widget-views-core.js';

const r = (id, nd, o = {}) => ({ id, name: 'Chore ' + id, room: 'Kitchen', minutes: 10, nd, status: 'ok', ...o });
const m = (all, mine = []) => ({ b: { today: '2026-12-21', all, mine, others: [] } });
test('the next four days, soonest first, tomorrow named; today, resting and later ones left out', () => {
  const h = comingUp(m([r('a', '2026-12-23'), r('b', '2026-12-22'), r('c', '2026-12-26'), r('d', '2026-12-24', { status: 'resting' }), r('e', '2026-12-21'), r('f', '2026-12-22')], [r('f', '2026-12-22')]));
  assert.match(h, /class="ch-up-h fitrow">Coming up/); assert.deepEqual([...h.matchAll(/data-act="c.open\|(\w)"/g)].map((x) => x[1]), ['b', 'a']);
  assert.match(h, /Tomorrow · Kitchen · 10 min/); assert.match(h, /Wednesday · Kitchen/); assert.match(h, /class="wl ch-up fitrow"/);
  assert.equal(comingUp(m([r('e', '2026-12-21')])), '', 'nothing coming: no heading');
});
