// The Skin read model: the same day, shelf, streak, night and weekly review as the engine gives, from reads only (no writes).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { createSkin } from '../engine.js';
import { tableFrom } from '../clash.js';
import { memoryStorage } from '../storage.js';
import { memoryKeystore } from '../vault.js';
import { readSkin } from '../read.js';
import { addDays } from '../civil.js';
import { readFileSync } from 'node:fs';

const ref = JSON.parse(readFileSync(new URL('../../../reference/skin-clash.json', import.meta.url)));
const T = '2026-09-30';
function setup() {
  const bus = createBus({ now: () => 1 }), backend = createMemoryBackend({ server: createMemoryServer({ clock: () => 1000 }), clock: () => 900 });
  let n = 0; const store = createStore({ backend, bus, ids: () => 'id' + ++n }); store.plug({ session: () => ({ uid: 'ann', hid: 'h1' }), permit: undefined });
  const kvm = new Map(), kv = { get: async (k) => kvm.get(k), set: async (k, v) => { kvm.set(k, v ?? null); } };
  const s = createSkin({ store, bus, today: () => T, now: () => 5000, kv, uid: () => 'ann', table: tableFrom(ref), keystore: memoryKeystore(), storage: memoryStorage(), io: {} });
  return { s, store };
}
const writes = (store) => { const log = []; return { log, store: new Proxy(store, { get: (t, k) => (/^(create|update|softDelete|hardDelete|restore|put|set|batch)/.test(String(k)) ? (...a) => { log.push(k); return t[k](...a); } : t[k]) }) }; };
const same = async (s, store, today = T) => {
  const w = writes(store), r = await readSkin(w.store, { today }); assert.deepEqual(w.log, [], 'reads only');
  const day = await s.day(today), st = await s.stats(today);
  const slim = (d) => ({ date: d.date, over: d.over, completion: d.completion, sections: d.sections.map((x) => { const { minutes, ...q } = x; return { ...q, steps: x.steps.map(({ productName, stockPct, ...t }) => t) }; }) }); assert.deepEqual(r.days[0], slim(day)); assert.deepEqual(r.days[0].sections.map((x) => x.steps.length), day.sections.map((x) => x.steps.length)); assert.equal(r.stats.streakShown, st.streakShown); assert.deepEqual(r.stats.heat.slice(-28), st.heat.slice(-28));
  const pick = (l) => l.map((p) => ({ id: p.id, name: p.name, size: p.size, pct: p.pct, sentToGrocery: p.sentToGrocery || null, capacity: p.capacity })); assert.deepEqual(pick(r.shelf), pick(await s.shelf())); assert.deepEqual(r.night, await s.night(today)); assert.deepEqual(r.weekly, await s.weekly(today)); assert.equal(r.empty, !(await s.plan()).routines.length); return r;
};

test('no routine yet: empty, nothing written', async () => { const { s, store } = setup(); const r = await same(s, store); assert.equal(r.empty, true); });
test('a started routine with stock, ticks, a night and a weekly review', async () => {
  const { s, store } = setup(); await s.startFrom('clear'); const { product } = await s.addProduct({ name: 'Cleanser', capacity: 10, size: '150 ml' }); await s.addProduct({ name: 'Old', capacity: 4 });
  const sec = (await s.day()).sections[0], st = sec.steps[0]; await s.updateStep(sec.key, st.id, { product: product.id, weight: 1 });
  for (const d of [addDays(T, -2), addDays(T, -1), T]) await s.tick(d, sec.key, st.id, true);
  await s.patchNight(T, { feel: 'better', react: ['Redness'], spots: 3 }); await s.saveWeekly(T, { improved: 'a', unc: 'b', spots: 2 });
  const r = await same(s, store); assert.ok(r.weekly); assert.equal(r.night.feel, 'better'); assert.equal(r.night.spots, 3);
  await s.removeProduct((await s.shelf())[1].id); await same(s, store);
});
test('the spot count carries over from an earlier day, other days read the same', async () => {
  const { s, store } = setup(); await s.startFrom('simple'); await s.addCheckin({ date: addDays(T, -3), kind: 'pimples', value: 4 });
  const r = await same(s, store); assert.equal(r.night.carried, true); assert.equal(r.night.spots, 4); await same(s, store, addDays(T, -2));
});
test('a streak longer than the window is counted as far as the engine counts it', async () => {
  const { s, store } = setup(); await s.startFrom('simple');
  for (let i = 90; i >= 1; i--) await s.tickAll(addDays(T, -i), (await s.day(addDays(T, -i))).sections[0].key, true), await s.tickAll(addDays(T, -i), (await s.day(addDays(T, -i))).sections[1].key, true);
  const r = await same(s, store); assert.ok(r.stats.streakShown >= 90);
});
