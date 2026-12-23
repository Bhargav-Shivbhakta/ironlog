// The automations: three modes, one Undo each, and the rules that keep them inside the health limits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAutomations, trainingDayTargets, AUTOMATIONS, MODES } from '../automations.js';
import { memoryKv } from '../../../data/sync/kv.js';

function ports() {
  const g = { items: ['milk'], added: [], removed: [] }, s = { ticks: [], unticks: [] };
  return { g, s, ports: { grocery: { listed: async () => g.items, addLines: async (l) => { g.items.push(...l.map((x) => x.name)); g.added.push(l); return l.map((x) => x.name); }, removeLines: async (t) => { g.items = g.items.filter((x) => !t.includes(x)); g.removed.push(t); } },
    schedule: { tick: async (b) => { s.ticks.push(b); return 'tk1'; }, untick: async (t) => { s.unticks.push(t); } } } };
}
test('three automations here (the Grocery ones run at shell level), three modes, defaults: Schedule tick Do it, AI plan Off, workout-day Ask me', async () => {
  const { ports: p } = ports(), a = createAutomations({ kv: memoryKv(), ports: p, today: () => '2026-12-17' });
  assert.deepEqual(MODES, ['do', 'ask', 'off']); assert.equal(AUTOMATIONS.length, 3);
  assert.deepEqual((await a.list()).map((x) => x.mode), ['do', 'off', 'ask']);
  assert.equal((await a.list()).find((x) => x.id === 'AUT-034').paidStub, true, 'AI plan is a paid stub until the AI door exists');
  assert.equal(await a.setMode('AUT-002', 'bogus'), false);
});
test('Do it runs at once; Off does nothing; the mode is remembered on the device', async () => {
  const { s, ports: p } = ports(), kv = memoryKv(), a = createAutomations({ kv, ports: p });
  const r = await a.run('AUT-002', { blockId: 'b1', slot: 'Lunch', status: 'eaten', date: '2026-12-17' }); assert.equal(r.applied, true); assert.equal(s.ticks.length, 1);
  await a.undo('AUT-002'); assert.deepEqual(s.unticks, ['tk1']);
  await a.setMode('AUT-002', 'off'); assert.equal(await a.run('AUT-002', { blockId: 'b1' }), null);
  assert.equal(await createAutomations({ kv, ports: p }).modeOf('AUT-002'), 'off', 'a new session reads the saved mode');
});
test('a missing port means nothing to propose, not an error', async () => {
  const a = createAutomations({ kv: memoryKv(), ports: {} }); assert.equal(await a.run('AUT-002', { blockId: 'b1', slot: 'Lunch', status: 'eaten', date: '2026-12-17' }), null); assert.equal(await a.run('AUT-002', { blockId: 'b' }), null);
  assert.equal((await a.list()).every((x) => x.id === 'AUT-034' || x.id === 'AUT-040' || !x.available), true);
});
test('workout day (AUT-040): protein goes up inside the rule; calories go up only for Keep and Gain, never for Lose', () => {
  const t = { kcal: 2161, protein: 112 };
  assert.deepEqual(trainingDayTargets(t, { trainingDay: true, goal: 'lose', proteinMax: 176 }), { kcal: 2161, protein: 132, raised: true, note: 'Training day: +20 g protein' });
  assert.equal(trainingDayTargets(t, { trainingDay: true, goal: 'keep', proteinMax: 176 }).kcal, 2461);
  assert.equal(trainingDayTargets(t, { trainingDay: true, goal: 'lose', proteinMax: 112 }).raised, false, 'protein at the top of the rule: nothing to raise');
  assert.equal(trainingDayTargets(t, { trainingDay: false, goal: 'keep' }).raised, false);
});
test('the AI meal plan falls back to the rules plan when no AI door is plugged in', async () => {
  const a = createAutomations({ kv: memoryKv(), ports: {} }); await a.setMode('AUT-034', 'ask');
  const S = { foods: [], recipes: [], meals: [], profiles: {} }, r = await a.run('AUT-034', { S, options: { pid: 'p', from: '2026-12-17', allergies: { answered: false, none: false, items: [] } } });
  assert.equal(r.proposal.label, 'Review the plan');
});
// LAUNCH A16: where the shell's automations engine has the rule, its mode is read and written there (one owner), not in the device key
test('shared modes: read and written in the shared engine', async () => {
  const kv = memoryKv(), modes = { 'AUT-034': 'ask' }, S = { has: (id) => id in modes || id === 'AUT-040', mode: (id) => modes[id] || 'ask', setMode: async (id, m) => { modes[id] = m; } };
  await kv.set('diet.auto.AUT-034', 'off');
  const a = createAutomations({ kv, ports: {}, shared: async () => S });
  assert.equal(await a.modeOf('AUT-034'), 'ask', 'the shared value wins over the old device key');
  await a.setMode('AUT-040', 'off'); assert.equal(modes['AUT-040'], 'off'); assert.ok((await kv.get('diet.auto.AUT-040')) == null, 'Diet writes nothing of its own');
  assert.equal(await a.modeOf('AUT-040'), 'off');
  assert.equal(await createAutomations({ kv, ports: {}, shared: async () => null }).modeOf('AUT-034'), 'off', 'no shell: the device key as before');
});
