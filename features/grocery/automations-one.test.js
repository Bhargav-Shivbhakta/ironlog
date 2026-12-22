import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDevGrocery } from './dev.js';
import { createAutomations as shell } from '../../engines/automations/engine.js';
import { createAutomations as local } from '../../engines/grocery/automations.js';
import { createGroceryAuto, asGroceryAutomations } from '../../engines/grocery/family-auto.js';
import { createGroceryAdapter } from '../integration/adapters/grocery.js';
import { moneyRules } from '../integration/packs/money.js';

const today = () => '2026-12-21';
async function setup(saved) {
  const d = await createDevGrocery({ today, hour: () => 12 });
  if (saved) await d.store.create('automations', { modes: saved }, { id: 'grocery' });
  const old = local({ grocery: d.engine, bus: d.bus, store: d.store, today }); await old.load();
  const adapter = async (app) => (app === 'grocery' ? createGroceryAdapter({ engine: async () => d.engine, today }) : null);
  const auto = shell({ bus: d.bus, store: d.store, today, owns: (app) => app === 'grocery', adapter });
  auto.register(moneyRules({ today, engine: async () => d.engine }).filter((r) => r.app === 'grocery'));
  const A = createGroceryAuto({ auto, grocery: d.engine, today, adapter }); await A.load();
  await d.model.useAutomations(asGroceryAutomations(A, old));
  return { d, A, old };
}

test('one automations source: low stock is proposed once, and the Settings ids keep working', async () => {
  const { d } = await setup();
  const low = d.model.D.proposals.filter((p) => p.rule === 'AUT-031');
  assert.ok(low.length <= 1);
  assert.ok(d.model.D.auto['AUT-035'] && d.model.D.auto['AUT-040'] && d.model.D.auto['AUT-037']);
  await d.model.A.mode('AUT-035', 'off');
  assert.equal(d.model.D.auto['AUT-035'], 'off');
  assert.equal(d.engine.hooks.restock(), false);
});
test('a restock mode saved on the old screen still applies, in both engines', async () => {
  const d = await createDevGrocery({ today, hour: () => 12 });
  await d.store.create('automations', { modes: { 'AUT-035': 'off' } }, { id: 'grocery' });
  d.engine.hooks.restock = () => true;
  await local({ grocery: d.engine, bus: d.bus, store: d.store, today }).load();
  assert.equal(d.engine.hooks.restock(), false);
  const s = await setup({ 'AUT-035': 'off' });
  assert.equal(s.d.model.D.auto['AUT-035'], 'off');
  assert.equal(s.d.engine.hooks.restock(), false);
});
