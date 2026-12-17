'use strict';
// Open Food Facts (free, no key). Docs (read 2026-12-17): https://openfoodfacts.github.io/openfoodfacts-server/api
//   (path re-checked 2026-12-17 at openfoodfacts.github.io/documentation/docs/Product-Opener/api/tutorial-off-api: GET /api/v2/product/{barcode}?fields=, status 1 when found; the nutriment key names and User-Agent rule are still from the cheat sheet)
//   product  GET https://world.openfoodfacts.org/api/v2/product/{barcode}?fields=...   -> {code, status:1|0, status_verbose, product:{product_name, brands, serving_size, serving_quantity, nutriments{energy-kcal_100g, proteins_100g, ...}}}
//   search   GET https://world.openfoodfacts.org/cgi/search.pl?search_terms=&search_simple=1&action=process&json=1&page_size=   (full-text search is legacy-only in v2; the docs point to Search-a-licious for new work)
//   rules    custom User-Agent "AppName/Version (contact)"; limits 15 requests/min for product reads and 10/min for search PER IP, global 503 when exceeded; do not search-as-you-type;
//            for more than a few hundred products use the data dumps. Because every call comes from our server, we throttle globally below those limits and cache every answer for 7 days.
// Open Food Facts is a licensed open database (ODbL): keep the attribution line in the app (docs/LEGAL).
// Status: built, not tested live. Switch on: flag adapters.openfoodfacts.enabled (no key needed); set OFF_CONTACT (an address OFF can reach us at) in config.
const { fail } = require('../lib/errors');
const { sha256 } = require('../lib/crypto');
const http = require('../lib/http'); const limit = require('../lib/limit'); const store = require('../lib/store'); const base = require('./base');
const HOST = 'https://world.openfoodfacts.org'; const TTL = 7 * 86400e3; const STALE = 60 * 86400e3;
const FIELDS = 'code,product_name,brands,serving_size,serving_quantity,nutriments,image_front_small_url,allergens_tags,traces_tags,states_tags';
const num = (x) => (x === undefined || x === null || x === '' || !Number.isFinite(Number(x)) ? undefined : Number(x));
const ua = (ctx) => `HomeHub/1.0 (${ctx.secret('OFF_CONTACT') || 'contact-not-set'})`;
// OFF's allergen tags ("en:gluten", "fr:lait"...) -> the 14 declared names Diet uses (engines/diet/allergen.js). Unmapped tags are ignored (they are not among the 14).
const TAG = { milk: 'milk', eggs: 'eggs', egg: 'eggs', fish: 'fish', crustaceans: 'crustaceans', molluscs: 'molluscs', nuts: 'treenuts', 'tree-nuts': 'treenuts', peanuts: 'peanuts', gluten: 'wheat', wheat: 'wheat', soybeans: 'soy', soy: 'soy', 'sesame-seeds': 'sesame', sesame: 'sesame', celery: 'celery', mustard: 'mustard', lupin: 'lupin', 'sulphur-dioxide-and-sulphites': 'sulphites', sulphites: 'sulphites', sulfites: 'sulphites' };
const keysOf = (tags) => [...new Set((Array.isArray(tags) ? tags : []).map((t) => TAG[String(t).replace(/^[a-z]{2,3}:/, '')]).filter(Boolean))];
// Allergens are a safety field, so "nothing listed" is never reported as "none": with no allergen data, or an empty list on a product whose ingredients are not marked complete,
// the answer is null (= unknown) and the app treats the food as unknown. A list is only ever "what the package data says", never a promise.
function allergenData(p) {
  if (!Array.isArray(p.allergens_tags)) return { allergens: null, mayContain: null, allergenData: 'none' };
  const a = keysOf(p.allergens_tags), m = keysOf(p.traces_tags), complete = Array.isArray(p.states_tags) && p.states_tags.includes('en:ingredients-completed');
  if (!a.length && !complete) return { allergens: null, mayContain: m.length ? m : null, allergenData: 'partial' };
  return { allergens: a, mayContain: Array.isArray(p.traces_tags) || complete ? m : null, allergenData: complete ? 'complete' : 'partial' };
}
function normalize(p) {
  const n = p.nutriments || {}; const kcal = num(n['energy-kcal_100g']) ?? (num(n['energy_100g']) !== undefined ? Math.round(num(n['energy_100g']) / 4.184) : undefined);
  if (!p.product_name && kcal === undefined) return null;
  return { id: `off_${p.code}`, source: 'openfoodfacts', barcode: p.code || null, name: String(p.product_name || 'Unnamed').slice(0, 80), brand: String(p.brands || '').split(',')[0].slice(0, 40) || null,
    per100: { kcal, proteinG: num(n.proteins_100g), carbG: num(n.carbohydrates_100g), fatG: num(n.fat_100g), fiberG: num(n.fiber_100g), sugarG: num(n.sugars_100g), sodiumMg: num(n.sodium_100g) !== undefined ? Math.round(num(n.sodium_100g) * 1000) : undefined },
    serving: { g: num(p.serving_quantity), desc: p.serving_size ? String(p.serving_size).slice(0, 40) : null }, ...allergenData(p) };
}
async function throttled(ctx, kind) { // global throttle (all users share our IP): product 10/min, search 6/min
  await limit.hit(ctx, '_global_off', kind, kind === 'search' ? { limit: 6, windowSec: 60 } : { limit: 10, windowSec: 60 }).catch((e) => { if (e.code === 'rate.limited') fail('food.rateLimited', { retryAfterSec: e.extra.retryAfterSec }); throw e; });
}
const special = (r) => (r.status === 503 || r.status === 429 ? 'food.rateLimited' : null);
async function cached(ctx, key) { const c = await store.get(ctx.db, `caches/${key}`); return c || null; }
async function barcode(ctx, code) {
  await base.requireOn(ctx, 'openfoodfacts', 'food', []); if (typeof code !== 'string' || !/^\d{8,14}$/.test(code)) fail('input.invalid');
  const key = `off_${code}`; const c = await cached(ctx, key); if (c && ctx.now() - c.at < TTL) return c.item ? { ...c.item, cached: true } : fail('food.notFound');
  try {
    await throttled(ctx, 'product');
    const r = await http.call(ctx, { url: `${HOST}/api/v2/product/${code}?fields=${FIELDS}`, headers: { 'user-agent': ua(ctx) }, retries: 1, timeoutMs: 8000 });
    if (r.status === 404 || (r.ok && r.json && r.json.status === 0)) { await ctx.db.doc(`caches/${key}`).set({ item: null, at: ctx.now() }); fail('food.notFound'); }
    base.check(ctx, 'food', 'openfoodfacts', r, special); if (!r.json || !r.json.product) fail('food.malformed');
    const item = normalize({ ...r.json.product, code: r.json.code || code }); if (!item) fail('food.notFound');
    await ctx.db.doc(`caches/${key}`).set({ item, at: ctx.now(), expireAt: ctx.ts(ctx.now() + STALE) }); return item;
  } catch (e) { if (c && c.item && ctx.now() - c.at < STALE && ['food.down', 'food.rateLimited', 'food.malformed'].includes(e.code)) return { ...c.item, cached: true, stale: true }; throw e; } // stale answer beats no answer
}
async function search(ctx, q, { page = 1 } = {}) {
  await base.requireOn(ctx, 'openfoodfacts', 'food', []); const term = String(q || '').replace(/[^\p{L}\p{N} '\-]/gu, ' ').trim().slice(0, 60); if (term.length < 2) fail('input.invalid');
  const key = `offs_${sha256(`${term.toLowerCase()}|${page}`).slice(0, 24)}`; const c = await cached(ctx, key); if (c && ctx.now() - c.at < TTL) return { items: c.items, cached: true };
  try {
    await throttled(ctx, 'search');
    const r = await http.call(ctx, { url: `${HOST}/cgi/search.pl?search_terms=${encodeURIComponent(term)}&search_simple=1&action=process&json=1&page_size=15&page=${page}&fields=${FIELDS}`, headers: { 'user-agent': ua(ctx) }, retries: 1, timeoutMs: 10000 });
    base.check(ctx, 'food', 'openfoodfacts', r, special); if (!r.json || !Array.isArray(r.json.products)) fail('food.malformed');
    const items = r.json.products.map(normalize).filter(Boolean).slice(0, 15); await ctx.db.doc(`caches/${key}`).set({ items, at: ctx.now(), expireAt: ctx.ts(ctx.now() + STALE) }); return { items };
  } catch (e) { if (c && ctx.now() - c.at < STALE && ['food.down', 'food.rateLimited', 'food.malformed'].includes(e.code)) return { items: c.items, cached: true, stale: true }; throw e; }
}
async function selfTest(ctx) { try { await barcode(ctx, '3017620422003'); return { ok: true }; } catch (e) { return { ok: false, code: e.code }; } }
module.exports = { barcode, search, normalize, allergenData, keysOf, selfTest, UA: ua, throttled, cached };
