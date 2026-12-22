import test from 'node:test'; import assert from 'node:assert/strict';
import { quickAddPage } from '../log.js';
// Review diet-confirm 2026-12-22: two logs in the same millisecond must both be kept (the id is checked against the diary).
test('two entries logged in the same millisecond get different ids and both stay', () => {
  const S = { diary: [] }, ctx = { today: '2026-01-05', now: () => 1760000000000, rand: () => 0.5 };
  const a = quickAddPage(S, 'p1', '2026-01-05', { name: 'A', calories: 100 }, ctx);
  const b = quickAddPage(S, 'p1', '2026-01-05', { name: 'B', calories: 200 }, ctx);
  assert.notEqual(a.id, b.id); assert.equal(S.diary.length, 2); assert.equal(new Set(S.diary.map((x) => x.id)).size, 2);
  assert.equal(a.id, 'd-1760000000000');           // the original's form is kept when there is no clash
});
