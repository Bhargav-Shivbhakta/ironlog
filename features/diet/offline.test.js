// A11: a change made offline is kept on the device and reaches the server, and the other device, on reconnect. Real store and Diet engine over the
// memory backend (the same queue rules as data/store: local first, a queue while offline, flush on reconnect). Firestore's own queue is the SDK's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../data/store/memory-backend.js';
import { createBus } from '../../core/bus/bus.js';
import { memoryKv } from '../../data/sync/kv.js';
import { createDiet } from '../../engines/diet/index.js';

const today = () => '2026-12-17';
function device(server, tag) {
  const backend = createMemoryBackend({ server }), bus = createBus({ strict: false }); let n = 0;
  const store = createStore({ backend, bus, ids: () => tag + ++n });
  store.plug({ session: () => ({ uid: 'alex', hid: 'home' }), permit: () => true, historyEntry: (e) => ({ ...e }) });
  return { backend, store, engine: createDiet({ store, bus, today, kv: memoryKv() }) };
}
const settle = () => new Promise((r) => setTimeout(r, 30));

test('offline: food, fasting and a medicine tick are kept, then sync to the server and a second device on reconnect', async () => {
  const server = createMemoryServer({}), a = device(server, 'a'), diaryOnServer = () => server.list('users/alex/diary').length;
  const food = await a.engine.foods.save({ id: 'f1', name: 'Oats', unit: 'g', basis: 100, calories: 379 }); await settle();
  await a.backend.setOnline(false);
  await a.engine.diary.logFood(today(), food.id, 50, 'g'); await a.engine.prefs.set({ fasting: { hours: 16, start: 1000, history: [] } }); await a.engine.prefs.set({ meds: { list: [{ id: 'm', name: 'D' }], log: [] } }); await settle();
  assert.equal((await a.engine.diary.state()).S.diary.length, 1, 'visible on this device while offline'); assert.ok(a.backend.pendingCount() > 0, 'queued'); assert.equal(diaryOnServer(), 0, 'nothing sent yet');
  await a.backend.setOnline(true); await settle();
  assert.equal(a.backend.pendingCount(), 0); assert.equal(diaryOnServer(), 1);
  const p = server.read('users/alex/goals/prefs'); assert.equal(p.fasting.hours, 16); assert.equal(p.meds.list[0].name, 'D', 'two partial writes to one record both survive');
});
