// The use-by alert all the way to the server's record: the Grocery rule -> the reminders adapter -> the Notifications engine -> its push channel ->
// users/{uid}/reminders, which onReminderWrite sends at fireAt (functions/test/push.test.js covers that half).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeGrocery } from '../../engines/grocery/test/harness.js';
import { createAutomations } from '../../engines/automations/engine.js';
import { createGroceryAuto } from '../../engines/grocery/family-auto.js';
import { createGroceryAdapter } from './adapters/grocery.js';
import { createRemindersAdapter } from './adapters/reminders.js';
import { createNotifyHost } from './notify-host.js';
import { memoryKv } from '../../data/sync/kv.js';
import { zonedToEpoch } from '../../engines/time/civil.js';

const DAY = '2026-12-17';
test('milk that expires today becomes a pending push reminder for 9 in the morning; Undo cancels it', async () => {
  const G = await makeGrocery({ date: DAY }), today = () => DAY, records = new Map(), now = () => zonedToEpoch(DAY, '07:00', 'UTC');
  await G.g.assumeFull('p-milk'); await G.g.editPantry('p-milk', 'expiry', DAY);
  const store = { create: async (kind, rec, { id }) => { assert.equal(kind, 'reminders'); records.set(id, rec); }, update: async (ref, patch) => { records.set(ref.id, { ...records.get(ref.id), ...patch }); } };
  const host = createNotifyHost({ now, tz: 'UTC', me: () => 'alex', kv: memoryKv(), store });
  const reminders = createRemindersAdapter({ tz: 'UTC', notify: host.notify });
  const groc = createGroceryAdapter({ engine: async () => G.g, today }), adapter = async (a) => (a === 'reminders' ? reminders : groc);
  const auto = createAutomations({ bus: G.bus, store: G.store, kv: memoryKv(), today, adapter });
  const A = createGroceryAuto({ auto, grocery: G.g, today, kv: memoryKv(), adapter, bus: G.bus }); auto.start(); await A.load(); await auto.idle();
  const sent = [...records.values()].filter((r) => r.state === 'pending');
  assert.equal(sent.length, 1); assert.equal(sent[0].sourceKind, 'notify'); assert.equal(sent[0].fireAt, zonedToEpoch(DAY, '09:00', 'UTC'));
  // the lock screen gets the privacy-safe words (the person can turn titles on); the record still says which notice it is and where it opens
  assert.equal(sent[0].title, 'Grocery'); assert.equal(sent[0].sourceId, 'grocery:reminder:useby-p-milk'); assert.equal(sent[0].uid, undefined);
  const run = (await A.recent()).find((r) => r.ruleId === 'G-USEBY'); await A.undo(run.runId);
  assert.ok([...records.values()].every((r) => r.state === 'cancelled'));
});
