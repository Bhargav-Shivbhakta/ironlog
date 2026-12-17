'use strict';
// dietStatus: which outside services Diet can use right now, as plain booleans (no keys, no names of keys, no prices). Diet reads this once to decide which
// switches can be turned on (features/diet/README.md Questions 3). Anyone signed in may ask; it never charges, never calls a provider and never reveals a secret.
//   -> {ai, aiKeyPresent, plate, food, off, fatsecret, barcode, paid, ownKey}
//   ai         the AI door can answer for this person: our key exists (or they use their own) and no kill switch or degrade step has turned it off
//   plate      ai AND the plate-photo task itself is not switched off
//   paid       this person's Body bundle is active (the AI tasks and FatSecret need it)
const { requireSignedIn, bundleActive } = require('../lib/entitled');
const store = require('../lib/store'); const byok = require('../ai/byok');
async function dietStatus(ctx, req) {
  const uid = await requireSignedIn(ctx, req, { verified: false }); const flags = (await ctx.flags()) || {}; const ks = flags.killSwitch || {}; const a = flags.adapters || {};
  const own = await byok.settings(ctx, uid); const ownKey = !!(own.has && own.enabled);
  const aiKeyPresent = !!ctx.secret('ANTHROPIC_API_KEY'); const ent = await store.get(ctx.db, `entitlements/${uid}`); const paid = bundleActive(ent, 'b', ctx.now());
  const aiOn = (aiKeyPresent || ownKey) && !ks.ai && (flags.degradeStep || 0) < 3;
  const off = !!(a.openfoodfacts && a.openfoodfacts.enabled); const fatsecret = !!(a.fatsecret && a.fatsecret.enabled);
  return { ai: aiOn, aiKeyPresent, plate: aiOn && !ks['ai.diet.estimatePlate'], food: off || fatsecret, off, fatsecret, barcode: off || fatsecret, paid, ownKey };
}
module.exports = { dietStatus };
