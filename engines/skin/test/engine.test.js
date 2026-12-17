// The Skin engine on the real store (in-memory backend) and bus.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { createSkin } from '../engine.js';
import { tableFrom } from '../clash.js';
import { memoryStorage } from '../storage.js';
import { memoryKeystore } from '../vault.js';
import { readFileSync } from 'node:fs';

const ref = JSON.parse(readFileSync(new URL('../../../reference/skin-clash.json', import.meta.url)));
function setup(date = '2026-09-30') {
  const bus = createBus({ now: () => 1 }), backend = createMemoryBackend({ server: createMemoryServer({ clock: () => 1000 }), clock: () => 900 });
  let n = 0; const store = createStore({ backend, bus, ids: () => 'id' + ++n });
  store.plug({ session: () => ({ uid: 'ann', hid: 'h1' }), permit: undefined });
  const events = []; for (const t of ['skin.stepTicked', 'skin.productLow']) bus.on(t, (e) => events.push([e.type, e.data]));
  const kvm = new Map(), kv = { get: async (k) => kvm.get(k), set: async (k, v) => { kvm.set(k, JSON.parse(JSON.stringify(v ?? null))); } };
  const s = createSkin({ store, bus, today: () => date, now: () => 5000, kv, uid: () => 'ann', table: tableFrom(ref), keystore: memoryKeystore(), storage: memoryStorage(), io: {} });
  return { s, events, bus };
}
const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0)); };

test('start from a goal, tick, completion and one Undo', async () => {
  const { s, events } = setup(); await s.startFrom('simple');
  let day = await s.day(); assert.equal(day.sections.length, 2); assert.equal(day.completion.done, 0);
  const am = day.sections[0]; const r = await s.tick('2026-09-30', am.key, am.steps[0].id, true); assert.ok(r.changed);
  day = await s.day(); assert.equal(day.completion.done, 1); await settle(); assert.equal(events[0][0], 'skin.stepTicked');
  assert.equal((await s.tick('2026-09-30', am.key, am.steps[0].id, true)).changed, false);
  await s.tickAll('2026-09-30', am.key); day = await s.day(); assert.equal(day.sections[0].steps.every((x) => x.done), true);
  await s.tick('2026-09-30', am.key, am.steps[0].id, false); assert.equal((await s.day()).sections[0].steps[0].done, false);
});
test('stock: a tick uses the product, an untick gives it back, low emits once', async () => {
  const { s, events } = setup(); await s.startFrom('simple'); const { product } = await s.addProduct({ name: 'Test cleanser', capacity: 3 });
  const sec = (await s.day()).sections[0], st = sec.steps[0]; await s.updateStep(sec.key, st.id, { product: product.id, weight: 1 });
  for (const d of ['2026-09-28', '2026-09-29', '2026-09-30']) await s.tick(d, sec.key, st.id, true);
  await settle(); const shelf = await s.shelf(); assert.equal(shelf[0].pct, 0); assert.equal(events.filter((e) => e[0] === 'skin.productLow').length, 1);
  await s.tick('2026-09-30', sec.key, st.id, false); assert.equal((await s.shelf())[0].pct, 33);
});
test('opening date set on first use; Undo for a plan edit', async () => {
  const { s } = setup(); await s.startFrom('simple'); const { product } = await s.addProduct({ name: 'Test serum', capacity: 10, paoMonths: 6 });
  const sec = (await s.day()).sections[0]; await s.updateStep(sec.key, sec.steps[0].id, { product: product.id });
  await s.tick('2026-09-30', sec.key, sec.steps[0].id, true); assert.equal((await s.products())[0].opened, '2026-09-30');
  await s.removeStep(sec.key, sec.steps[1].id); assert.equal((await s.day()).sections[0].steps.length, 2); assert.equal(await s.undo(), 'Step removed'); assert.equal((await s.day()).sections[0].steps.length, 3);
});
test('adaptive proposals: accept applies one change to the day, Undo takes it back', async () => {
  const { s } = setup(); await s.startFrom('clear');
  const ps = await s.proposals('2026-09-30', { weather: { uvMax: 9, humidityPct: 20, tempMinC: 10 }, training: { state: 'hard', minutes: 75 } }); assert.ok(ps.length >= 1);
  const p = ps[0]; await s.accept('2026-09-30', p); const before = await s.day(); await s.undo(); const after = await s.day(); assert.notDeepEqual(before.over, after.over);
});
test('check-ins: night and week saved, spot count feeds the trigger inputs', async () => {
  const { s } = setup(); await s.startFrom('simple');
  const r = await s.saveNight({ vals: { redness: '2' }, overall: 'better', reactions: ['Stinging'], observation: 'ok', spots: 3 }); assert.equal(r.record.overall, 'better');
  assert.equal((await s.checkins('pimples')).length, 1); const w = await s.saveWeekly('2026-09-30', { improved: 'less red', unc: '', spots: 3 }); assert.equal(w.spots, 3);
  const ins = await s.insights(); assert.ok(ins.cards.length >= 3);
});
test('vault and photos through the engine; delete everything leaves nothing', async () => {
  const { s } = setup(); assert.equal(await s.vaultState(), 'none'); const v = await s.vaultCreate(); assert.match(v.recovery, /^[0-9A-Z]{4}(-[0-9A-Z]{4}){4}$/); assert.equal(await s.vaultState(), 'open');
  await s.photos.add({ bytes: new Uint8Array([1, 2, 3, 4]) }); assert.equal((await s.photos.list()).length, 1);
  await s.vaultLock(); assert.equal(await s.vaultState(), 'locked'); assert.equal((await s.vaultUnlock('0000-0000-0000-0000-0000')).ok, false); assert.equal((await s.vaultUnlock(v.recovery)).ok, true);
  const gone = await s.deleteAll(); assert.equal(gone.photos, 1); assert.equal(await s.vaultState(), 'none');
});
test('backup round trip and the old backup file', async () => {
  const { s } = setup(); await s.startFrom('simple'); await s.addProduct({ name: 'Own product', capacity: 5 }); const b = await s.exportBackup(); assert.equal(b.format, 'home-hub-skin-backup');
  const t = setup(); const r = await t.s.importBackup(JSON.stringify(b)); assert.equal(r.kind, 'new'); assert.equal((await t.s.products()).length, 1);
  assert.equal((await t.s.importBackup('nonsense')).ok, false);
});
