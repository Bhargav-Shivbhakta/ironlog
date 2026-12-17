'use strict';
// FatSecret Platform API (Premier tier). Docs (read 2026-12-17):
//   auth     https://platform.fatsecret.com/docs/guides/authentication/oauth2   POST https://oauth.fatsecret.com/connect/token, HTTP Basic (client id:secret), form grant_type=client_credentials&scope=basic[ premier barcode],
//            -> {access_token (JWT), token_type:'Bearer', expires_in:86400}. Tokens can only be requested from IP addresses allow-listed in the FatSecret console (Cloud Functions needs a static egress IP: Cloud NAT).
//   search   https://platform.fatsecret.com/docs/v4/foods.search   GET https://platform.fatsecret.com/rest/foods/search/v4?search_expression=&max_results=<=50&format=json  (page marks v4 deprecated, v6 current: bump FS_SEARCH_PATH when the v6 page is read)
//   food     https://platform.fatsecret.com/docs/v3/food.get       GET https://platform.fatsecret.com/rest/food/v3?food_id=&format=json
//   errors   JSON {"error":{"code":13,"message":"..."}}: 2-9 OAuth1 problems, 13 invalid OAuth2 token, 14 missing scope, 107 parameter out of range (documented)
// Barcode (confirmed 2026-12-17 at https://platform.fatsecret.com/docs/v2/food.find_id_for_barcode and /v1/): GET /rest/food/barcode/find-by-id/v2 -> {food:{food_id, food_name, brand_name, servings:{serving[]}}}; v1 (deprecated) answered {food_id:{value}} and needed a second call.
//   Needs scopes premier + barcode; barcode = GTIN-13 padded with zeros; error 211 = no food for this barcode, 13 invalid token, 14 missing scope, 101 missing parameter. Both answer shapes are handled.
// Status: built, not tested live. Switch on: secrets FS_CLIENT_ID, FS_CLIENT_SECRET (+ static egress IP allow-listed); flag adapters.fatsecret.enabled. Fallback: Open Food Facts.
const { fail } = require('../lib/errors');
const http = require('../lib/http'); const store = require('../lib/store'); const base = require('./base');
const API = 'https://platform.fatsecret.com'; const TOKEN_URL = 'https://oauth.fatsecret.com/connect/token';
const num = (x) => (x === undefined || x === null || x === '' || !Number.isFinite(Number(x)) ? undefined : Number(x));
const special = (r) => {
  const e = r.json && r.json.error; const c = e && typeof e === 'object' ? Number(e.code) : null; const oe = r.json && typeof r.json.error === 'string' ? r.json.error : null;
  if (oe === 'invalid_client' || oe === 'unauthorized_client' || oe === 'invalid_scope') return 'food.badKey';
  if (c === 211) return 'food.notFound'; if (c === 13) return 'food.tokenExpired'; if (c === 14 || c === 5 || (c >= 2 && c <= 9)) return 'food.badKey'; if (c === 21 || /ip address/i.test((e && e.message) || '')) return 'food.badKey';
  if (c === 107 || c === 101) return 'food.badRequest'; if (c === 24 || c === 20 || /limit/i.test((e && e.message) || '')) return 'food.rateLimited'; if (c && c >= 1) return 'food.badRequest'; return null;
};
async function token(ctx, force = false) {
  const c = await store.get(ctx.db, 'caches/fatsecretToken'); if (!force && c && c.exp - 120000 > ctx.now()) return c.token;
  const basic = Buffer.from(`${ctx.secret('FS_CLIENT_ID')}:${ctx.secret('FS_CLIENT_SECRET')}`).toString('base64');
  const r = await http.call(ctx, { url: TOKEN_URL, method: 'POST', headers: { authorization: `Basic ${basic}` }, form: { grant_type: 'client_credentials', scope: ctx.secret('FS_SCOPE') || 'basic premier barcode' }, retries: 1 });
  base.check(ctx, 'food', 'fatsecret', r, special); if (!r.json || !r.json.access_token) fail('food.malformed');
  await ctx.db.doc('caches/fatsecretToken').set({ token: r.json.access_token, exp: ctx.now() + (r.json.expires_in || 86400) * 1000 }); return r.json.access_token;
}
async function get(ctx, path, params) {
  await base.requireOn(ctx, 'fatsecret', 'food', ['FS_CLIENT_ID', 'FS_CLIENT_SECRET']); let t = await token(ctx); let refreshed = false;
  for (;;) {
    const r = await http.call(ctx, { url: `${API}${path}?${new URLSearchParams({ ...params, format: 'json' })}`, headers: { authorization: `Bearer ${t}` }, retries: 1, timeoutMs: 10000 });
    if (!refreshed && (r.status === 401 || special(r) === 'food.tokenExpired')) { refreshed = true; t = await token(ctx, true); continue; }
    base.check(ctx, 'food', 'fatsecret', r, (x) => { const s = special(x); return s === 'food.tokenExpired' ? 'food.badKey' : s; }); if (!r.json) fail('food.malformed'); return r.json;
  }
}
function normalize(f) {
  const servings = [].concat((f.servings && f.servings.serving) || []); const s = servings.find((x) => num(x.metric_serving_amount) === 100 && /g|ml/i.test(x.metric_serving_unit || '')) || servings[0]; if (!s) return null;
  const amt = num(s.metric_serving_amount); const k = amt ? 100 / amt : 1; const per = (v) => (num(v) === undefined ? undefined : Math.round(num(v) * k * 10) / 10);
  return { id: `fs_${f.food_id}`, source: 'fatsecret', barcode: null, name: String(f.food_name || '').slice(0, 80), brand: f.brand_name ? String(f.brand_name).slice(0, 40) : null,
    per100: { kcal: per(s.calories), proteinG: per(s.protein), carbG: per(s.carbohydrate), fatG: per(s.fat), fiberG: per(s.fiber), sugarG: per(s.sugar), sodiumMg: per(s.sodium) }, serving: { g: amt, desc: s.serving_description ? String(s.serving_description).slice(0, 40) : null } };
}
async function search(ctx, q) {
  const term = String(q || '').trim().slice(0, 60); if (term.length < 2) fail('input.invalid');
  const j = await get(ctx, ctx.secret('FS_SEARCH_PATH') || '/rest/foods/search/v4', { search_expression: term, max_results: 15, page_number: 0 }); const fs = j.foods_search; if (!fs) fail('food.malformed');
  return { items: [].concat((fs.results && fs.results.food) || []).map(normalize).filter(Boolean) };
}
async function barcode(ctx, code) {
  if (typeof code !== 'string' || !/^\d{8,14}$/.test(code)) fail('input.invalid');
  const j = await get(ctx, '/rest/food/barcode/find-by-id/v2', { barcode: code.padStart(13, '0') });
  if (j.error && Number(j.error.code) === 211) fail('food.notFound');
  let food = j.food;
  if (!food) { const id = j.food_id && (j.food_id.value || j.food_id); if (!id || id === '0') fail('food.notFound'); const f = await get(ctx, '/rest/food/v3', { food_id: String(id) }); food = f.food; }   // v1-shaped answer: look the food up
  const item = food && normalize(food); if (!item) fail('food.malformed'); return { ...item, barcode: code };
}
async function selfTest(ctx) { try { const r = await search(ctx, 'apple'); return { ok: r.items.length > 0 }; } catch (e) { return { ok: false, code: e.code }; } }
module.exports = { search, barcode, normalize, selfTest };
