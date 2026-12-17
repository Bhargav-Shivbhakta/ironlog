// The Pledge rules in the REAL Automations engine: modes, one Undo each, nothing runs when Off.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAutomations } from '../../automations/engine.js';
import { automationRules } from '../index.js';
import { device, mk } from './helpers.js';

async function setup(opts = {}) {
  const d = device(opts), e = d.engine; await e.load();
  const kvm = new Map(), kv = { get: async (k) => kvm.get(k), set: async (k, v) => { kvm.set(k, JSON.parse(JSON.stringify(v ?? null))); } };
  const A = createAutomations({ bus: d.bus, kv, today: () => d.state.date, adapter: async () => null });
  A.register(automationRules(e, { notify: null })); return { d, e, A };
}
const water = (d, date, on) => d.bus.emit('water.logged', { date, ml: on ? 3000 : 0 });
test('eleven rules, each with a plain title and a mode list; Off is always allowed', async () => {
  const { A } = await setup(); const r = A.rules(); assert.equal(r.length, 11); assert.ok(r.every((x) => x.title && x.modes.includes('off')));
  assert.ok(r.find((x) => x.id === 'PLG-AUT-7').modes.every((m) => m !== 'do'), 'a sent nudge cannot be unsent, so never Do');
  assert.ok(r.every((x) => !/forfeit/i.test(x.title)), 'plain words');
});
test('PLG-AUT-1: quit pledges are kept at night; one Undo takes the ticks back', async () => {
  const { d, e, A } = await setup(); const a = await e.add(mk({ title: 'No sugar', quit: true, start: '2026-12-10' })); d.state.min = 23 * 60;
  const r = await A.checkNow(); const run = r.find((x) => x.ruleId === 'PLG-AUT-1'); assert.ok(run && run.status === 'done');
  assert.ok(e.raw(a.id).log['2026-12-14']); const u = await A.undo(run.chainId); assert.ok(u.ok); assert.equal(e.raw(a.id).log['2026-12-14'], undefined);
});
test('PLG-AUT-2: Ask me offers a rest day for a missed day; accepting rests; Undo takes it back', async () => {
  const { d, e, A } = await setup(); const a = await e.add(mk({ start: '2026-12-10', misses: 5 })); await e.tick(a.id, '2026-12-10'); await e.tick(a.id, '2026-12-11'); await e.tick(a.id, '2026-12-12');
  const r = await A.checkNow(); const p = (await A.proposals()).find((x) => x.ruleId === 'PLG-AUT-2'); assert.ok(p, 'offered'); assert.match(p.text, /rest day/i);
  const acc = await A.accept(p.id); assert.equal(acc.status, 'done'); assert.ok(e.raw(a.id).rest['2026-12-13']); const u = await A.undo(acc.chainId); assert.ok(u.ok); assert.ok(!e.raw(a.id).rest || !e.raw(a.id).rest['2026-12-13']);
});
test('AUT-044: Do it ticks a linked pledge when the other app says so; one Undo; Off does nothing', async () => {
  const { d, e, A } = await setup({ ports: { waterGoalMl: () => 2000 } }); const w = await e.add(mk({ title: 'Water', kind: 'linked', src: { type: 'water' }, start: '2026-12-10', misses: 5 }));
  await d.store.create('water', { date: '2026-12-13', totalMl: 2500 }, { id: '2026-12-13' });
  await A.setMode('AUT-044', 'off'); await A.handle('water.logged', { date: '2026-12-13' }); assert.equal(e.raw(w.id).log['2026-12-13'], undefined, 'Off: nothing');
  await A.setMode('AUT-044', 'do'); const r = await A.handle('water.logged', { date: '2026-12-13' }); const run = (r || []).find((x) => x.ruleId === 'AUT-044'); assert.ok(run && run.status === 'done');
  assert.equal(e.raw(w.id).log['2026-12-13'], 1); assert.ok((await A.undo(run.chainId)).ok); assert.equal(e.raw(w.id).log['2026-12-13'], undefined);
});
test('every rule can be turned Off and then nothing happens', async () => {
  const { A } = await setup(); for (const r of A.rules()) await A.setMode(r.id, 'off'); const r = await A.checkNow(); assert.ok(r.every((x) => x.status === 'skipped' || x.status === 'off') || r.length === 0);
  assert.equal((await A.proposals()).length, 0);
});
