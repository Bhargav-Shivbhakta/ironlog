// Cloud Storage rules (storage.rules): only the owner's sealed skin photos are reachable from the app; everything else is denied (Cloud Functions use the Admin SDK).
// Needs the Storage emulator (firebase emulators:exec --only firestore,storage). Run on the GitHub emulator (tools/ci, preset rules) since 2026-12-18.
'use strict';
const { test, before, after } = require('node:test');
const fs = require('fs'), path = require('path');
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
let env; const BYTES = (n) => new Uint8Array(n).fill(7); const OPAQUE = { contentType: 'application/octet-stream' };
const paid = { ent: { b: Math.floor(Date.now() / 1000) + 86400 } }; const lapsed = { ent: { b: Math.floor(Date.now() / 1000) - 86400 } };
before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-hub-storage', storage: { rules: fs.readFileSync(path.join(__dirname, '..', '..', 'storage.rules'), 'utf8') } }); });
after(async () => { await env.cleanup(); });
const st = (uid, claims) => (uid ? env.authenticatedContext(uid, claims || {}) : env.unauthenticatedContext()).storage();
test('owner with the Body bundle writes a sealed photo, reads and deletes it; nobody else reads it; it is never updated', async () => {
  await assertSucceeds(st('A', paid).ref('skinPhotos/A/p1').put(BYTES(1000), OPAQUE)); await assertSucceeds(st('A', paid).ref('skinPhotos/A/p1').getMetadata());
  await assertFails(st('B', paid).ref('skinPhotos/A/p1').getMetadata()); await assertFails(st(null).ref('skinPhotos/A/p1').getMetadata());
  await assertFails(st('A', paid).ref('skinPhotos/A/p1').put(BYTES(900), OPAQUE));                         // overwrite = update
  await assertSucceeds(st('A', paid).ref('skinPhotos/A/p1').delete()); await assertFails(st('B', paid).ref('skinPhotos/A/p2').delete());
});
test('size cap 3 MB, opaque bytes only, own folder only, Body bundle required to create', async () => {
  await assertFails(st('A', paid).ref('skinPhotos/A/big').put(BYTES(3 * 1024 * 1024 + 1), OPAQUE)); await assertFails(st('A', paid).ref('skinPhotos/A/img').put(BYTES(100), { contentType: 'image/jpeg' }));
  await assertFails(st('A', paid).ref('skinPhotos/B/x').put(BYTES(100), OPAQUE)); await assertFails(st('A', lapsed).ref('skinPhotos/A/x').put(BYTES(100), OPAQUE)); await assertFails(st('A').ref('skinPhotos/A/x').put(BYTES(100), OPAQUE));
});
test('every other path is denied, signed in or not', async () => {
  for (const p of ['users/A/files/note/n1/a-1.png', 'households/h1/files/A/x', 'exports/A/export.json', 'anything/x', 'skinPhotos/A']) { await assertFails(st('A', paid).ref(p).put(BYTES(10), OPAQUE)); await assertFails(st('A', paid).ref(p).getMetadata()); await assertFails(st(null).ref(p).getMetadata()); }
});
