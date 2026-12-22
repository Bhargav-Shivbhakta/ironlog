import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localPlan, weighted } from './cards.js';

test('the phone plan puts the most important tasks into the free time after now', () => {
  const t = (id, more) => ({ id, title: id, ...more });
  const rows = localPlan([t('low'), t('high', { priority: 3, est: 60 }), t('timed', { dueTime: '10:00' }), t('long', { est: 600 })], [{ start: 540, end: 660 }], 550);
  assert.deepEqual(rows, [{ id: 'high', title: 'high', start: '09:15' }, { id: 'low', title: 'low', start: '10:15' }]);
  assert.deepEqual(localPlan([t('a')], [{ start: 0, end: 60 }], 600), []);
});

test('surprise me picks by weight', () => {
  const pool = [{ key: 'a', weight: 1 }, { key: 'b', weight: 3 }];
  assert.equal(weighted(pool, () => 0).key, 'a');
  assert.equal(weighted(pool, () => 0.5).key, 'b');
  assert.equal(weighted([], () => 0.5), null);
});
