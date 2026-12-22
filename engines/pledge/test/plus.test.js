import test from 'node:test';
import assert from 'node:assert/strict';
import { progress, levelFor, ticksFor } from '../game.js';
import { strength, heatmap, history } from '../charts.js';
import { PROGRAMMES, state, stepFields } from '../programmes.js';
import { externalFacts, githubDays } from '../external.js';
import { evaluate } from '../sources.js';

const days = (...d) => Object.fromEntries(d.map((x) => [x, 1]));
test('levels and badges count the ticks; a miss takes nothing away', () => {
  assert.equal(levelFor(0), 1); assert.equal(levelFor(8), 2); assert.equal(ticksFor(3), 32);
  const g = progress([{ log: days('2026-12-01', '2026-12-02', '2026-12-05'), streak: 1, status: 'active', active: true }]);
  assert.equal(g.ticks, 3); assert.equal(g.comebacks, 1); assert.deepEqual(g.badges.filter((b) => b.earned).map((b) => b.id), ['first', 'back']); assert.equal(progress([]).level, 1);
});
test('strength dips on a miss, the calendar and the history count days', () => {
  const s = strength({ start: '2026-12-01', today: '2026-12-04', log: days('2026-12-01', '2026-12-02', '2026-12-04') }).map((x) => x.value);
  assert.ok(s[1] > s[0] && s[2] <= s[1] && s[2] > 0 && s[3] > s[2]);
  const h = heatmap({ start: '2026-12-01', today: '2026-12-22', log: days('2026-12-21'), weeks: 4 }); assert.equal(h.length, 4); assert.equal(h.flat().filter((c) => c.state === 'on').length, 1); assert.equal(h[3][0].date, '2026-12-21');
  assert.deepEqual(history({ today: '2027-01-05', log: days('2026-12-31', '2027-01-04'), by: 'month', n: 2 }), [{ key: '2026-12', count: 1 }, { key: '2027-01', count: 1 }]);
  assert.equal(history({ today: '2026-12-22', log: days('2026-12-21', '2026-12-22'), by: 'week', n: 3 })[2].count, 2);
});
test('programmes offer the next step only when the one before is kept', () => {
  assert.equal(stepFields('move', 0).src.min, 5000); assert.equal(stepFields('nope', 0), null); assert.ok(PROGRAMMES.every((p) => p.steps.length === 3));
  const at = (list) => state(list).find((p) => p.id === 'move');
  assert.equal(at([]).next, 0); assert.equal(at([{ programme: { id: 'move', step: 0 }, status: 'active' }]).next, null); assert.equal(at([{ programme: { id: 'move', step: 0 }, status: 'earned' }]).next, 1);
});
test('outside sources: off means no reading; GitHub days count; errors are plain', async () => {
  let n = 0; const fetchFn = async () => { n++; return { ok: true, status: 200, json: async () => [{ type: 'PushEvent', created_at: '2026-12-21T23:30:00Z' }, { type: 'WatchEvent', created_at: '2026-12-20T10:00:00Z' }] }; };
  assert.deepEqual(await externalFacts(new Set(['github']), {}, { fetchFn }), {}); assert.equal(n, 0);
  assert.deepEqual(await externalFacts(new Set(['github']), { github: true, githubUser: 'example' }, { fetchFn, zone: 'Asia/Tokyo' }), { github: ['2026-12-22'] });
  assert.equal((await githubDays('bad name')).error, 'user'); assert.equal((await githubDays('x', { fetchFn: async () => ({ ok: false, status: 404 }) })).error, 'user');
  assert.deepEqual([...evaluate({ type: 'github' }, { github: ['2026-12-22', '2026-01-01'] }, { start: '2026-12-01', today: '2026-12-22' }).dates], ['2026-12-22']);
});
