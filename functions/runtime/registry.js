'use strict';
// Small routing helpers used by index.js: which provider handles a bank item or health link, and the adapter self-test registry.
const { fail } = require('../lib/errors');
const store = require('../lib/store');
const plaid = require('../adapters/plaid'); const truelayer = require('../adapters/truelayer');
const junction = require('../adapters/junction'); const terra = require('../adapters/terra');
const paddle = require('../billing/paddle'); const off = require('../adapters/openfoodfacts'); const fatsecret = require('../adapters/fatsecret');
const mapbox = require('../adapters/mapbox'); const weather = require('../adapters/openmeteo');
const resend = require('../adapters/resend'); const webpush = require('../push/webpush'); const fcm = require('../push/fcm'); const anthropic = require('../ai/anthropic');

async function itemProvider(ctx, uid, key) { const i = await store.get(ctx.db, `bankItems/${key}`); if (!i || i.uid !== uid) fail('not.found'); return i.provider === 'truelayer' ? truelayer : plaid; }
const bankSync = async (ctx, uid, key) => (await itemProvider(ctx, uid, key)).sync(ctx, uid, key);
const bankUnlink = async (ctx, uid, key) => (await itemProvider(ctx, uid, key)).unlink(ctx, uid, key);
async function healthWidget(ctx, uid, d) { const f = (((await ctx.flags()) || {}).adapters || {}); return (f.terra && f.terra.enabled && !(f.junction && f.junction.enabled) ? terra : junction).widgetSession(ctx, uid, d); }

const ADAPTERS = {
  plaid: plaid.selfTest, truelayer: truelayer.selfTest, junction: junction.selfTest, terra: terra.selfTest, paddle: paddle.selfTest,
  openfoodfacts: off.selfTest, fatsecret: fatsecret.selfTest, mapbox: mapbox.selfTest, openmeteo: weather.selfTest,
  fcm: fcm.selfTest, resend: resend.selfTest, webpush: webpush.selfTest, anthropic: anthropic.selfTest,
};
async function selfTest(ctx, name) {
  if (name === 'all') { const out = {}; for (const [k, fn] of Object.entries(ADAPTERS)) if (fn) out[k] = await fn(ctx).catch((e) => ({ ok: false, code: (e && e.code) || 'server.error' })); return out; }
  const fn = ADAPTERS[name]; if (!fn) fail('input.invalid'); return fn(ctx);
}
module.exports = { bankSync, bankUnlink, healthWidget, selfTest, ADAPTERS };
