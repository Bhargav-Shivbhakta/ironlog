'use strict';
// groceryStatus: which outside services Grocery can use for this person, as plain booleans (the shape engines/grocery/services.js reads). It never calls a
// provider and never reveals a key.
//   -> {ai, receipts, photo, offers}
//   ai, receipts, photo  the AI door can answer: our key exists (or they use their own) and no kill switch or degrade step has turned it off
//   offers               the Kroger adapter is switched on (its flag and its secrets)
const { requireSignedIn } = require('./lib/entitled');
const byok = require('./ai/byok');
const base = require('./adapters/base');
const { SECRETS: KROGER } = require('./grocery-kroger');

async function status(ctx, req) {
  const uid = await requireSignedIn(ctx, req, { verified: false }); const flags = (await ctx.flags()) || {}; const ks = flags.killSwitch || {};
  const own = await byok.settings(ctx, uid);
  const up = (!!ctx.secret('ANTHROPIC_API_KEY') || !!(own.has && own.enabled)) && !ks.ai && (flags.degradeStep || 0) < 3;
  let offers = true; try { await base.requireOn(ctx, 'kroger', 'kroger', KROGER); } catch { offers = false; }
  return { ai: up && !ks['ai.grocery.listFromText'], receipts: up && !ks['ai.receipt.read'], photo: up && !ks['ai.grocery.pantryFromPhoto'], offers };
}
module.exports = { status };
