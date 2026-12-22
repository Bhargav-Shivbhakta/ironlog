// The vault and the photos: keys, recovery, every file its own ciphertext, offline queue, kill mid-upload, delete all, trash, no sharing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { memoryKv } from '../../../data/sync/kv.js';
import { setUpVault, openVault, newRecoveryKey, normaliseKey, formatKey, sealBytes, openBytes, rotateRecovery, memoryKeystore } from '../vault.js';
import { createPhotos, SHARING } from '../photos.js';
import { memoryStorage } from '../storage.js';
import { rng } from './live.js';

let seq = 0; const ITER = 1000, img = (n, seed = 1) => { const r = rng(seed); return Uint8Array.from({ length: n }, () => Math.floor(r() * 256)); };
function setup({ server = createMemoryServer({ clock: () => 1000 }), storage = memoryStorage(), kv = memoryKv(), key = null, today = '2026-12-17' } = {}) {
  const bus = createBus({ now: () => 1 }), backend = createMemoryBackend({ server, clock: () => 900 }); let n = 0;
  const store = createStore({ backend, bus, ids: () => 'id' + ++n }); store.plug({ session: () => ({ uid: 'ann', hid: 'h1' }) });
  const ref = { key }, day = { v: today }, ph = createPhotos({ store, vault: { key: () => ref.key }, storage, kv, today: () => day.v, now: () => 5000 + n, uid: () => 'ann', kind: 'skinPlan', idFor: () => 'p' + ++seq });
  return { ph, ref, storage, kv, store, server, day };
}
test('recovery key: 20 characters, typed in any case with dashes or look-alikes; a wrong key opens nothing', async () => {
  const k = newRecoveryKey(); assert.match(k, /^([0-9A-HJKMNP-TV-Z]{4}-){4}[0-9A-HJKMNP-TV-Z]{4}$/);
  assert.equal(normaliseKey(k.toLowerCase().replace(/-/g, ' ')), normaliseKey(k)); assert.equal(formatKey(normaliseKey(k)), k); assert.equal(normaliseKey('short'), null);
  const v = await setUpVault({ iter: ITER }); assert.ok(await openVault(v.doc, v.recovery)); assert.equal(await openVault(v.doc, newRecoveryKey()), null); assert.equal(await openVault(v.doc, 'nope'), null);
  assert.equal(await openVault({ ...v.doc, wrapped: v.doc.wrapped.slice(0, -4) + 'AAAA' }, v.recovery), null);
  const s = await sealBytes(v.key, img(100), 'p1'); assert.equal(await openBytes(v.key, s, 'p2'), null);       // a ciphertext moved to another photo does not open
  const r2 = await rotateRecovery(v.doc, v.recovery, { iter: ITER }); assert.ok(await openVault(r2.doc, r2.recovery)); assert.equal(await openVault(r2.doc, v.recovery), null);
  assert.deepEqual(Object.keys(v.doc).sort(), ['iter', 'iv', 'salt', 'v', 'vid', 'wrapped']);                          // nothing in the stored document is a key
  const ks = memoryKeystore(); await ks.set(v.key); assert.equal(await ks.get(), v.key);
});
test('a photo is encrypted: the file, the thumbnail and the record hold no plain bytes, and each photo is its own file', async () => {
  const v = await setUpVault({ iter: ITER }), t = setup({ key: v.key }), bytes = img(4000, 7), thumb = img(300, 8);
  const p = await t.ph.add({ bytes, thumb }); assert.equal(p.date, '2026-12-17'); assert.equal(p.angle, 'Front'); assert.equal(p.where, 'cloud');
  const files = [...t.storage.files.entries()]; assert.equal(files.length, 2);                                       // photo + thumbnail, separate files
  const hay = (b) => Buffer.from(b).toString('latin1'), needle = hay(bytes.slice(100, 140));
  for (const [, f] of files) assert.ok(!hay(f).includes(needle));
  const dump = JSON.stringify(t.server.dump ? t.server.dump() : [...(t.server.docs || [])]); assert.ok(!dump.includes('Front'), 'angle and date are sealed in the record');
  assert.deepEqual(await t.ph.image(p.id), bytes); assert.deepEqual(await t.ph.thumbnail(p.id), thumb);
  const p2 = await t.ph.add({ bytes: img(10), date: '2026-12-17' }); assert.equal(p2.angle, 'Left side');           // the next angle of the face guide, no typing
  t.ref.key = null; await assert.rejects(() => t.ph.image(p.id), /locked/);
  const other = await setUpVault({ iter: ITER }); t.ref.key = other.key; assert.equal(await t.ph.image(p.id), null);   // another vault's key opens nothing
});
test('offline: the photo is kept on the device and uploads later; Delete all leaves no file', async () => {
  const v = await setUpVault({ iter: ITER }), t = setup({ key: v.key }); t.storage.down = true;
  const a = await t.ph.add({ bytes: img(500, 1) }), b = await t.ph.add({ bytes: img(500, 2), date: '2026-11-17' });
  assert.equal(await t.ph.pending(), 2); assert.equal(t.storage.files.size, 0); assert.deepEqual(await t.ph.image(a.id), img(500, 1));   // opens from the device copy
  t.storage.down = false; assert.deepEqual(await t.ph.flush(), { sent: 2, left: 0 }); assert.equal(t.storage.files.size, 2);
  const del = await t.ph.deleteAll(); assert.deepEqual(del, { removed: 2, filesLeft: 0, queued: 0 }); assert.equal((await t.ph.list()).length, 0); assert.equal(t.storage.files.size, 0);
  assert.ok(b);
});
test('device only: stays off the server, and a warning says there is no backup copy', async () => {
  const v = await setUpVault({ iter: ITER }), t = setup({ key: v.key }); const p = await t.ph.add({ bytes: img(100), deviceOnly: true });
  assert.equal(t.storage.files.size, 0); assert.equal(await t.ph.pending(), 0); assert.match((await t.ph.backupWarning()).say, /only on this phone/);
  assert.deepEqual(await t.ph.image(p.id), img(100));
});
test('delete one: recently deleted for 30 days, Undo brings it back, then the file is purged', async () => {
  const v = await setUpVault({ iter: ITER }), t = setup({ key: v.key }); const p = await t.ph.add({ bytes: img(100) });
  const r = await t.ph.remove(p.id); assert.equal((await t.ph.list()).length, 0); assert.equal((await t.ph.trash()).length, 1); await r.undo(); assert.equal((await t.ph.list()).length, 1);
  await t.ph.remove(p.id); t.day.v = '2027-01-10'; assert.equal(await t.ph.purge(), 0); t.day.v = '2027-01-17'; assert.equal(await t.ph.purge(), 1); assert.equal(t.storage.files.size, 0);
});
test('chaos: 100 runs of offline, failed uploads and the app killed in between: 0 lost photos', async () => {
  const v = await setUpVault({ iter: ITER }); let lost = 0, total = 0;
  for (let run = 0; run < 100; run++) {
    const r = rng(run + 1), storage = memoryStorage(), kv = memoryKv(), server = createMemoryServer({ clock: () => 1000 }); let t = setup({ server, storage, kv, key: v.key }); const added = [];
    for (let i = 0; i < 4; i++) {
      const mode = r(); storage.down = mode < 0.3; storage.failNext = mode > 0.7 ? 1 + Math.floor(r() * 2) : 0;
      const bytes = img(200 + i, run * 10 + i), p = await t.ph.add({ bytes, date: '2026-12-' + String(1 + i).padStart(2, '0') }); added.push([p.id, bytes]);
      if (r() < 0.5) t = setup({ server, storage, kv, key: v.key });                                                 // the app is killed and starts again on the same device
    }
    storage.down = false; storage.failNext = 0; for (let k = 0; k < 3; k++) await t.ph.flush(); t = setup({ server, storage, kv, key: v.key });
    for (const [id, bytes] of added) { total++; const got = await t.ph.image(id); if (!got || Buffer.compare(Buffer.from(got), Buffer.from(bytes))) lost++; }
    assert.equal(await t.ph.pending(), 0, 'run ' + run + ' left a queue');
    await kv.set('skin.photo.x', null);
    for (const [id] of added) await kv.set('skin.photo.' + id, null);                                               // even with the device copy gone, the cloud copy opens
    for (const [id, bytes] of added) assert.deepEqual(await t.ph.image(id), bytes);
  }
  assert.equal(lost, 0); assert.equal(total, 400);
});
test('no sharing level can reach a photo: the rule is written down for the sharing engine', () => {
  assert.equal(SHARING.photos, 'never'); assert.equal(SHARING.partner, 'never'); assert.equal(SHARING.buddy, 'never'); assert.equal(SHARING.circle, 'never');
});
test('the monthly nudge and the default before/after pair', async () => {
  const v = await setUpVault({ iter: ITER }), t = setup({ key: v.key, today: '2026-12-01' });
  assert.equal(await t.ph.nudgeDue(1), true); await t.ph.add({ bytes: img(10), date: '2026-09-01' }); await t.ph.add({ bytes: img(10), date: '2026-12-01' }); assert.equal(await t.ph.nudgeDue(1), false);
  const pair = await t.ph.defaultPair(); assert.equal(pair.before.date, '2026-09-01'); assert.equal(pair.after.date, '2026-12-01');
});
