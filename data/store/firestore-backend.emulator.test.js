// Runs the same behaviour checks against a real Firestore emulator. Skipped unless FIRESTORE_EMULATOR_HOST is set and the
// `firebase` package is installed (for example: firebase emulators:exec --only firestore "node --test data/store/firestore-backend.emulator.test.js").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFirestoreBackend } from './firestore-backend.js';
import { fv } from './fieldops.js';

const host = process.env.FIRESTORE_EMULATOR_HOST;
let sdk, app;
if (host) { try { const a = await import('firebase/app'); sdk = await import('firebase/firestore'); app = a.initializeApp({ projectId: 'demo-core' }, `t${Date.now()}`); } catch { /* firebase package not installed */ } }
const skip = !(host && sdk);

test('emulator: write, read back, merge, increment, server time', { skip }, async () => {
  const [h, p] = host.split(':'); const db = sdk.initializeFirestore(app, {}); sdk.connectFirestoreEmulator(db, h, +p);
  const b = createFirestoreBackend({ sdk, db });
  const w = b.commit([{ op: 'set', path: 'users/u1/water/d1', data: { n: 1, t: fv.serverTime() }, merge: true }]); await w.acked;
  await b.commit([{ op: 'set', path: 'users/u1/water/d1', data: { n: fv.increment(2), extra: { a: 1 } }, merge: true }]).acked;
  const d = await b.get('users/u1/water/d1', { source: 'server' });
  assert.equal(d.data.n, 3); assert.equal(typeof d.data.t, 'number'); assert.deepEqual(d.data.extra, { a: 1 });
});
