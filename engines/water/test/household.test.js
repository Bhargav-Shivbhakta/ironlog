// Household total (any number of members, levels respected), AUT-017 nudge, pantry link for any product.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { createPermit } from '../../../data/sharing-levels.js';
import { createWater } from '../engine.js';
import { eveningNudge, pantryDelta } from '../index.js';
const DAY = '2026-12-14';
function mk({ uid, server, permit, members, pantry, now = { m: 600 } }) {
  const bus = createBus({ now: () => 1 }), backend = createMemoryBackend({ server, clock: () => 900 }); let n = 0, k = 0;
  const store = createStore({ backend, bus, ids: () => uid + ++n }); store.plug({ session: () => ({ uid, hid: 'h1' }), permit });
  return { w: createWater({ store, bus, today: () => DAY, nowMin: () => now.m, ids: () => uid + 's' + ++k, members, pantry }), now };
}
test('household: three other members, each at their own sharing level; the total counts only what is shared', async () => {
  const server = createMemoryServer({ clock: () => 1000 });
  for (const [u, ml] of [['bob', 1800], ['cy', 900], ['di', 2500]]) { const x = mk({ uid: u, server }); await x.w.load(); await x.w.add(ml, { plan: null }); }
  const level = { bob: 'view', cy: 'none', di: 'view' };
  const permit = createPermit({ me: () => 'ann', partnerOf: () => null, levelOf: () => 'none', circleLevelOf: (u) => level[u] || 'none' });
  const members = () => [{ uid: 'bob', name: 'Bob' }, { uid: 'cy', name: 'Cy' }, { uid: 'di', name: 'Di' }];
  const a = mk({ uid: 'ann', server, permit, members }); await a.w.load(); await a.w.add(700, { plan: null });
  const h = await a.w.household(); assert.deepEqual([h.count, h.together, h.others.map((o) => o.name)], [3, 5000, ['Bob', 'Di']], 'Cy shares nothing: not counted, not named');
  assert.deepEqual(a.w.householdNow().mine.ml, 700); level.cy = 'view'; assert.equal((await a.w.household()).together, 5900);
  const alone = mk({ uid: 'zed', server }); await alone.w.load(); assert.deepEqual([(await alone.w.household()).count, (await alone.w.household()).together], [1, 0]);
});
test('evening nudge: from 20:00, counts missed planned drinks, nothing earlier or when none missed', async () => {
  const server = createMemoryServer({ clock: () => 1000 }), x = mk({ uid: 'ann', server }); await x.w.load(); await x.w.addPlan(480, 250); await x.w.addPlan(600, 250); await x.w.addPlan(1300, 250);
  x.now.m = 1100; assert.equal(x.w.nudge(), null); x.now.m = 1230; assert.deepEqual(x.w.nudge(), { count: 2, text: '2 planned drinks missed' });
  await x.w.skip(x.w.plan()[0].id); assert.equal(x.w.nudge().text, '1 planned drink missed'); assert.equal(eveningNudge({ plans: {}, sips: {}, template: [], repeat: false }, { today: DAY, now: 1300 }), null);
});
test('pantry: only the difference is taken out of any linked product; undo and lower totals put it back; failures retry', async () => {
  assert.equal(pantryDelta({ a: 500 }, 'a', 750), 250); assert.equal(pantryDelta({ a: 500 }, 'a', 200), -300); assert.equal(pantryDelta({}, 'b', 0), 0);
  const calls = []; let fail = false; const pantry = { products: () => [{ id: 'p1', name: 'Spring water' }], apply: async (id, ml, d) => { if (fail) throw { code: 'unavailable' }; calls.push([id, ml, d]); } };
  const server = createMemoryServer({ clock: () => 1000 }), x = mk({ uid: 'ann', server, pantry }); await x.w.load();
  await x.w.add(250, { plan: null }); await x.w.syncPantryNow(); assert.deepEqual(calls, [], 'no product linked: nothing happens');
  await x.w.set({ pantryProduct: 'p1' }); await x.w.syncPantryNow(); assert.deepEqual(calls, [['p1', 250, DAY]]);
  await x.w.add(500, { plan: null }); await x.w.syncPantryNow(); assert.deepEqual(calls.at(-1), ['p1', 500, DAY]); await x.w.syncPantryNow(); assert.equal(calls.length, 2, 'idempotent');
  await x.w.undoLast(); await x.w.syncPantryNow(); assert.deepEqual(calls.at(-1), ['p1', -500, DAY], 'undo puts the water back');
  fail = true; await x.w.add(300, { plan: null }); await x.w.syncPantryNow(); assert.equal(x.w.status().pantry.ok, false); fail = false; await x.w.syncPantryNow(); assert.deepEqual(calls.at(-1), ['p1', 300, DAY], 'retried, nothing lost');
  assert.deepEqual(x.w.pantryProducts(), [{ id: 'p1', name: 'Spring water' }]); assert.equal(server.read('users/ann/waterPlan/pantryLedger').map[DAY], 550);
});
