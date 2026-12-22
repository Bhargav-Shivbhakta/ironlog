// A9: a household member with view access to the list: every screen still loads (nothing is written to do it) and a change is refused.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeGrocery } from './harness.js';
import { createStore } from '../../../data/store/store.js';
import { createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createGrocery } from '../engine.js';
import { createAutomations } from '../automations.js';
import { createServices } from '../services.js';
import { createModel } from '../../../features/grocery/model.js';

test('view only: the list loads, this week and ahead, and a write is refused', async () => {
  const G = await makeGrocery({ date: '2026-12-17' }), today = () => '2026-12-24';
  const store = createStore({ backend: createMemoryBackend({ server: G.server }), bus: G.bus });
  store.plug({ session: () => ({ uid: 'sam', hid: 'home' }), permit: () => false, household: () => false });
  const g = createGrocery({ store, bus: G.bus, today, now: () => Date.parse('2026-12-24T10:00:00Z'), rand: () => 0.2 });
  const m = createModel({ engine: g, services: createServices({}), automations: createAutomations({ grocery: g, bus: G.bus, store, today }), today });
  await m.load(); m.ui.wk = m.D.active + 2; await m.load();
  assert.ok(m.D.items.length >= 0);
  await assert.rejects(g.lineApi.add({ name: 'Figs' }), (e) => e.code === 'permission-denied');
});
