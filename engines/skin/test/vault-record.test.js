// The vault record (locked key + salt): where it lives, the copy from the old place, and each step of making a new recovery key.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { memoryKv } from '../../../data/sync/kv.js';
import { createSkin } from '../engine.js';
import { memoryKeystore, setUpVault, openVault, rotateFromSpare } from '../vault.js';
import { memoryStorage } from '../storage.js';

function setup(io = {}, more = {}) {
  const server = createMemoryServer({ clock: () => 1000 }), bus = createBus({ now: () => 1 }), store = createStore({ backend: createMemoryBackend({ server, clock: () => 900 }), bus, ids: () => 'i' + Math.random().toString(36).slice(2) });
  store.plug({ session: () => ({ uid: 'ann', hid: 'h1' }) });
  const engine = createSkin({ store, bus, today: () => '2026-12-21', kv: memoryKv(), uid: () => 'ann', keystore: memoryKeystore(), storage: memoryStorage(), io, ...more });
  const doc = async (kind) => { const r = await store.get({ kind, id: 'vault' }); return r && !r.deleted && r.json ? JSON.parse(r.json) : null; };
  return { engine, store, doc, bus };
}
const opens = async (d, key) => !!(await openVault(d, key));
const PNG = Uint8Array.from([1, 2, 3, 4, 5]);

test('a new vault is written to skinVault only, never to skinPlan', async () => {
  const t = setup(), r = await t.engine.vaultCreate(); assert.ok(r.ok);
  assert.ok(await opens(await t.doc('skinVault'), r.recovery)); assert.equal(await t.doc('skinPlan'), null);
});
test('a vault record at the old place is copied over, and the old one is left alone', async () => {
  const t = setup(), v = await setUpVault(); await t.store.create('skinPlan', { json: JSON.stringify(v.doc) }, { id: 'vault' });
  assert.equal(await t.engine.vaultState(), 'locked');
  assert.deepEqual(await t.doc('skinVault'), v.doc); assert.deepEqual(await t.doc('skinPlan'), v.doc);
  assert.ok((await t.engine.vaultUnlock(v.recovery)).ok); assert.equal((await t.engine.vaultCreate()).ok, false);
});
test('new recovery key, step by step: the old key works until the new one is confirmed', async () => {
  const t = setup(), first = (await t.engine.vaultCreate()).recovery; const p = await t.engine.photos.add({ bytes: PNG });
  const before = await t.doc('skinVault');
  // confirm with nothing made
  assert.equal((await t.engine.vaultNewKeyConfirm()).ok, false);
  // a wrong current key makes nothing
  assert.equal((await t.engine.vaultNewKey('0000-0000-0000-0000-0000')).ok, false); assert.equal((await t.engine.vaultNewKeyConfirm()).ok, false); assert.deepEqual(await t.doc('skinVault'), before);
  // made and shown: a different key, nothing written, the old one still opens
  const made = await t.engine.vaultNewKey(first); assert.ok(made.ok); assert.match(made.recovery, /^([0-9A-HJKMNP-TV-Z]{4}-){4}[0-9A-HJKMNP-TV-Z]{4}$/); assert.notEqual(made.recovery, first);
  assert.deepEqual(await t.doc('skinVault'), before); assert.ok(await opens(await t.doc('skinVault'), first)); assert.equal(await opens(await t.doc('skinVault'), made.recovery), false);
  // closed without saving: nothing changes
  t.engine.vaultNewKeyCancel(); assert.equal((await t.engine.vaultNewKeyConfirm()).ok, false); assert.deepEqual(await t.doc('skinVault'), before);
  // made again and confirmed: now only the new key opens, and the photos still open
  const next = await t.engine.vaultNewKey(first); assert.ok((await t.engine.vaultNewKeyConfirm()).ok);
  assert.ok(await opens(await t.doc('skinVault'), next.recovery)); assert.equal(await opens(await t.doc('skinVault'), first), false); assert.equal(await opens(await t.doc('skinVault'), made.recovery), false);
  await t.engine.vaultLock(); assert.equal((await t.engine.vaultUnlock(first)).ok, false); assert.ok((await t.engine.vaultUnlock(next.recovery)).ok); assert.deepEqual(await t.engine.photos.image(p.id), PNG);
});
test('confirming a new key removes the old copy, so the old key cannot be used on it', async () => {
  const t = setup(), v = await setUpVault(); await t.store.create('skinPlan', { json: JSON.stringify(v.doc) }, { id: 'vault' });
  await t.engine.vaultState(); await t.engine.vaultNewKey(v.recovery); assert.ok(await t.doc('skinPlan'));
  await t.engine.vaultNewKeyConfirm(); assert.equal(await t.doc('skinPlan'), null);
});
test('delete everything removes the vault record at both places', async () => {
  const t = setup(), v = await setUpVault(); await t.store.create('skinPlan', { json: JSON.stringify(v.doc) }, { id: 'vault' });
  await t.engine.vaultState(); await t.engine.deleteAll(); assert.equal(await t.doc('skinVault'), null); assert.equal(await t.doc('skinPlan'), null); assert.equal(await t.engine.vaultState(), 'none');
});
test('lost key: an unlocked device makes a new one after a fresh sign-in; a locked one cannot', async () => {
  let asked = [];
  const t = setup({ reauth: async (pw) => { asked.push(pw); if (pw !== 'right') throw new Error('wrong password'); } });
  const lost = (await t.engine.vaultCreate()).recovery, p = await t.engine.photos.add({ bytes: PNG }), before = await t.doc('skinVault');
  assert.equal(await t.engine.vaultCanRekey(), true);
  assert.equal((await t.engine.vaultNewKeyHere('nope')).ok, false); assert.equal((await t.engine.vaultNewKeyConfirm()).ok, false); assert.deepEqual(await t.doc('skinVault'), before);
  const made = await t.engine.vaultNewKeyHere('right'); assert.ok(made.ok); assert.deepEqual(asked, ['nope', 'right']);
  assert.deepEqual(await t.doc('skinVault'), before, 'nothing is written until it is confirmed'); assert.ok(await opens(before, lost));
  assert.ok((await t.engine.vaultNewKeyConfirm()).ok); const after = await t.doc('skinVault');
  assert.ok(await opens(after, made.recovery)); assert.equal(await opens(after, lost), false);
  await t.engine.vaultLock(); assert.equal(await t.engine.vaultCanRekey(), false); assert.equal((await t.engine.vaultNewKeyHere('right')).ok, false);
  assert.ok((await t.engine.vaultUnlock(made.recovery)).ok); assert.deepEqual(await t.engine.photos.image(p.id), PNG); assert.equal(await t.engine.vaultCanRekey(), true);
});
test('a spare from another vault is never used', async () => {
  const a = await setUpVault(), b = await setUpVault(); assert.equal(await rotateFromSpare(b.doc, a.spare), null); assert.ok(await rotateFromSpare(a.doc, a.spare));
});

test('the spare is in memory only: gone after sign-out, after 15 minutes hidden, and in a new engine; Lock is covered above', async () => {
  let t0 = 1000; const page = Object.assign(new EventTarget(), { visibilityState: 'visible' }), turn = (v) => { page.visibilityState = v; page.dispatchEvent(new Event('visibilitychange')); };
  const stored = [], keystore = memoryKeystore(), spy = { get: keystore.get, clear: keystore.clear, set: async (x) => { stored.push(x); await keystore.set(x); } };
  const t = setup({ reauth: async () => {} }, { page, now: () => t0, keystore: spy }), key = (await t.engine.vaultCreate()).recovery;
  assert.equal(stored.length, 1); assert.equal(stored[0].type, 'secret'); assert.equal(stored[0].extractable, false);      // only the non-extractable key is stored
  const again = async () => { await t.engine.vaultLock(); assert.ok((await t.engine.vaultUnlock(key)).ok); assert.equal(await t.engine.vaultCanRekey(), true); };
  turn('hidden'); t0 += 14 * 60000; turn('visible'); assert.equal(await t.engine.vaultCanRekey(), true, 'a short absence keeps it');
  turn('hidden'); t0 += 15 * 60000; assert.equal(await t.engine.vaultCanRekey(), false, 'still hidden'); turn('visible'); assert.equal(await t.engine.vaultCanRekey(), false);
  assert.equal(await t.engine.vaultState(), 'open', 'the photos stay open; only the spare is gone'); assert.equal((await t.engine.vaultNewKeyHere('x')).ok, false);
  await again(); t.bus.emit('session.changed', { uid: null }); await t.bus.idle(); assert.equal(await t.engine.vaultCanRekey(), false, 'sign-out');
  await again(); assert.equal((await t.engine.vaultNewKeyHere('x')).ok, true); t.bus.emit('session.changed', { uid: null }); await t.bus.idle(); assert.equal((await t.engine.vaultNewKeyConfirm()).ok, false, 'a waiting new key goes too');
});

test('Lock clears the spare: the key coming back afterwards does not bring the spare with it', async () => {
  const keystore = memoryKeystore(), t = setup({ reauth: async () => {} }, { keystore });
  await t.engine.vaultCreate(); const key = await keystore.get(); assert.equal(await t.engine.vaultCanRekey(), true);
  await t.engine.vaultLock(); await keystore.set(key);          // as when another tab unlocks: the stored key is back, shared by both
  assert.equal(await t.engine.vaultState(), 'open'); assert.equal(await t.engine.vaultCanRekey(), false); assert.equal((await t.engine.vaultNewKeyHere('x')).ok, false);
});
