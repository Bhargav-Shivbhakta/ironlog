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

function person(server, uid) {
  const bus = createBus({ now: () => 1 }), backend = createMemoryBackend({ server, clock: () => 900 }); let n = 0;
  const store = createStore({ backend, bus, ids: () => uid + 'i' + ++n }); store.plug({ session: () => ({ uid, hid: 'h1' }), permit: () => false });
  let k = 0; return createBudget({ store, bus, today: () => '2026-12-26', now: () => 5000, me: uid, partner: uid === 'ann' ? 'sam' : 'ann', ids: () => uid + 'r' + ++k });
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
