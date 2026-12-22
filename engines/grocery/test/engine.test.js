import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeGrocery } from './harness.js';

test('a week appears from the cycle once, with fixed ids', async () => {
  const { g } = await makeGrocery(); const a = await g.ensureWeek(1), b = await g.ensureWeek(1);
  assert.equal(a.lines.length, 4); assert.equal(b.lines.length, 4); assert.deepEqual(a.lines.map((l) => l.id), b.lines.map((l) => l.id));
});
test('tick buys: stock goes up by the package, a move record sits beside it, Undo puts it back', async () => {
  const { g, store, events } = await makeGrocery(); const { lines } = await g.ensureWeek(1), eggs = lines.find((l) => l.productId === 'p-eggs');
  const r = await g.tick(eggs.id); assert.match(r.msg, /Bought eggs/);
  const pantry = await g.pantryMap(); assert.equal(pantry['p-eggs'].onHand, 12); assert.equal(pantry['p-eggs'].status, 'full');
  assert.ok(pantry['p-eggs'].expiry, 'a default use-by date'); const mv = await store.get({ kind: 'pantryMoves', id: eggs.id + '_p-eggs' }); assert.equal(mv.delta, 12);
  assert.ok(events.some((e) => e[0] === 'shop.lineBought')); assert.ok(events.some((e) => e[0] === 'pantry.moved'));
  await g.undo(); const p2 = await g.pantryMap(); assert.equal((p2['p-eggs'] || {}).onHand || 0, 0); assert.equal((await g.line(eggs.id)).purchasedQty, 0);
});
test('un-tick takes the stock back out; removing a bought line does too', async () => {
  const { g } = await makeGrocery(); const { lines } = await g.ensureWeek(1), milk = lines.find((l) => l.productId === 'p-milk');
  await g.tick(milk.id); assert.equal((await g.pantryMap())['p-milk'].onHand, 2); await g.tick(milk.id); assert.equal((await g.pantryMap())['p-milk'].onHand, 0);
  await g.tick(milk.id); await g.removeLine(milk.id); assert.equal((await g.pantryMap())['p-milk'].onHand, 0); assert.equal(await g.line(milk.id), null);
});
test('a double tap ticks once: stock goes up once, one Undo puts it all back; finishing twice is one trip', async () => {
  const { g, events } = await makeGrocery(); const { lines } = await g.ensureWeek(1), eggs = lines.find((l) => l.productId === 'p-eggs');
  await Promise.all([g.tick(eggs.id), g.tick(eggs.id)]); assert.equal((await g.pantryMap())['p-eggs'].onHand, 12);
  await g.undo(); assert.equal(((await g.pantryMap())['p-eggs'] || {}).onHand || 0, 0);
  for (const l of await g.linesOf(1)) await g.tick(l.id);
  await Promise.all([g.finishTrip(1), g.finishTrip(1)]); assert.equal(events.filter((e) => e[0] === 'shop.weekCompleted').length, 1);
});
test('two phones tick two lines at once: both ticks survive', async () => {
  const a = await makeGrocery(), { createMemoryBackend } = await import('../../../data/store/memory-backend.js'); const { createStore } = await import('../../../data/store/store.js'); const { createGrocery } = await import('../engine.js');
  const b2 = createStore({ backend: createMemoryBackend({ server: a.server }), bus: null, ids: () => 'b' + Math.random() }); b2.plug({ session: () => ({ uid: 'sam', hid: 'home' }), permit: () => false });
  const gb = createGrocery({ store: b2, bus: null, today: () => '2026-12-17', now: () => 1 });
  const { lines } = await a.g.ensureWeek(1); const x = lines[0], y = lines[1];
  await Promise.all([a.g.tick(x.id), gb.tick(y.id)]);
  assert.equal((await a.g.line(x.id)).purchasedQty, x.plannedQty); assert.equal((await a.g.line(y.id)).purchasedQty, y.plannedQty);
});
test('finish trip with leftovers asks; rollover moves them; the trip is in History; next week is active', async () => {
  const { g, events } = await makeGrocery(); const { lines } = await g.ensureWeek(1); await g.tick(lines[0].id);
  const r = await g.finishTrip(1); assert.ok(r.needsReview); assert.equal(r.remainder.length, 3);
  const dec = r.remainder.map((x, i) => ({ id: x.id, move: i === 0, qty: 1, to: 2 })); const done = await g.rollover(1, dec, true);
  assert.match(done.msg, /completed/); const h = await g.history(); assert.equal(h.length, 1); assert.equal(h[0].moved.length, 1);
  assert.equal(await g.activeWeek(), 2); assert.ok(events.some((e) => e[0] === 'shop.weekCompleted'));
  const w2 = await g.linesOf(2); assert.ok(w2.some((l) => l.source === 'rollover'));
  await g.undo(); assert.equal((await g.history()).length, 0);
});
test('predicted needs and low stock add lines once', async () => {
  const { g } = await makeGrocery(); await g.assumeFull('p-bread'); await g.editPantry('p-bread', 'onHand', 0.1); const low = await g.lowStock(); assert.deepEqual(low.map((p) => p.id), ['p-bread']);
  const a = await g.addLow(); assert.equal(a.count, 1); const b = await g.addLow(); assert.equal(b.count, 0);
});
test('Diet eats: use is idempotent by event id', async () => {
  const { g } = await makeGrocery(); await g.assumeFull('p-rice');
  await g.use({ productId: 'p-rice', qty: 0.5, reason: 'meal', sourceKind: 'diary', sourceId: 'd1' }); await g.use({ productId: 'p-rice', qty: 0.5, reason: 'meal', sourceKind: 'diary', sourceId: 'd1' });
  assert.equal((await g.pantryMap())['p-rice'].onHand, 1.5);
});
test('the Diet adapter reads the one pantry and writes use back as moves', async () => {
  const { g } = await makeGrocery(); await g.assumeFull('p-rice'); const inv = g.dietInventory(() => 'x1'), s = await inv.read();
  assert.equal(s.inventory['p-rice'].onHand, 2); s.inventory['p-rice'].onHand = 1.2; await inv.write(s); assert.equal((await g.pantryMap())['p-rice'].onHand, 1.2);
});
test('legacy import: both old copies become one record per product, conflicts listed', async () => {
  const { g } = await makeGrocery({ seed: false });
  const modern = { startDate: '2026-12-12', activeWeek: 1, budget: 90, products: [{ id: 'a', name: 'A', store: 'S', price: 1 }], inventory: { a: { onHand: 2 } }, weeks: { 1: { completed: false, items: [{ id: 'l1', productId: 'a', plannedQty: 1, purchasedQty: 1, unitPrice: 1, actualPrice: 1, carriedQty: 0, dismissedQty: 0, source: 'schedule' }] } }, history: [], purchaseLog: [{ key: '1:l1', date: '2026-12-13' }], stockLog: [] };
  const r = await g.importLegacy(modern, { a: { onHand: 5 }, b: { onHand: 1 } }, {}); assert.deepEqual(r.conflicts, ['a']);
  assert.equal((await g.pantryMap()).a.onHand, 2); assert.equal((await g.products()).length, 1); assert.equal((await g.line('l1')).boughtAt, '2026-12-13'); assert.equal((await g.settings()).weeklyBudget, 90);
});
test('typing: "milk, eggs 2" makes two lines matched to the catalogue', async () => {
  const { g } = await makeGrocery(); const r = await g.addText('oat milk, eggs 2, two onions'); assert.equal(r.lines.length, 3);
  assert.equal(r.lines[1].plannedQty, 2); assert.equal(r.lines[1].productId, 'p-eggs'); assert.equal(r.lines[2].name, 'Onions'); assert.equal(r.lines[2].plannedQty, 2);
});
