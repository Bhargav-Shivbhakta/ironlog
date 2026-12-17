'use strict';
// Open Beauty Facts (free, no key): the beauty-product sister of Open Food Facts, same API shape. Docs (read 2026-12-17): https://world.openbeautyfacts.org/data and the
//   Open Food Facts API reference (the same server software): GET https://world.openbeautyfacts.org/api/v2/product/{barcode}?fields=... -> {code, status:1|0, product:{product_name, brands, quantity, ingredients_text, ...}}
// Used for Skin's barcode scan: foodBarcode {barcode|code, kind:'beauty'} -> {source:'openbeautyfacts', item:{name, brand, ingredients[], size, barcode}}. The data is licensed ODbL (keep the attribution line in the app).
// Same rules as OFF: a User-Agent with a contact (OFF_CONTACT), a global throttle shared with OFF, answers cached 7 days. Beauty data is crowd-sourced and often incomplete: `ingredients` may be empty.
// Status: built, not tested live. Switch on: flag adapters.openbeautyfacts.enabled (no key; OFF_CONTACT for the User-Agent).
const { fail } = require('../lib/errors');
const http = require('../lib/http'); const base = require('./base'); const off = require('./openfoodfacts');
const HOST = 'https://world.openbeautyfacts.org'; const TTL = 7 * 86400e3; const STALE = 60 * 86400e3;
const FIELDS = 'code,product_name,brands,quantity,ingredients_text,ingredients_text_en';
const list = (t) => String(t || '').replace(/^\s*ingredients?\s*:/i, '').split(/[,;•·]/).map((x) => x.replace(/\s+/g, ' ').replace(/[_*]/g, '').trim().slice(0, 60)).filter(Boolean).slice(0, 100);
function normalize(p) {
  if (!p || !p.product_name) return null;
  return { id: `obf_${p.code}`, source: 'openbeautyfacts', barcode: p.code || null, name: String(p.product_name).slice(0, 80), brand: String(p.brands || '').split(',')[0].trim().slice(0, 40) || null,
    ingredients: list(p.ingredients_text_en || p.ingredients_text), size: p.quantity ? String(p.quantity).slice(0, 30) : '' };
}
async function barcode(ctx, code) {
  await base.requireOn(ctx, 'openbeautyfacts', 'food', []); if (typeof code !== 'string' || !/^\d{8,14}$/.test(code)) fail('input.invalid');
  const key = `obf_${code}`; const c = await off.cached(ctx, key); if (c && ctx.now() - c.at < TTL) return c.item ? { ...c.item, cached: true } : fail('food.notFound');
  try {
    await off.throttled(ctx, 'product');
    const r = await http.call(ctx, { url: `${HOST}/api/v2/product/${code}?fields=${FIELDS}`, headers: { 'user-agent': off.UA(ctx) }, retries: 1, timeoutMs: 8000 });
    if (r.status === 404 || (r.ok && r.json && r.json.status === 0)) { await ctx.db.doc(`caches/${key}`).set({ item: null, at: ctx.now() }); fail('food.notFound'); }
    base.check(ctx, 'food', 'openbeautyfacts', r, (x) => (x.status === 503 || x.status === 429 ? 'food.rateLimited' : null)); if (!r.json || !r.json.product) fail('food.malformed');
    const item = normalize({ ...r.json.product, code: r.json.code || code }); if (!item) fail('food.notFound');
    await ctx.db.doc(`caches/${key}`).set({ item, at: ctx.now(), expireAt: ctx.ts(ctx.now() + STALE) }); return item;
  } catch (e) { if (c && c.item && ctx.now() - c.at < STALE && ['food.down', 'food.rateLimited', 'food.malformed'].includes(e.code)) return { ...c.item, cached: true, stale: true }; throw e; }
}
async function selfTest(ctx) { try { await barcode(ctx, '3600550014403'); return { ok: true }; } catch (e) { return { ok: e.code === 'food.notFound', code: e.code }; } }
module.exports = { barcode, normalize, list, selfTest };
