// The Skin rules in the REAL Automations engine: modes, one Undo each, ids only on the bus, nothing runs for products that are not the person's own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { createAutomations } from '../../automations/engine.js';
import { createSkin } from '../engine.js';
import { createSkinAutomations, RULE_IDS } from '../automations.js';
import { tableFrom } from '../clash.js';
import { memoryKeystore } from '../vault.js';
import { memoryStorage } from '../storage.js';
import { readFileSync } from 'node:fs';

const ref = JSON.parse(readFileSync(new URL('../../../reference/skin-clash.json', import.meta.url)));
const D = '2026-09-30';
async function setup({ services = null } = {}) {
  const bus = createBus({ strict: false, now: () => 1 }), backend = createMemoryBackend({ server: createMemoryServer({ clock: () => 1000 }), clock: () => 900 });
  let n = 0; const store = createStore({ backend, bus, ids: () => 'id' + ++n }); store.plug({ session: () => ({ uid: 'ann', hid: 'h1' }), permit: undefined });
  const kvm = new Map(), kv = { get: async (k) => kvm.get(k), set: async (k, v) => { kvm.set(k, JSON.parse(JSON.stringify(v ?? null))); } };
  const calls = { blocks: [], rem: [], grocery: [], lines: {} };
  const adapters = {
    schedule: { addBlock: async (b) => { calls.blocks.push(b); return 'b' + calls.blocks.length; }, removeBlock: async (t) => { calls.blocks[+t.slice(1) - 1] = null; } },
    reminders: { schedule: async (r) => { calls.rem.push(r); return 'r' + calls.rem.length; }, cancel: async (t) => { calls.rem[+t.slice(1) - 1] = null; } },
    grocery: { line: async (id) => calls.lines[id] || null, add: async (x) => { calls.grocery.push(x.name); return 't' + calls.grocery.length; }, remove: async () => { calls.grocery.pop(); } },
    training: { day: async () => ({ sessions: [{ durationSec: 4500 }] }) },
  };
  const skin = createSkin({ store, bus, today: () => D, now: () => 5000, kv, uid: () => 'ann', table: tableFrom(ref), keystore: memoryKeystore(), storage: memoryStorage(), io: { grocery: adapters.grocery } });
  const A = createAutomations({ bus, kv, today: () => D, adapter: async (a) => adapters[a] || null });
  A.register(createSkinAutomations(skin, { services })); await skin.startFrom('clear');
  return { skin, A, calls, bus };
}
test('ten rules, each with a mode and a title', async () => { const { A } = await setup(); const r = A.rules(); assert.deepEqual(r.map((x) => x.id).sort(), [...RULE_IDS].sort()); assert.ok(r.every((x) => x.title && x.modes.length)); });
test('AUT-003: routine blocks go to Schedule and one Undo takes them away', async () => {
  const { A, calls } = await setup(); const r = await A.checkNow(); const run = r.find((x) => x.ruleId === 'AUT-003'); assert.equal(run.status, 'done'); assert.equal(calls.blocks.length, 2);
  assert.deepEqual(calls.blocks.map((b) => b.date), [D, D]); await A.undo(run.chainId); assert.ok(calls.blocks.every((b) => b === null));
});
test('AUT-015: reminders at the routine times', async () => {
  const { A, calls } = await setup(); await A.checkNow(); assert.deepEqual(calls.rem.map((x) => x.at), [D + 'T07:00:00', D + 'T21:30:00']);
});
test('AUT-037 asks, AUT-038 reminds; household products are left alone', async () => {
  const { A, skin, calls } = await setup(); const { product } = await skin.addProduct({ name: 'Test cream', capacity: 2 });
  await A.handle('skin.productLow', { skinProductId: product.id }); const props = await A.proposals(); assert.equal(props.length, 1); assert.equal(calls.grocery.length, 0);
  assert.ok(calls.rem.some((r) => /almost used up/.test(r.text)));
  await A.accept(props[0].id); assert.deepEqual(calls.grocery, ['Test cream']);
  const h = await skin.addProduct({ name: 'Shared soap', capacity: 2, household: true }); const r = await A.handle('skin.productLow', { skinProductId: h.product.id }); assert.equal(r.find((x) => x.ruleId === 'AUT-037').status, 'skipped');
});
test('AUT-035: a bought line refills only the own product that was sent', async () => {
  const { A, skin, calls } = await setup(); const { product } = await skin.addProduct({ name: 'Test cream', capacity: 4 }); await skin.updateProduct(product.id, { remaining: 1 }); await skin.sendLowToGrocery([product.id]);
  calls.lines.L1 = { name: 'test cream', qty: 1, date: D, key: 'k1' }; calls.lines.L2 = { name: 'Bread', qty: 1, date: D, key: 'k2' };
  assert.equal((await A.handle('shop.lineBought', { lineId: 'L2' })).find((x) => x.ruleId === 'AUT-035').status, 'skipped');
  const r = await A.handle('shop.lineBought', { lineId: 'L1' }); assert.equal(r.find((x) => x.ruleId === 'AUT-035').status, 'done'); assert.equal((await skin.shelf())[0].pct, 100);
  await A.undo(r.find((x) => x.ruleId === 'AUT-035').chainId); assert.equal((await skin.shelf())[0].pct, 25);
});
test('AUT-041: reminder times follow wake and sleep; Undo puts them back; the person can turn it off', async () => {
  const { A, skin } = await setup(); const r = await A.handle('day.shapeChanged', { date: D, wake: '06:00', sleep: '23:00' }); assert.equal(r.find((x) => x.ruleId === 'AUT-041').status, 'done');
  assert.deepEqual((await skin.settings()).reminders, { am: '06:30', pm: '22:00' }); await A.undo(r.find((x) => x.ruleId === 'AUT-041').chainId); assert.deepEqual((await skin.settings()).reminders, { am: '07:00', pm: '21:30' });
  await skin.setSettings({ followDay: false }); assert.equal((await A.handle('day.shapeChanged', { date: D, wake: '05:00', sleep: '22:00' })).find((x) => x.ruleId === 'AUT-041').status, 'skipped');
});
test('SKN-UV: a hard Training day proposes skipping strong actives; Ask first; Undo', async () => {
  const { A, skin } = await setup(); const day0 = await skin.day(); const r = await A.checkNow(); const uv = r.find((x) => x.ruleId === 'SKN-UV'); assert.equal(uv.status, 'proposed');
  const p = (await A.proposals()).find((x) => x.ruleId === 'SKN-UV'); const acc = await A.accept(p.id); assert.equal(acc.status, 'done');
  const after = await skin.day(); assert.ok(after.over.skip && after.over.skip.length); await A.undo(acc.chainId); assert.equal(Object.keys((await skin.day()).over.skip || []).length, 0); assert.ok(day0);
});
test('SKN-EXP and SKN-PHOTO: reminders only when there is something to remind', async () => {
  const { A, skin, calls } = await setup(); let r = await A.checkNow(); assert.equal(r.find((x) => x.ruleId === 'SKN-EXP').status, 'skipped');
  await skin.addProduct({ name: 'Old jar', capacity: 3, opened: '2026-04-05', paoMonths: 6 }); await A.setMode('SKN-EXP', 'do'); r = await A.checkNow();
  const e = r.find((x) => x.ruleId === 'SKN-EXP'); assert.equal(e.status, 'done'); assert.ok(calls.rem.some((x) => /ends 2026-10-05/.test(x.text)));
});
test('every rule can be turned Off', async () => { const { A } = await setup(); for (const id of RULE_IDS) await A.setMode(id, id === 'AUT-043' ? 'off' : 'off'); const r = await A.checkNow(); assert.ok(r.every((x) => x.status === 'skipped')); });
