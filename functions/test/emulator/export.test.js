'use strict';
// Data export on the REAL Firestore emulator (launch audit B5): Firestore keeps no document for a parent that has no fields, so get() on a
// collection does not return it and the old walk never went below it. listDocuments() does. This is checked against the emulator, not the
// in-memory fake, because the fake only imitates that behaviour.
//   cd functions && firebase emulators:exec --only firestore --project demo-export "node --test test/emulator/*.test.js"
// (tools/ci/submit.js --preset emulator runs it on GitHub; the emulator cannot be downloaded in the build workspace.)
const test = require('node:test'); const assert = require('node:assert/strict');
const { initializeApp, getApps } = require('firebase-admin/app'); const { getFirestore } = require('firebase-admin/firestore');
const { testCtx } = require('../support/ctx');
const { runExport } = require('../../data-rights/export');

const on = !!process.env.FIRESTORE_EMULATOR_HOST;
test('export walks into parents with no fields, on the Firestore emulator', { skip: on ? false : 'needs FIRESTORE_EMULATOR_HOST (firebase emulators:exec)' }, async () => {
  if (!getApps().length) initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'demo-export' });
  const db = getFirestore(); const uid = 'emu-export-' + Date.now();
  await db.doc(`users/${uid}`).set({ displayName: 'Test Person' });
  await db.doc(`users/${uid}/todo/t1`).set({ title: 'made-up task' });
  await db.doc(`users/${uid}/diet/days/items/d1`).set({ kcal: 1 });                     // users/<uid>/diet/days has no fields
  await db.doc(`users/${uid}/apps/hub/data/plan`).set({ x: 1 });                        // the old Hub's nesting
  await db.doc(`users/${uid}/pushSubscriptions/p1`).set({ token: 'NOT-EXPORTED' });
  assert.equal((await db.collection(`users/${uid}/diet`).get()).size, 0, 'the emulator agrees: get() does not see the field-less parent');
  assert.equal((await db.collection(`users/${uid}/diet`).listDocuments()).length, 1, 'listDocuments() does');
  await db.doc('jobs/emu-job').set({ uid, kind: 'export', status: 'queued', mail: false });
  const put = {}; const storage = { put: async (p, b) => { put[p] = b; }, signedUrl: async (p, ttl) => `https://signed.example.invalid/${p}?ttl=${ttl}`, list: async () => [] };
  const ctx = testCtx({ db, storage });
  const r = await runExport(ctx, { jobId: 'emu-job' }); assert.equal(r.done, true);
  const docs = JSON.parse(Object.values(put)[0]).documents, keys = Object.keys(docs).map((k) => k.replace(uid, '<uid>'));
  for (const k of ['users/<uid>', 'users/<uid>/todo/t1', 'users/<uid>/diet/days/items/d1', 'users/<uid>/apps/hub/data/plan']) assert.ok(keys.includes(k), k + ' in ' + keys.join(', '));
  assert.ok(!keys.includes('users/<uid>/diet/days') && !keys.some((k) => k.includes('pushSubscriptions')), keys.join(', '));
  assert.equal((await db.doc(`users/${uid}/account/export`).get()).data().status, 'ready');
});
