// Speed (rating 2026-12-23, Grocery gap 4; tools/perf/hotpaths.js): "you often buy" reads only what was bought in the last 13 weeks, never every line ever,
// whatever the cycle start is. At 5 years it was 10,840 rows (129 ms on a phone), now 920 (20 ms).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeGrocery } from './harness.js';

test('recents: the last 13 weeks of bought lines, most often first; an old purchase or an open line does not count', async () => {
  const { g, store } = await makeGrocery(), P = (await g.products()).slice(0, 3);
  const put = (id, pid, boughtAt) => store.create('shopLines', { week: 1, productId: pid, name: 'x', qty: 1, purchasedQty: boughtAt ? 1 : 0, ...(boughtAt ? { boughtAt } : {}) }, { id });
  await put('a1', P[0].id, '2026-12-10'); await put('a2', P[0].id, '2026-11-20'); await put('b1', P[1].id, '2026-12-01'); await put('c1', P[2].id, '2025-01-05'); await put('c2', P[2].id, null);
  let rows = 0; const q = store.query.bind(store); store.query = async (k, w, o) => { const r = await q(k, w, o); if (k === 'shopLines') { rows += r.length; assert.deepEqual(w, [['boughtAt', '>=', '2026-09-17']], 'an indexed window'); } return r; };
  const r = await g.recents(6); assert.deepEqual(r.map((p) => p.id), [P[0].id, P[1].id]); assert.equal(rows, 3);
});
