// The Grocery automations on the shell engine: every rule Do it / Ask me / Off, Waiting for you, Recent with Undo, also after the app was closed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeGrocery } from './harness.js';
import { createAutomations } from '../../automations/engine.js';
import { moneyRules } from '../../../features/integration/packs/money.js';
import { createGroceryAdapter } from '../../../features/integration/adapters/grocery.js';
import { createGroceryAuto, asGroceryAutomations, ORDER } from '../family-auto.js';
import { memoryKv } from '../../../data/sync/kv.js';

const DAY = '2026-12-17';
async function setup({ kv = memoryKv(), G = null } = {}) {
  G = G || (await makeGrocery({ date: DAY })); const { g, store, bus } = G, today = () => DAY, rem = [], tasks = [];
  const groc = createGroceryAdapter({ engine: async () => g, today });
  const apps = { grocery: groc, reminders: { schedule: async (r) => { rem.push(r); return 'r' + rem.length; }, cancel: async (id) => { rem.splice(+id.slice(1) - 1, 1, null); } }, todo: { add: async (t) => { tasks.push(t); return { id: 't' + tasks.length }; }, remove: async () => {}, find: async () => null }, budget: { addExpense: async () => ({ id: 'b1' }), removeExpense: async () => {} } };
  const adapter = async (a) => apps[a];
  const auto = createAutomations({ bus, store, kv, today, adapter }); auto.register(moneyRules({ today, engine: async () => g }).filter((r) => r.app === 'grocery'));
  const A = createGroceryAuto({ auto, grocery: g, today, kv, adapter, bus }); auto.start(); await A.load(); await auto.idle();
  return { ...G, A, auto, kv, rem, tasks, settle: async () => { for (let i = 0; i < 5; i++) { await new Promise((r) => setTimeout(r, 3)); await auto.idle(); } } };
}
const low = async (g) => { await g.assumeFull('p-bread'); await g.editPantry('p-bread', 'onHand', 0.1); };

test('every rule is listed with its modes; a wrong mode is refused; modes are saved', async () => {
  const { A } = await setup(); const l = await A.list();
  assert.deepEqual(l.map((r) => r.id), ORDER.filter((id) => !['AUT-033', 'AUT-037'].includes(id)));                 // those two are registered by Diet and Skin in the shell
  for (const r of l) assert.deepEqual(r.modes, r.id === 'AUT-020' ? ['on', 'off'] : ['do', 'ask', 'off']);
  await A.setMode('G-USEBY', 'off'); assert.equal((await A.list()).find((r) => r.id === 'G-USEBY').mode, 'off');
  assert.ok((await A.setMode('AUT-020', 'ask')).error);
});
test('running low: Ask me waits, Do it adds with an Undo; Off does nothing', async () => {
  const { g, A, settle } = await setup();
  await low(g); await settle();
  const p = (await A.proposals()).find((x) => x.ruleId === 'AUT-031'); assert.match(p.text, /running low: .*bread/i);
  const count = async () => (await g.linesOf(1)).length, before = await count();
  const r = await A.accept(p.id); assert.equal(r.status, 'done'); assert.ok((await count()) > before);
  assert.equal((await A.undo(r.runId)).msg, 'Undone'); assert.equal(await count(), before);
});
test('an Undo still works after the app was closed (a new engine on the same data)', async () => {
  const one = await setup(); await low(one.g); await one.settle();
  const before = (await one.g.linesOf(1)).length, r = await one.A.accept((await one.A.proposals()).find((x) => x.ruleId === 'AUT-031').id);
  const two = await setup({ kv: one.kv, G: { g: one.g, store: one.store, bus: one.bus } });
  assert.equal((await two.A.undo(r.runId)).msg, 'Undone'); assert.equal((await two.g.linesOf(1)).length, before);
  assert.ok((await two.A.recent()).find((x) => x.runId === r.runId).undone);
});
test('bought items: Do it stocks on the tick and lists the trip with Undo; Ask me stocks only when accepted; Off never', async () => {
  for (const mode of ['do', 'ask', 'off']) {
    const { g, A, settle } = await setup(); await A.setMode('G-STOCK', mode); await A.setMode('AUT-036', 'off'); await A.setMode('AUT-031', 'off');
    const x = (await g.linesOf((await g.ensureWeek(1)).header.week)).find((l) => l.productId), on = async () => ((await g.pantryMap())[x.productId] || {}).onHand || 0, start = await on();
    await g.tick(x.id); assert.equal((await on()) > start, mode === 'do', mode + ' tick');
    await g.rollover(1, [], true); await settle();
    if (mode === 'ask') { const p = (await A.proposals()).find((q) => q.ruleId === 'G-STOCK'); assert.equal(await on(), start); await A.accept(p.id); assert.ok((await on()) > start); }
    if (mode === 'do') { const run = (await A.recent()).find((q) => q.ruleId === 'G-STOCK'); assert.match(run.text, /went into the pantry/); await A.undo(run.runId); assert.equal(await on(), start); }
    if (mode === 'off') assert.equal(await on(), start);
  }
});
test('use-by alerts are made on load and can be taken back; busy week plans nothing without Diet and Schedule', async () => {
  const G = await makeGrocery({ date: DAY }); await G.g.assumeFull('p-milk'); await G.g.editPantry('p-milk', 'expiry', DAY);
  const { A, rem } = await setup({ G });
  const run = (await A.recent()).find((r) => r.ruleId === 'G-USEBY'); assert.match(run.text, /^Use first:/); assert.equal(rem.length, 1); assert.equal(rem[0].app, 'grocery');
  await A.undo(run.runId); assert.equal(rem[0], null);
  assert.equal((await A.list()).find((r) => r.id === 'G-BUSY').ready, false);
});
test('the Settings shape shows the same modes and waiting rows', async () => {
  const { g, A, settle } = await setup(); const s = asGroceryAutomations(A); await low(g); await settle(); await s.load();
  assert.equal(s.modes()['AUT-031'], 'ask'); assert.ok(s.proposals.length); await s.setMode('AUT-031', 'off'); assert.equal(s.modes()['AUT-031'], 'off');
});
