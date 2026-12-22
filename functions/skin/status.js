'use strict';
// skinStatus: which outside services Skin can use right now, as plain booleans in the shape engines/skin/server-transport.js reads (clients cannot read config/flags).
// Anyone signed in may ask; it never charges, never calls a provider and never reveals a key or its name.
//   -> {aiKeyPresent, skinAi, skinUv, skinShare, killSwitch: {ai}, adapters: {openmeteo: {enabled}, openbeautyfacts: {enabled}}}
const { requireSignedIn } = require('../lib/entitled');
async function status(ctx, req) {
  await requireSignedIn(ctx, req, { verified: false }); const f = (await ctx.flags()) || {}; const ks = f.killSwitch || {}; const a = f.adapters || {}; const on = (x) => !!(a[x] && a[x].enabled);
  return { aiKeyPresent: !!ctx.secret('ANTHROPIC_API_KEY'), skinAi: f.skinAi === true && (f.degradeStep || 0) < 3, skinUv: f.skinUv === true, skinShare: f.skinShare === true && !ks.skinShare,
    killSwitch: { ai: !!ks.ai }, adapters: { openmeteo: { enabled: on('openmeteo') }, openbeautyfacts: { enabled: on('openbeautyfacts') } } };
}
module.exports = { status };
