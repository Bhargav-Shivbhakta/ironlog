// Launch A8 (2026-12-26, Grocery failed twice on GitHub: a double tap on an add chip put eggs, milk and oats on the list three times).
// One tap, one change: the same add while it saves, or again within ONCE_MS, is ignored; another item goes through; later it goes through again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDevGrocery } from './dev.js';
import { ONCE_MS } from './model.js';

const DAY = '2026-12-17', lines = (m, pid) => m.D.items.filter((x) => x.pid === pid).length, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
test('a double (and triple) tap on an add chip adds the product once', async () => {
  const { model: m } = await createDevGrocery({ today: () => DAY }); await m.load();
  const pid = m.D.products.find((p) => !m.D.items.some((x) => x.pid === p.id)).id, add = () => m.A.addProduct(pid, 1, { force: true });
  const rs = await Promise.all([add(), add(), add()]);
  assert.equal(lines(m, pid), 1, 'one line'); assert.equal(rs.filter(Boolean).length, 1, 'one toast');
  assert.equal(await add(), null, 'a bounce right after is ignored too'); assert.equal(lines(m, pid), 1);
});
test('another product in the same moment goes through; the same one after the window does too', async () => {
  const d = await createDevGrocery({ today: () => DAY }), m = d.model; await m.load(); let writes = 0; const add0 = d.engine.addLine; d.engine.addLine = (...x) => { writes++; return add0(...x); };
  const [a, b] = m.D.products.filter((p) => !m.D.items.some((x) => x.pid === p.id)).map((p) => p.id);
  // (results, not line counts: the test harness engine makes line ids from a frozen clock and rand 0.5, so its custom lines share one id)
  assert.ok((await m.A.addProduct(a, 1, { force: true })).msg); assert.ok((await m.A.addProduct(b, 1, { force: true })).msg, 'another product right after goes through');
  const two = await Promise.all([m.A.addNew('Saffron'), m.A.addNew('Saffron')]); assert.equal(two.filter(Boolean).length, 1, 'typed add: once'); assert.equal(writes, 3, 'two products and one Saffron reach the engine');
  await sleep(ONCE_MS + 50); const r = await m.A.addNew('Saffron'); assert.ok(r && r.msg && !r.error, 'a later add is a new tap, so it is not ignored'); assert.equal(writes, 4);
});
test('a double tap on a tick ticks once (it does not tick and untick)', async () => {
  const { model: m } = await createDevGrocery({ today: () => DAY }); await m.load(); const x = m.D.items[0];
  await Promise.all([m.A.tick(x.id), m.A.tick(x.id)]); assert.equal(m.D.cur.stats.bought, 1);
});
