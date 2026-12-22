import { recipeItems } from '../shop-capture.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServices, validBarcode, productFromOff } from '../services.js';
import { planReceipt, matchProduct } from '../receipts.js';
import { fromOpenFoodFacts, checkProduct } from '../allergens.js';
import { makeGrocery } from './harness.js';
import { SAMPLE_PRODUCTS } from './fixtures.js';

const memKv = () => { const m = new Map(); return { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); } }; };
const OFFJ = { status: 1, product: { product_name: 'Crunchy Peanut Butter', brands: 'Acme', quantity: '340 g', product_quantity: '340', product_quantity_unit: 'g', categories_tags: ['en:spreads'], allergens_tags: ['en:peanuts', 'en:soybeans'], traces_tags: ['en:nuts'], states_tags: [], nutriments: { 'energy-kcal_100g': 600, proteins_100g: 25 } } };

test('barcode: check digit', () => { assert.equal(validBarcode('4006381333931'), '4006381333931'); assert.equal(validBarcode('4006381333932'), null); assert.equal(validBarcode('12'), null); assert.equal(validBarcode('036000291452'), '036000291452'); });
test('barcode: Open Food Facts answer becomes a product with allergen tags and a source', async () => {
  const kv = memKv(), s = createServices({ fetchJson: async () => OFFJ, kv, online: () => true }); const r = await s.barcode('4006381333931');
  assert.ok(r.ok); assert.deepEqual(r.product.allergens, ['peanuts', 'soy']); assert.deepEqual(r.product.mayContain, ['tree-nuts']); assert.equal(r.product.allergenSource, 'barcode'); assert.equal(r.product.purchaseQty, 340);
  assert.equal(checkProduct(r.product, ['peanuts']).level, 'stop'); assert.match(checkProduct(r.product, ['sesame']).text, /check the label/i);
  const again = await createServices({ fetchJson: async () => { throw new Error('no'); }, kv, online: () => false }).barcode('4006381333931'); assert.ok(again.cached);
});
test('barcode: every error has a plain message and a fallback', async () => {
  const mk = (f, on = true) => createServices({ fetchJson: f, kv: memKv(), online: () => on });
  assert.equal((await mk(async () => OFFJ).barcode('123')).code, 'badcode');
  assert.equal((await mk(async () => ({ status: 0 })).barcode('4006381333931')).code, 'notfound');
  assert.equal((await mk(async () => ({ status: 1 })).barcode('4006381333931')).code, 'unreadable');
  const off = await mk(null, false).barcode('4006381333931'); assert.equal(off.code, 'offline'); assert.equal(off.fallback, 'queue'); assert.equal(off.barcode, '4006381333931');
  assert.equal((await mk(async () => { throw Object.assign(new Error('x'), { status: 429 }); }).barcode('4006381333931')).code, 'busy');
  assert.equal((await mk(async () => { throw Object.assign(new Error('x'), { status: 503 }); }).barcode('4006381333931')).code, 'server');
  assert.equal((await mk(() => new Promise(() => {})).barcode('4006381333931').catch(() => ({ code: 'hang' }))).code, 'timeout');
}, { timeout: 20000 });
test('OFF with no allergen data is "unknown", never clear', () => {
  assert.equal(fromOpenFoodFacts({ product_name: 'x' }).allergenSource, null); assert.equal(fromOpenFoodFacts({ allergens_tags: [], traces_tags: [] }).allergenSource, null);
  assert.equal(fromOpenFoodFacts({ allergens_tags: [], traces_tags: [], states_tags: ['en:ingredients-completed'] }).allergenSource, 'barcode');
  assert.equal(checkProduct({ allergenSource: null }, ['milk']).level, 'stop'); assert.equal(checkProduct({ allergenSource: null }, []).level, 'unknown');
});
test('switches: receipts and AI stay off until the key exists and the person turns them on', async () => {
  const calls = []; const kv = memKv(), s = createServices({ call: async (n, p) => { calls.push(n); if (n === 'grocery.status') return { receipts: true, ai: false }; return { store: 'Shop', total: 5, lines: [{ text: 'EGGS 12', qty: 1, unitPrice: 5 }] }; }, kv });
  assert.equal((await s.receipt({ image: { base64: 'AAAA' } })).code, 'off');
  await s.setToggle('receipts', true); await s.setToggle('ai', true); assert.equal((await s.receipt({ image: { base64: 'AAAA' } })).code, 'nokey'); assert.deepEqual(calls, []);
  await s.refresh(); const r = await s.receipt({ image: { base64: 'AAAA' } }); assert.ok(r.ok); assert.equal(r.receipt.lines.length, 1);
  const nk = await s.listFromText('tacos for four', {}); assert.equal(nk.source, 'rules'); assert.ok(nk.note);
  assert.deepEqual((await s.settingsRows()).map((x) => [x.name, x.enabled]), [['barcode', true], ['receipts', true], ['ai', false], ['photo', false], ['offers', false], ['helper', false]]);
});
test('receipt errors: offline queues the photo, limit, bad reply, too big', async () => {
  const kv = memKv(); let on = false, mode = 'ok';
  const s = createServices({ call: async (n) => { if (n === 'grocery.status') return { receipts: true, ai: true }; if (mode === 'limit') throw Object.assign(new Error(), { code: 'functions/resource-exhausted' }); if (mode === 'empty') return { lines: [] }; return { lines: [{ text: 'MILK', qty: 1, unitPrice: 2 }] }; }, kv, online: () => on });
  on = true; await s.setToggle('receipts', true); await s.refresh(); on = false;
  const q = await s.receipt({ image: { base64: 'AAAA' } }); assert.equal(q.code, 'offline'); assert.ok(q.queued); assert.equal((await s.queued()).length, 1);
  on = true; const d = await s.drain(); assert.equal(d.length, 1); assert.ok(d[0].result.ok); assert.equal((await s.queued()).length, 0);
  mode = 'limit'; assert.equal((await s.receipt({ image: { base64: 'AAAA' } })).code, 'limit'); mode = 'empty'; assert.equal((await s.receipt({ image: { base64: 'AAAA' } })).code, 'unreadable');
  assert.equal((await s.receipt({ image: { base64: 'A'.repeat(3 * 1024 * 1024) } })).code, 'toobig'); assert.equal((await s.receipt({})).code, 'unreadable');
});
test('AI list: rules first, the door for "tacos for four", rules again when the door fails', async () => {
  let fail = false, n = 0; const kv = memKv(), s = createServices({ call: async (name) => { if (name === 'grocery.status') return { ai: true }; n++; if (fail) throw Object.assign(new Error(), { code: 'unavailable' }); return { proposal: { lines: [{ name: 'Tortillas', qty: 8 }, { name: 'Beef mince', qty: 1, unit: 'lb' }] }, usage: { left: 19 } }; }, kv, online: () => true });
  await s.setToggle('ai', true); await s.refresh();
  const a = await s.listFromText('milk, eggs 2'); assert.equal(a.source, 'rules'); assert.equal(n, 0);
  const b = await s.listFromText('tacos for four'); assert.equal(b.source, 'ai'); assert.equal(b.lines.length, 2); assert.equal(b.usage.left, 19);
  fail = true; const c = await s.listFromText('tacos for four, milk'); assert.equal(c.source, 'rules'); assert.ok(c.note); const d = await s.listFromText(''); assert.equal(d.ok, false);
});
test('receipt: matched to products, total checked, nothing changes until Confirm, one Undo', async () => {
  const { g } = await makeGrocery(); const { lines } = await g.ensureWeek(1), products = await g.products();
  assert.equal(matchProduct('ORG OAT MILK 1L', products).product.id, 'p-milk'); assert.equal(matchProduct('BATTERIES', products), null);
  const plan = planReceipt({ store: 'Supermarket', date: '2026-12-17', total: 9.4, lines: [{ text: 'OAT MILK 1L', qty: 2, unitPrice: 1.8 }, { text: 'EGGS 12 PACK', qty: 1, unitPrice: 4.2 }, { text: 'CANDLES', qty: 1, unitPrice: 1.6 }] }, products, lines);
  assert.equal(plan.sum, 9.4); assert.equal(plan.checkTotal, false); assert.equal(plan.unmatched, 1); assert.equal((await g.pantryMap())['p-milk'], undefined);
  const r = await g.applyReceipt(plan); assert.equal(r.count, 3); const pm = await g.pantryMap(); assert.equal(pm['p-milk'].onHand, 2); assert.equal(pm['p-eggs'].onHand, 12);
  assert.equal((await g.linesOf(1)).find((x) => x.productId === 'p-milk').actualPrice, 1.8); assert.ok((await g.linesOf(1)).some((x) => x.name === 'CANDLES' && x.purchasedQty === 1));
  await r.undo(); assert.equal(((await g.pantryMap())['p-milk'] || {}).onHand || 0, 0); assert.equal((await g.linesOf(1)).some((x) => x.name === 'CANDLES'), false);
  const bad = planReceipt({ total: 20, lines: [{ text: 'OAT MILK', qty: 1, unitPrice: 2 }] }, products, lines); assert.equal(bad.checkTotal, true);
});

test('barcode: a code the food database does not know is looked for in the household and care ones', async () => {
  const asked = [], s = createServices({ kv: memKv(), online: () => true, fetchJson: async (u) => { asked.push(new URL(u).host); return u.includes('openbeautyfacts') ? { status: 1, product: { product_name: 'Hand soap' } } : { status: 0 }; } });
  const r = await s.barcode('4006381333931'); assert.ok(r.ok); assert.equal(r.source, 'Open Beauty Facts'); assert.equal(r.product.category, 'skin');
  assert.deepEqual(asked, ['world.openfoodfacts.org', 'world.openproductsfacts.org', 'world.openbeautyfacts.org']);
});
test('a recipe by link goes through the server; a measure from the assistant is one thing to buy', async () => {
  const calls = [], s = createServices({ call: async (n, p) => { calls.push([n, p]); return n === 'grocery.status' ? { ai: true } : n === 'recipe.fetch' ? { title: 'Dal', ingredients: ['200 g lentils (split)', '2 onions, chopped'], text: '' } : { proposal: { lines: [{ name: 'Lentils', qty: 200, unit: 'g' }, { name: 'Onions', qty: 2 }] } }; }, kv: memKv(), online: () => true });
  const r = await s.recipeLink('https://example.com/dal'); assert.deepEqual(r.ingredients, ['200 g lentils (split)', '2 onions, chopped']);
  assert.deepEqual(recipeItems(r.ingredients).map((i) => [i.name, i.qty, i.note]), [['Lentils', 1, '200 g'], ['Onions', 2, '']]);
  await s.setToggle('ai', true); await s.refresh();
  const a = await s.listFromText('dal for four', { useAi: true }); assert.deepEqual(a.lines.map((l) => [l.name, l.qty, l.note]), [['Lentils', 1, '200 g'], ['Onions', 2, '']]);
});
