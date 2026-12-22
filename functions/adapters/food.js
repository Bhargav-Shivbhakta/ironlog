'use strict';
// Food lookup door (callables foodSearch, foodBarcode). Order: FatSecret Premier when switched on and healthy, else Open Food Facts. Every provider problem
// falls through to the next source; only when all fail does the person get the plain code (client fallback: manual entry / saved foods).
const { fail, isApp } = require('../lib/errors');
const { requireSignedIn, bundleActive } = require('../lib/entitled');
const limit = require('../lib/limit'); const store = require('../lib/store');
const off = require('./openfoodfacts'); const fs = require('./fatsecret'); const obf = require('./openbeautyfacts');
async function on(ctx, name) { const f = (((await ctx.flags()) || {}).adapters || {})[name]; return !!(f && f.enabled); }
// Beauty products (Skin): foodBarcode {barcode|code, kind:'beauty'} goes to Open Beauty Facts only (FatSecret and OFF hold food).
async function beauty(ctx, req) {
  const uid = await requireSignedIn(ctx, req, { verified: false }); await limit.lookup(ctx, req, uid, 'food'); const d = req.data || {};
  return { source: 'openbeautyfacts', item: await obf.barcode(ctx, String(d.barcode !== undefined ? d.barcode : d.code)) };
}
async function run(ctx, req, kind) {
  if (kind === 'barcode' && req.data && req.data.kind === 'beauty') return beauty(ctx, req);
  if (kind === 'barcode' && req.data && req.data.kind !== undefined && req.data.kind !== 'food') fail('input.invalid');
  const uid = await requireSignedIn(ctx, req, { verified: false }); await limit.lookup(ctx, req, uid, 'food');
  const arg = kind === 'search' ? req.data && req.data.q : req.data && (req.data.barcode !== undefined ? req.data.barcode : req.data.code); const order = [];
  const ent = await store.get(ctx.db, `entitlements/${uid}`); if ((await on(ctx, 'fatsecret')) && bundleActive(ent, 'b', ctx.now())) order.push(['fatsecret', fs]); if (await on(ctx, 'openfoodfacts')) order.push(['openfoodfacts', off]);
  if (!order.length) fail('food.off'); let last;
  for (const [name, mod] of order) {
    try { const r = await mod[kind](ctx, arg); return kind === 'search' ? { source: name, ...r } : { source: name, item: r }; }
    catch (e) { if (!isApp(e)) throw e; last = e; if (['input.invalid', 'rate.limited'].includes(e.code)) throw e; ctx.log.info('food source failed', { fn: 'food', adapter: name, code: e.code }); if (e.code === 'food.notFound' && name === 'openfoodfacts') break; }
  }
  throw last;
}
module.exports = { search: (ctx, req) => run(ctx, req, 'search'), barcode: (ctx, req) => run(ctx, req, 'barcode') };
