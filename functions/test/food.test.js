'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { testCtx, req } = require('./support/ctx');
const off = require('../adapters/openfoodfacts'); const fs = require('../adapters/fatsecret'); const food = require('../adapters/food');
const code = async (p) => { try { await p; return null; } catch (e) { return e.code; } };
const flags = (o = {}) => ({ adapters: { openfoodfacts: { enabled: true }, ...o } });
const mkOff = (responses, f) => testCtx({ secrets: { OFF_CONTACT: 'ops@example.test' }, responses, flags: f || flags() });
const OFFP = { code: '3017620422003', status: 1, status_verbose: 'product found', product: { product_name: 'Hazelnut spread', brands: 'Sample Brand,Other', serving_size: '15 g', serving_quantity: 15, nutriments: { 'energy-kcal_100g': 539, proteins_100g: 6.3, carbohydrates_100g: 57.5, fat_100g: 30.9, fiber_100g: 0, sugars_100g: 56.3, sodium_100g: 0.0428 } } };
test('off: barcode lookup request shape (v2 product, fields, custom User-Agent), normalised per-100 g values, cached 7 days', async () => {
  const ctx = mkOff([{ json: OFFP }]); const r = await off.barcode(ctx, '3017620422003');
  assert.equal(r.name, 'Hazelnut spread'); assert.equal(r.brand, 'Sample Brand'); assert.deepEqual(r.per100, { kcal: 539, proteinG: 6.3, carbG: 57.5, fatG: 30.9, fiberG: 0, sugarG: 56.3, sodiumMg: 43 }); assert.deepEqual(r.serving, { g: 15, desc: '15 g' });
  const c = ctx._.calls[0]; assert.match(c.url, /^https:\/\/world\.openfoodfacts\.org\/api\/v2\/product\/3017620422003\?fields=/); assert.equal(c.init.headers['user-agent'], 'HomeHub/1.0 (ops@example.test)');
  assert.equal((await off.barcode(ctx, '3017620422003')).cached, true); assert.equal(ctx._.calls.length, 1); ctx._.clock.t += 8 * 86400e3; ctx._.queue.push({ json: OFFP }); await off.barcode(ctx, '3017620422003'); assert.equal(ctx._.calls.length, 2, 'after 7 days refetch');
});
test('off: not found (status 0 / 404) is cached as not found; bad barcode shape and switched-off adapter refuse without a call', async () => {
  const ctx = mkOff([{ json: { code: '123456789012', status: 0, status_verbose: 'product not found' } }]); assert.equal(await code(off.barcode(ctx, '123456789012')), 'food.notFound'); assert.equal(await code(off.barcode(ctx, '123456789012')), 'food.notFound'); assert.equal(ctx._.calls.length, 1);
  assert.equal(await code(off.barcode(mkOff([{ status: 404 }]), '123456789012')), 'food.notFound'); assert.equal(await code(off.barcode(ctx, 'abc')), 'input.invalid'); assert.equal(await code(off.barcode(mkOff([], {}), '3017620422003')), 'food.off');
});
test('off: errors. 503/429 rate limit, down, malformed; a stale cached answer is served instead of an error', async () => {
  for (const [resp, want] of [[{ status: 503 }, 'food.rateLimited'], [{ status: 429 }, 'food.rateLimited'], [{ status: 500 }, 'food.down'], [{ throw: 'AbortError' }, 'food.down'], [{ status: 200, text: '<html>' }, 'food.malformed'], [{ status: 200, json: { status: 1 } }, 'food.malformed']]) assert.equal(await code(off.barcode(mkOff([resp, resp]), '3017620422003')), want, JSON.stringify(resp));
  const ctx = mkOff([{ json: OFFP }, { status: 503 }, { status: 503 }]); await off.barcode(ctx, '3017620422003'); ctx._.clock.t += 10 * 86400e3; const r = await off.barcode(ctx, '3017620422003'); assert.equal(r.stale, true); assert.equal(r.name, 'Hazelnut spread');
});
test('off: our own throttle stays under OFF\'s per-IP limits (product 10/min, search 6/min) and answers with a rate code, not a ban', async () => {
  const ctx = mkOff(Array.from({ length: 12 }, () => ({ json: OFFP }))); let n = 0; for (let i = 0; i < 11; i++) { ctx._.db.store.delete('caches/off_x'); try { await off.barcode(ctx, String(30000000 + i)); n++; } catch (e) { assert.equal(e.code, 'food.rateLimited'); } } assert.equal(n, 10);
  const s = mkOff(Array.from({ length: 8 }, () => ({ json: { products: [{ code: '1', product_name: 'Oats', nutriments: { 'energy-kcal_100g': 370 } }] } }))); let k = 0; for (let i = 0; i < 7; i++) try { await off.search(s, `oats${i}`); k++; } catch (e) { assert.equal(e.code, 'food.rateLimited'); } assert.equal(k, 6);
});
test('off: search request shape, term cleaning, results normalised (unusable ones dropped), cached', async () => {
  const ctx = mkOff([{ json: { count: 2, products: [{ code: '1', product_name: 'Rolled oats', nutriments: { 'energy-kcal_100g': 372, proteins_100g: 13 } }, { code: '2' }, { code: '3', product_name: 'Oat drink', nutriments: { energy_100g: 180 } }] } }]);
  const r = await off.search(ctx, 'oats; DROP TABLE'); assert.equal(r.items.length, 2); assert.equal(r.items[1].per100.kcal, 43); assert.match(ctx._.calls[0].url, /\/cgi\/search\.pl\?search_terms=oats%20%20DROP%20TABLE&search_simple=1&action=process&json=1&page_size=15/);
  assert.equal((await off.search(ctx, 'oats; DROP TABLE')).cached, true); assert.equal(await code(off.search(ctx, 'a')), 'input.invalid'); assert.equal(await code(off.search(mkOff([{ json: { products: 'x' } }]), 'rice')), 'food.malformed');
});
// ---- FatSecret ----
const FS = { FS_CLIENT_ID: 'fs_client_sample', FS_CLIENT_SECRET: 'fs_secret_sample' }; const fflags = { adapters: { fatsecret: { enabled: true } } };
const tok = { json: { access_token: 'eyJ.fs.sample', token_type: 'Bearer', expires_in: 86400, scope: 'basic premier' } };
const food1 = (o = {}) => ({ food_id: '33691', food_name: 'Chicken Breast', food_type: 'Generic', servings: { serving: [{ serving_id: '1', serving_description: '1 oz', metric_serving_amount: '28.350', metric_serving_unit: 'g', calories: '46', protein: '8.7', carbohydrate: '0', fat: '1', fiber: '0', sugar: '0', sodium: '20' }, { serving_id: '2', serving_description: '100 g', metric_serving_amount: '100.000', metric_serving_unit: 'g', calories: '165', protein: '31', carbohydrate: '0', fat: '3.6', fiber: '0', sugar: '0', sodium: '74' }] }, ...o });
const mkFs = (responses, secrets = FS) => testCtx({ secrets, responses, flags: fflags });
test('fatsecret: OAuth2 client credentials with Basic auth, token cached 24h; search request shape; per-100 g normalisation', async () => {
  const ctx = mkFs([tok, { json: { foods_search: { max_results: '15', total_results: '1', page_number: '0', results: { food: [food1()] } } } }, { json: { foods_search: { results: { food: food1() } } } }]);
  const r = await fs.search(ctx, 'chicken'); assert.equal(r.items[0].per100.kcal, 165); assert.equal(r.items[0].name, 'Chicken Breast'); const t = ctx._.calls[0];
  assert.equal(t.url, 'https://oauth.fatsecret.com/connect/token'); assert.equal(t.init.headers.authorization, `Basic ${Buffer.from('fs_client_sample:fs_secret_sample').toString('base64')}`); assert.match(t.init.body, /grant_type=client_credentials/); assert.match(t.init.body, /scope=basic\+premier\+barcode/);
  assert.match(ctx._.calls[1].url, /^https:\/\/platform\.fatsecret\.com\/rest\/foods\/search\/v4\?search_expression=chicken&max_results=15&page_number=0&format=json$/); assert.equal(ctx._.calls[1].init.headers.authorization, 'Bearer eyJ.fs.sample');
  await fs.search(ctx, 'chicken again'); assert.equal(ctx._.calls.filter((c) => c.url.includes('oauth')).length, 1, 'token reused'); assert.ok(!JSON.stringify(ctx._.logs).includes('fs_secret'));
  const one = fs.normalize(food1({ servings: { serving: { serving_id: '9', serving_description: '1 cup', metric_serving_amount: '200', metric_serving_unit: 'g', calories: '200', protein: '10' } } })); assert.equal(one.per100.kcal, 100, 'scaled to 100 g'); assert.equal(fs.normalize({ food_id: '1', servings: {} }), null);
});
test('fatsecret: expired token (code 13) is refreshed once; bad credentials, missing scope, IP not allowed, out-of-range, limits, down, malformed map to plain codes', async () => {
  const ctx = mkFs([tok, { status: 200, json: { error: { code: 13, message: 'Invalid token: token expired' } } }, { json: { access_token: 'second', expires_in: 86400 } }, { json: { foods_search: { results: { food: [food1()] } } } }]); await fs.search(ctx, 'rice'); assert.equal(ctx._.calls[3].init.headers.authorization, 'Bearer second');
  const E = [[[{ status: 400, json: { error: 'invalid_client' } }], 'food.badKey'], [[tok, { json: { error: { code: 14, message: 'Missing scope' } } }], 'food.badKey'], [[tok, { json: { error: { code: 21, message: 'Invalid IP address detected' } } }], 'food.badKey'], [[tok, { json: { error: { code: 107, message: 'out of range' } } }], 'food.badRequest'],
    [[tok, { status: 429 }, { status: 429 }], 'food.rateLimited'], [[tok, { status: 500 }, { status: 500 }], 'food.down'], [[tok, { status: 200, text: 'x' }], 'food.malformed'], [[tok, { json: {} }], 'food.malformed'], [[{ throw: 'AbortError' }, { throw: 'AbortError' }], 'food.down'], [[{ status: 200, json: {} }], 'food.malformed']];
  for (const [resp, want] of E) { const c = mkFs(resp); assert.equal(await code(fs.search(c, 'rice')), want, JSON.stringify(resp)); }
  assert.equal(await code(fs.search(mkFs([], {}), 'rice')), 'food.off'); assert.ok(testCtx && true);
});
test('fatsecret: barcode v2 answers the whole food in one call; error 211 is notFound', async () => {
  const ctx = mkFs([tok, { json: { food: food1() } }]); const r = await fs.barcode(ctx, '5012345678900'); assert.equal(r.barcode, '5012345678900'); assert.equal(ctx._.calls.length, 2); assert.match(ctx._.calls[1].url, /find-by-id\/v2\?barcode=5012345678900/);
  assert.equal(await code(fs.barcode(mkFs([tok, { json: { error: { code: 211, message: 'No food item detected' } } }]), '5012345678900')), 'food.notFound');
});
test('fatsecret: barcode in the older shape finds an id then the food; unknown barcode -> notFound', async () => {
  const ctx = mkFs([tok, { json: { food_id: { value: '33691' } } }, { json: { food: food1() } }]); const r = await fs.barcode(ctx, '0012345678905'); assert.equal(r.barcode, '0012345678905'); assert.match(ctx._.calls[1].url, /barcode\/find-by-id\/v2\?barcode=0012345678905/); assert.match(ctx._.calls[2].url, /rest\/food\/v3\?food_id=33691/);
  assert.equal(await code(fs.barcode(mkFs([tok, { json: { food_id: { value: '0' } } }]), '0012345678905')), 'food.notFound');
});
// ---- orchestrator ----
const withBody = (ctx) => { ctx._.db.seed('entitlements/u1', { effective: { b: Math.floor(ctx.now() / 1000) + 99999 } }); return ctx; };
test('food door: FatSecret first for Body subscribers, Open Food Facts for everyone else and as the fallback when FatSecret fails', async () => {
  const both = { adapters: { openfoodfacts: { enabled: true }, fatsecret: { enabled: true } } };
  const a = withBody(testCtx({ secrets: { ...FS }, flags: both, responses: [tok, { json: { foods_search: { results: { food: [food1()] } } } }] })); const ra = await food.search(a, req('u1', { q: 'chicken' })); assert.equal(ra.source, 'fatsecret');
  const b = withBody(testCtx({ secrets: { ...FS }, flags: both, responses: [{ status: 401, json: { error: 'invalid_client' } }, { json: { products: [{ code: '1', product_name: 'Chicken', nutriments: { 'energy-kcal_100g': 150 } }] } }] })); const rb = await food.search(b, req('u1', { q: 'chicken' })); assert.equal(rb.source, 'openfoodfacts'); assert.ok(b._.logs.some((l) => l[1] === 'adapter fault'), 'ops alerted about FatSecret');
  const c = testCtx({ secrets: { ...FS }, flags: both, responses: [{ json: OFFP }] }); const rc = await food.barcode(c, req('u1', { barcode: '3017620422003' })); assert.equal(rc.source, 'openfoodfacts'); assert.equal(rc.item.name, 'Hazelnut spread');
  const d = withBody(testCtx({ secrets: { OFF_CONTACT: 'x' }, flags: both, responses: [{ status: 500 }, { status: 500 }] })); assert.equal(await code(food.barcode(d, req('u1', { barcode: '3017620422003' }))), 'food.down');
  assert.equal(await code(food.barcode(testCtx({ flags: {} }), req('u1', { barcode: '3017620422003' }))), 'food.off'); assert.equal(await code(food.search(c, req('u1', { q: 'a' }, { noApp: true }))), 'appcheck.required');
});
