// Product database, ingredient lists, reaction memory and the routine buddy: made-up data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase, normalise, splitIngredients } from '../database.js';
import { similarity, dupes, reactionWarnings, notable } from '../ingredients.js';
import { createBuddy } from '../buddy.js';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';

const PRODUCT = { code: '12345678', product_name: 'Night cream', brands: 'Sample', quantity: '50 ml', ingredients_text: 'Ingredients: Aqua, Glycerin, Niacinamide, Squalane, Parfum' };
test('the database sends nothing until it is turned on, or while offline', async () => {
  let calls = 0; const fetcher = async () => { calls++; return { ok: true, status: 200, json: async () => ({ status: 1, product: PRODUCT }) }; };
  assert.equal((await createDatabase({ fetcher }).barcode('12345678')).code, 'off');
  assert.equal((await createDatabase({ fetcher, enabled: () => true, online: () => false }).search('cream')).code, 'offline');
  assert.equal((await createDatabase({ fetcher, enabled: () => true }).barcode('12')).code, 'bad_input');
  assert.equal(calls, 0);
  const r = await createDatabase({ fetcher, enabled: () => true }).barcode('12345678'); assert.equal(r.ok, true); assert.equal(r.item.name, 'Night cream, Sample'); assert.equal(calls, 1);
});
test('ingredient lists: split, compared, and notable names', () => {
  const a = splitIngredients(PRODUCT.ingredients_text); assert.deepEqual(a, ['aqua', 'glycerin', 'niacinamide', 'squalane', 'parfum']);
  assert.equal(similarity(a, a), 100); assert.equal(similarity(a, ['zinc', 'clay', 'kaolin']), 0); assert.equal(normalise({}), null);
  assert.equal(dupes({ id: '1', name: 'A', ingredients: a }, [{ id: '2', name: 'B', ingredients: a }]).length, 1);
  assert.deepEqual(notable(a).map((x) => x.label), ['Fragrance']);
});
test('a product sharing an ingredient with one that hurt is pointed out; common bases are not', () => {
  const hurt = { id: '1', name: 'Old serum', ingredients: ['aqua', 'glycerin', 'niacinamide'], reaction: { date: '2027-01-05', what: ['Redness'] } };
  assert.match(reactionWarnings({ id: '2', ingredients: ['niacinamide'] }, [hurt])[0].why, /niacinamide.*redness on 5 Jan/);
  assert.equal(reactionWarnings({ id: '3', ingredients: ['aqua', 'glycerin'] }, [hurt]).length, 0);
});
test('buddy: nothing is seen until both switch on, then only streak and done; one nudge a day', async () => {
  const server = createMemoryServer({ clock: () => 1 });
  const person = (uid, other) => { const store = createStore({ backend: createMemoryBackend({ server, clock: () => 1 }) }); store.plug({ session: () => ({ uid, hid: 'h1' }), permit: () => true }); return createBuddy({ store, today: () => '2027-01-05', me: () => uid, other: () => ({ uid: other, name: other }) }); };
  const a = person('alex', 'sam'), s = person('sam', 'alex');
  await a.set(true); assert.equal((await a.state()).mutual, false);
  await s.set(true); await s.publish(4, true);
  const st = await a.state(); assert.equal(st.mutual, true); assert.equal(st.streak, 4); assert.equal(st.done, true);
  assert.equal((await a.nudge()).ok, true); assert.equal((await a.nudge()).ok, false);
});

test('a face photo is never sent without a yes, and the whole photo never at all', async () => {
  const { createServices } = await import('../index.js'); const { memoryKv } = await import('../../../data/sync/kv.js'); const sent = [];
  const svc = createServices({ kv: memoryKv(), transport: async (p, b) => { if (/capabilities/.test(p)) return { ai: true }; sent.push(b); return { result: { notes: ['Some redness.'] } }; } });
  await svc.setFlag('face', true);
  assert.equal((await svc.face({ image: 'x', date: '2027-01-05' })).code, 'consent_required'); assert.equal(sent.length, 0);
  assert.equal((await svc.face({ image: 'x', date: '2027-01-05', confirmed: true })).ok, true); assert.equal(sent.length, 1);
});
