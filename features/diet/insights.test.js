import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCards, needsOf } from './insights.js';

const T = '2026-12-17', day = (n, g) => ({ date: '2026-12-' + String(10 + n), g });
test('D4 protein: short days give advice, enough days say it looks good, too few days say what is needed', () => {
  const low = { protein: { target: 120, days: [0, 1, 2, 3, 4].map((n) => day(n, 60)) } }, ok = { protein: { target: 120, days: [0, 1, 2, 3, 4].map((n) => day(n, 118)) } };
  assert.equal(buildCards(low, T).find((c) => c.id === 'D4').headline, 'Try for a bit more protein.');
  assert.equal(buildCards(ok, T).find((c) => c.id === 'D4').headline, 'Your protein looks good.');
  const few = { protein: { target: 120, days: [day(0, 100)] } }; assert.equal(buildCards(few, T).some((c) => c.id === 'D4'), false); assert.ok(needsOf(few, T).some((n) => n.id === 'D4'));
});
test('D5 water: shows from the Water days and carries no button without a water port, and "Add 250 ml" with one', () => {
  const w = { water: { days: [0, 1, 2, 3, 4].map((n) => ({ date: '2026-12-' + (10 + n), ml: 2100, goalMl: 2000 })) } }, c = buildCards(w, T).find((x) => x.id === 'D5');
  assert.ok(c); assert.equal(c.action, null); assert.equal(c.headline, 'Water is going well.');
  const withPort = buildCards(w, T, { water: true }).find((x) => x.id === 'D5'); assert.equal(withPort.action.id, 'water.add'); assert.equal(withPort.action.params.ml, 250);
});
