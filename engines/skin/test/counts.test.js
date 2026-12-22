// Every function that returns a count or a quantity is held to exact numbers, so an off-by-one cannot pass (verifier item 12: a broken refill passed all tests).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { createSkin } from '../engine.js';
import { tableFrom } from '../clash.js';
import { memoryStorage } from '../storage.js';
import { memoryKeystore } from '../vault.js';
import * as S from '../stock.js';
import * as G from '../progress.js';
import * as T from '../tracking.js';

const ref = JSON.parse(readFileSync(new URL('../../../reference/skin-clash.json', import.meta.url)));
const D = '2026-09-30';
function setup() {
  const bus = createBus({ now: () => 1 }), backend = createMemoryBackend({ server: createMemoryServer({ clock: () => 1000 }), clock: () => 900 });
  let n = 0; const store = createStore({ backend, bus, ids: () => 'id' + ++n }); store.plug({ session: () => ({ uid: 'ann', hid: 'h1' }), permit: undefined });
  const kvm = new Map(), kv = { get: async (k) => kvm.get(k), set: async (k, v) => { kvm.set(k, JSON.parse(JSON.stringify(v ?? null))); } };
  const groc = [], grocery = { add: async (l) => { groc.push(l.name); return 'g' + groc.length; }, remove: async () => { groc.pop(); } };
  return createSkin({ store, bus, today: () => D, now: () => 5000, kv, uid: () => 'ann', table: tableFrom(ref), keystore: memoryKeystore(), storage: memoryStorage(), io: { grocery } });
}

test('Refilled: full again (exactly the capacity), one more refill; Undo puts both back', async () => {
  const state = { a: { capacity: 40, remaining: 3, refills: 2 } }; assert.equal(S.refill(state, 'a'), true); assert.deepEqual(state.a, { capacity: 40, remaining: 40, refills: 3 }); assert.equal(S.refill(state, 'x'), false);
  const s = setup(); await s.load(); const { product } = await s.addProduct({ name: 'Test cream', capacity: 40 }); await s.updateProduct(product.id, { remaining: 3 });
  await s.refill(product.id); let p = (await s.products())[0]; assert.equal(p.remaining, 40); assert.equal(p.refills, 1); assert.equal((await s.shelf())[0].pct, 100);
  await s.refill(product.id); assert.equal((await s.products())[0].refills, 2);
  await s.undo(); await s.undo(); p = (await s.products())[0]; assert.equal(p.remaining, 3); assert.equal(p.refills, 0);
});
test('a Grocery purchase refills to the capacity and counts one refill', () => {
  const state = { a: { capacity: 30, remaining: 1, refills: 0 } }; const done = S.syncRefills(state, [{ id: 'a', name: 'Cream' }], { Cream: D }, [{ key: 'k', name: 'cream', qty: 1, date: D }]);
  assert.deepEqual(done, ['Cream']); assert.equal(state.a.remaining, 30); assert.equal(state.a.refills, 1);
});
test('percent, low, buy soon, cost per use, folded ledger', () => {
  const st = { a: { capacity: 200, remaining: 60 }, b: { capacity: 200, remaining: 62 }, c: { capacity: 200, remaining: 30 } }, ps = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }];
  assert.equal(S.pct(st, 'a'), 30); assert.equal(S.pct(st, 'b'), 31); assert.deepEqual(S.low(st, ps).map((x) => x.id), ['a', 'c']); assert.deepEqual(S.buySoon(st, ps).map((x) => x.id), ['c']); assert.equal(S.costPerUse(30, 40), 0.75);
  const t = S.trimLedger({ '2026-01-05:m:x': { productId: 'a', weight: 1 }, '2026-01-06:m:x': { productId: 'a', weight: 0.5 }, [D + ':m:x']: { productId: 'a', weight: 1 } }, D, 62, (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000));
  assert.deepEqual(t.folded, { '2026-01': { a: 1.5 } }); assert.equal(Object.keys(t.ledger).length, 1);
});
test('streak, best, days complete, average and the weakest weekday over a known month', () => {
  const keys = (d) => [d + ':m:a', d + ':m:b'], log = {}, full = (d) => { log[d + ':m:a'] = true; log[d + ':m:b'] = true; };
  for (const d of ['2026-09-21', '2026-09-22', '2026-09-23', '2026-09-28', '2026-09-29', '2026-09-30']) full(d); log['2026-09-24:m:a'] = true;
  assert.equal(G.streak(keys, log, D), 3); assert.equal(G.bestStreak(keys, log, ['2026-09-20', D]), 3); assert.equal(G.completeDays(keys, log, ['2026-09-21', D]), 6); assert.equal(G.averagePct(keys, log, ['2026-09-21', D]), 65);
  const w = G.weakestWeekday(keys, {}, ['2026-09-01', D], (d) => new Date(d + 'T00:00Z').getUTCDay()); assert.equal(w.of, 4); assert.equal(w.missed, 4);   // Sunday, the first of the equally missed days
});
test('saved nights, feelings and the days until a count is due', () => {
  const log = { a: { savedAt: 'x', overall: 'better' }, b: { savedAt: 'x', overall: 'worse' }, c: { overall: 'better' } };
  assert.equal(T.savedCount(log), 2); assert.equal(T.feelCount(log, 'better'), 2); assert.equal(T.feelCount(log, 'worse'), 1); assert.deepEqual(T.dueIn([{ date: '2026-09-20' }], 14, D), { never: false, due: false, since: 10, left: 4 });
});
test('engine counts: 90-day days complete, tick all, weekly draft, sent to Grocery', async () => {
  const s = setup(); await s.startFrom('simple'); const secs = await s.sections(D);
  const day = async (d) => { for (const sec of secs) await s.tickAll(d, sec.key, true); };
  for (const d of ['2026-07-02', '2026-07-03', '2026-09-27', '2026-09-29', D]) await day(d);    // July 3 is the first of the last 90 days, July 2 is outside
  const st = await s.stats(D); assert.equal(st.days90, 4); assert.equal(st.streak, 2); assert.equal(st.heat.length, 56); assert.equal(st.heat.filter((h) => h.pct === 100).length, 3);
  assert.equal((await s.tickAll(D, secs[0].key, false)).changed, secs[0].steps.length);
  await s.patchNight('2026-09-29', { feel: 'better' }); await s.patchNight('2026-09-28', { feel: 'worse' }); await s.patchNight('2026-09-23', { feel: 'better' });
  const w = await s.weeklyDraft(D); assert.equal(w.nights, 2); assert.equal(w.better, 1); assert.equal(w.planned, 7); assert.equal(w.done, 2);
  const a = (await s.addProduct({ name: 'A', capacity: 10 })).product, b = (await s.addProduct({ name: 'B', capacity: 10 })).product; await s.updateProduct(a.id, { remaining: 1 }); await s.updateProduct(b.id, { remaining: 9 });
  assert.equal((await s.sendLowToGrocery()).sent, 1); assert.equal((await s.sendLowToGrocery()).sent, 0);
});
