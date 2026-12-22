// A set logged offline (LAUNCH A11): the Training engine on the real store (data/store/store.js) and the Firestore adapter, against the Firestore emulator.
// Offline: the set is written to the device's cache and read back as logged. Back online: the very first read (the store asks the server first, once per visit)
// still shows it, and the server has it once the write is acknowledged; a second device then reads it from the server.
// Skipped unless FIRESTORE_EMULATOR_HOST is set and the `firebase` package can be found:
//   cd test/rules && firebase emulators:exec --only firestore --project demo-trn "node --test ../../engines/training/test/offline-sync.emulator.test.js"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createFirestoreBackend } from '../../../data/store/firestore-backend.js';
import { createStore } from '../../../data/store/store.js';
import { createTraining } from '../engine.js';

const host = process.env.FIRESTORE_EMULATOR_HOST;
let A, F;
if (host) {
  for (const base of [new URL('../../../test/rules/', import.meta.url).pathname, process.cwd() + '/']) {
    try { const req = createRequire(base); A = await import(req.resolve('firebase/app')); F = await import(req.resolve('firebase/firestore')); break; } catch { /* next */ }
  }
}
const skip = !(host && F);
const T = '2026-12-22', bus = { on: () => () => {}, emit: () => {}, idle: async () => {} };
function device(name) {
  const [h, p] = host.split(':'), app = A.initializeApp({ projectId: 'demo-trn' }, name + Date.now()), db = F.initializeFirestore(app, {}); F.connectFirestoreEmulator(db, h, +p);
  let online = true; const subs = new Set();
  const backend = createFirestoreBackend({ sdk: F, db, net: { online: () => online, subscribe: (cb) => { subs.add(cb); return () => subs.delete(cb); } } });
  const store = createStore({ backend, bus }); store.plug({ session: () => ({ uid: 'u1' }), permit: () => true, historyEntry: (e) => ({ ...e }) });
  const engine = createTraining({ store, bus, today: () => T });
  return { db, backend, store, engine, set: async (on) => { online = on; if (on) await F.enableNetwork(db); else await F.disableNetwork(db); for (const cb of subs) cb(on); } };
}
const SET = { date: T, day: 'Tuesday', exercises: [{ id: 'bp', name: 'Bench press', sets: [{ weight: 62.5, reps: 7, type: 'working' }] }] };
const sets = (w) => (w && w.exercises && w.exercises[0] ? w.exercises[0].sets.length : 0);

test('a set logged offline is kept on the device, shows on the first read back online, and reaches the server', { skip, timeout: 60000 }, async () => {
  const d = device('phone');
  await d.engine.workout(T, 'regular', 'Tuesday');                                  // a visit: the store has asked the server once
  await d.set(false);
  const saving = d.engine.saveWorkout(SET);                                         // offline: the write waits for the network
  await Promise.race([saving, new Promise((ok) => setTimeout(ok, 1500))]);
  assert.equal(sets(await d.engine.workout(T, 'regular', 'Tuesday')), 1, 'offline: the set reads back from the device');
  await d.set(true);
  assert.equal(sets(await d.engine.workout(T, 'regular', 'Tuesday')), 1, 'back online: the first read still shows the set (no server read hides a write still on its way)');
  await saving; for (let i = 0; i < 50 && d.backend.pendingCount() > 0; i++) await new Promise((ok) => setTimeout(ok, 100));
  const other = device('laptop');
  assert.equal(sets(await other.engine.workout(T, 'regular', 'Tuesday')), 1, 'another device reads the set from the server');
});
test('a new visit after reconnecting (the store asks the server first) still shows the set', { skip, timeout: 60000 }, async () => {
  const d = device('tablet'); await d.set(false);
  const W = { ...SET, date: '2026-12-21', day: 'Monday' }, saving = d.engine.saveWorkout(W); await Promise.race([saving, new Promise((ok) => setTimeout(ok, 1500))]);
  await d.set(true);                                                                 // nothing read yet this visit: the first read goes to the server, while the write may still be on its way
  assert.equal(sets(await d.engine.workout('2026-12-21', 'regular', 'Monday')), 1, 'the server-first read does not lose the pending set');
  await saving;
});
