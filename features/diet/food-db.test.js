import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFoodDb, fromOff, fromFdc } from './food-db.js';
import { createServices } from './services.js';
import { memoryKv } from '../../data/sync/kv.js';

const OFF_P = { code: '123', product_name: 'Oat bar', brands: 'Acme', serving_quantity: 40, states_tags: ['en:ingredients-completed'], allergens_tags: ['en:gluten'], traces_tags: ['en:nuts'], nutriments: { 'energy-kcal_100g': 400, proteins_100g: 8, carbohydrates_100g: 60, fat_100g: 14, fiber_100g: 6, sodium_100g: 0.2, magnesium_100g: 0.11, 'vitamin-a_100g': 0.00009 } };
const FDC_P = { description: 'SPINACH, RAW', dataType: 'SR Legacy', foodNutrients: [{ nutrientNumber: '208', value: 23 }, { nutrientNumber: '203', value: 2.9 }, { nutrientNumber: '303', value: 2.71 }, { nutrientNumber: '430', value: 483 }] };
const res = (body, status = 200) => ({ ok: status < 300, status, json: async () => body });

test('Open Food Facts: grams become the right units, warnings map to the declared allergens', () => {
  const f = fromOff(OFF_P); assert.equal(f.name, 'Oat bar, Acme'); assert.equal(f.sodium, 200); assert.equal(f.micros.magnesium, 110); assert.equal(f.micros.vitaminA, 90); assert.deepEqual(f.allergens, ['wheat']); assert.deepEqual(f.mayContain, ['treenuts']); assert.equal(f.defaultQty, 40);
});
test('an unfinished entry with an empty allergen list stays unknown, never "none"; FoodData Central never lists allergens', () => {
  assert.equal(fromOff({ ...OFF_P, states_tags: [], allergens_tags: [], traces_tags: [] }).allergens, undefined);
  const u = fromFdc(FDC_P); assert.equal(u.allergens, undefined); assert.equal(u.name, 'Spinach, raw'); assert.equal(u.calories, 23); assert.equal(u.iron, 2.71); assert.equal(u.micros.vitaminK, 483);
});
test('search asks both, one failing never hides the other, a 429 is a rate limit, and the second identical search is cached', async () => {
  const urls = []; let bad = false;
  const db = createFoodDb({ fetchFn: async (u) => { urls.push(u); if (/openfoodfacts/.test(u)) return bad ? res({}, 503) : res({ products: [OFF_P] }); return res({ foods: [FDC_P] }); } });
  const a = await db.search('oat'); assert.equal(a.items.length, 2); assert.equal(a.partial, false); assert.match(urls.join(' '), /api_key=DEMO_KEY/);
  await db.search('oat'); assert.equal(urls.length, 2);
  bad = true; const b = await db.search('spinach'); assert.equal(b.partial, true); assert.equal(b.items.length, 1);
  const limited = createFoodDb({ fetchFn: async () => res({}, 429) }); await assert.rejects(() => limited.search('oat'), (e) => e.code === 'rate_limited');
});
test('the switches gate everything: search and the barcode lookup are on by default (CEO 2026-12-23/25), each sends only the words or the number; off sends nothing', async () => {
  const sent = [], s = createServices({ transport: async () => ({ ai: false, food: false }), kv: memoryKv(), fetchFn: async (u) => { sent.push(u); return res({ status: 1, product: OFF_P }); } });
  assert.equal((await s.setFlag('fooddb', false)).ok, true); assert.equal((await s.dbSearch({ q: 'oat' })).code, 'not_configured'); assert.equal(sent.length, 0, 'search off: nothing sent'); assert.equal((await s.setFlag('fooddb', true)).ok, true);
  await s.dbSearch({ q: 'oat milk' }); assert.ok(sent.length >= 1 && sent.every((u) => /search_terms=oat%20milk|query=oat%20milk/.test(u) && !/uid|user|email/i.test(u)), 'only the words'); sent.length = 0; assert.equal((await s.setFlag('fooddb', false)).ok, true);
  assert.equal((await s.setFlag('offbarcode', false)).ok, true); assert.equal((await s.barcode({ code: '5012345678900' })).code, 'not_configured'); assert.equal(sent.length, 0, 'turned off: nothing sent');
  assert.equal((await s.setFlag('offbarcode', true)).ok, true); const r0 = await s.barcode({ code: '5012345678900' }); assert.equal(r0.ok, true); assert.equal(sent.length, 1); assert.match(sent[0], /^https:\/\/world\.openfoodfacts\.org\/api\/v2\/product\/5012345678900\?/); assert.doesNotMatch(sent[0], /uid|user|email|[?&](name|q)=/i, 'only the barcode');
  sent.length = 0; assert.equal((await s.setFlag('offbarcode', false)).ok, true); assert.equal((await s.setFlag('fooddb', true)).ok, true); const r = await s.barcode({ code: '5012345678900' }); assert.equal(r.ok, true); assert.equal(r.item.micros.magnesium, 110); assert.equal(sent.length, 1);
});
