// BUD-251 (launch check 2026-12-26): a new account gets the default categories once, with Undo; a second person in the household gets only their own
// side (shared is once per household); deleting them all never brings them back; a side that already has categories is left alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { createBudget } from '../engine.js';
import { seedDefaults } from '../seed.js';
import { DEFAULT_PERSONAL_CATEGORIES, DEFAULT_SHARED_CATEGORIES } from '../core.js';

function person(server, uid, { online = true, household } = {}) {
  const bus = createBus({ now: () => 1 }), backend = createMemoryBackend({ server, clock: () => 900, online }); let n = 0;
  const store = createStore({ backend, bus, ids: () => uid + 'i' + ++n }); store.plug({ session: () => ({ uid, hid: 'h1' }), permit: () => false, ...(household ? { household } : {}) });
  let k = 0; const b = createBudget({ store, bus, today: () => '2026-12-26', now: () => 5000, me: uid, partner: uid === 'ann' ? 'sam' : 'ann', ids: () => uid + 'r' + ++k }); b.backend = backend; return b;
}
const names = async (b, sc) => (await b.book())[sc].categories.map((c) => c.name);

test('first open: both sides get the defaults, in order, once; Undo takes them away; never again', async () => {
  const server = createMemoryServer({ clock: () => 1000 }), ann = person(server, 'ann');
  const r = await seedDefaults(ann); assert.equal(r.added, DEFAULT_PERSONAL_CATEGORIES.length + DEFAULT_SHARED_CATEGORIES.length); assert.match(r.msg, /^Added 16 starter categories$/);
  assert.deepEqual(await names(ann, 'personal'), DEFAULT_PERSONAL_CATEGORIES); assert.deepEqual(await names(ann, 'shared'), DEFAULT_SHARED_CATEGORIES);
  assert.deepEqual((await ann.bookWin()).personal.categories.map((c) => c.name), DEFAULT_PERSONAL_CATEGORIES, 'the window the widget reads has them too, in order');
  assert.equal(await seedDefaults(ann), null, 'a second open adds nothing');
  await r.undo(); assert.deepEqual(await names(ann, 'personal'), []); assert.deepEqual(await names(ann, 'shared'), []);
  assert.equal(await seedDefaults(ann), null, 'after Undo (or deleting them all) they never come back');
});
test('the partner gets their own side only; the shared side was seeded by whoever came first', async () => {
  const server = createMemoryServer({ clock: () => 1000 }), ann = person(server, 'ann'), sam = person(server, 'sam');
  await seedDefaults(ann); const r = await seedDefaults(sam);
  assert.equal(r.added, DEFAULT_PERSONAL_CATEGORIES.length); assert.deepEqual(await names(sam, 'personal'), DEFAULT_PERSONAL_CATEGORIES);
  assert.equal((await names(sam, 'shared')).length, DEFAULT_SHARED_CATEGORIES.length, 'one shared set, not two');
});
test('a side that already has categories (old data) is left alone, and only flagged', async () => {
  const server = createMemoryServer({ clock: () => 1000 }), ann = person(server, 'ann');
  await ann.put('categories', 'personal', { name: 'Coffee', budget: 0, color: '#111' }, 'c1');
  const r = await seedDefaults(ann); assert.equal(r.added, DEFAULT_SHARED_CATEGORIES.length); assert.deepEqual(await names(ann, 'personal'), ['Coffee']);
  assert.equal(await seedDefaults(ann), null);
});

// verifier 2026-12-26 (verify-ff offline-newdevice.mjs): an existing person's new phone, offline at first open, must not add a second set
test('offline on a new device (empty cache): nothing is seeded, nothing flagged; the old categories stay alone after sync', async () => {
  const server = createMemoryServer({ clock: () => 1000 }), ann = person(server, 'ann');
  await ann.put('categories', 'personal', { name: 'Coffee', budget: 0, color: '#111' }, 'c1'); await ann.put('categories', 'shared', { name: 'Rent', budget: 0, color: '#222' }, 'c2');
  const phone = person(server, 'ann', { online: false });
  assert.equal(await seedDefaults(phone), null, 'offline: the server cannot say there are none');
  await phone.backend.setOnline(true); await new Promise((r) => setTimeout(r, 50));
  const later = person(server, 'ann');
  assert.deepEqual(await names(later, 'personal'), ['Coffee']); assert.deepEqual(await names(later, 'shared'), ['Rent']);
});
test('a failed server read seeds nothing', async () => {
  const server = createMemoryServer({ clock: () => 1000 }), ann = person(server, 'ann');
  const real = ann.backend.query; ann.backend.query = async () => { throw Object.assign(new Error('unavailable'), { code: 'unavailable' }); };
  assert.equal(await seedDefaults(ann), null); ann.backend.query = real;
  assert.deepEqual(await names(ann, 'personal'), []); assert.deepEqual(await names(ann, 'shared'), []);
});
test('joined a household without edit: only my own side; the household\'s categories and flag are never written (A9)', async () => {
  const server = createMemoryServer({ clock: () => 1000 }), refused = [];
  const sam = person(server, 'sam', { household: (kind, id) => { refused.push(kind + '/' + id); return false; } });
  const writes = []; for (const k of ['create', 'update']) { const f = sam.store[k]; sam.store[k] = async (...a) => { writes.push(k + ' ' + (k === 'create' ? a[0] + (a[2] && a[2].owner === null ? ' (household)' : '') : a[0].kind + (a[0].owner === null ? ' (household)' : ''))); return f(...a); }; }
  const r = await seedDefaults(sam);
  assert.equal(r.added, DEFAULT_PERSONAL_CATEGORIES.length); assert.deepEqual(await names(sam, 'shared'), []);
  assert.ok(!writes.some((w) => /household/.test(w)), 'no write to the household: ' + writes.join(', '));
  assert.equal(await seedDefaults(sam), null, 'and the next open reads its flag and stops (no retry on every open)');
});
