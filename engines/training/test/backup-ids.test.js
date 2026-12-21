// The app's own restore (backup.js toRecords): the old settings documents land under the ids the app reads (copiers review 2, 2026-12-21).
import test from 'node:test';
import assert from 'node:assert/strict';
import { toRecords, META_IDS } from '../backup.js';
import { createRead } from '../read.js';

const mem = (recs) => ({ get: async ({ kind, id }) => recs.find((r) => r.kind === kind && r.id === id)?.data || null, query: async (kind) => recs.filter((r) => r.kind === kind).map((r) => ({ id: r.id, ...r.data })) });
test('old meta ids -> the ids the app reads, shapes unchanged; other meta docs keep meta-<id>', () => {
  assert.deepEqual(Object.keys(META_IDS).sort(), ['dietTargetsOverride', 'exerciseOrder', 'exerciseRemovals', 'exerciseUnits', 'startOverride', 'warmups']);
  for (const [old, now] of Object.entries(META_IDS)) assert.deepEqual(toRecords({ col: 'meta', id: old, data: { x: 1 } }), [{ kind: 'trainingPlan', id: now, data: { x: 1 } }]);
  assert.equal(toRecords({ col: 'meta', id: 'somethingElse', data: {} })[0].id, 'meta-somethingElse');
});
test('restored settings are what the app reads: units, warm-ups, order', async () => {
  const recs = [['exerciseUnits', { byId: { sq: 'lb' } }], ['warmups', { byDate: { '2027-01-04': { done: ['sq'] } } }], ['exerciseOrder', { byKey: { 'regular:mon': ['b', 'a'] } }]].flatMap(([id, data]) => toRecords({ col: 'meta', id, data }));
  const R = createRead({ store: mem(recs), today: () => '2027-01-05' });
  assert.deepEqual(await R.units.all(), { sq: 'lb' });
  assert.deepEqual([...(await R.warmups.done('2027-01-04'))], ['sq']);
});
