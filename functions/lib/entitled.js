'use strict';
const { fail } = require('./errors');
const { get } = require('./store');
const { bytesOf } = require('./schema');
const limit = require('./limit');
// The one guard that runs first in every client-started function (docs/security/ENTITLEMENTS.md 5.2). Order matters and each
// step fails with its own code:
//   1 App Check present   2 signed in, token not revoked   3 email verified   4 payload size
//   5 kill switch / degrade ladder   6 entitlement read from OUR record (never the claim, never the request body)
//   7 rate limit
// The request body is only ever data: a body that says {plan:'everything'} changes nothing here.
const secs = (ms) => Math.floor(ms / 1000);

function bundleActive(ent, bundle, nowMs) {
  if (!bundle) return true;
  const end = ent && ent.effective ? ent.effective[bundle] || 0 : 0;
  return end * 1000 > nowMs;
}
const bundlesActive = (ent, nowMs) => ['b', 'd', 'h'].filter((b) => bundleActive(ent, b, nowMs));

async function requireSignedIn(ctx, req, { verified = true, appCheck = true } = {}) {
  if (appCheck && !(req.app && req.app.appId)) fail('appcheck.required');
  if (!req.auth || !req.auth.uid) fail('auth.required');
  const t = req.auth.token || {};
  const after = await ctx.auth.revokedAfter(req.auth.uid);
  if (after && t.iat && t.iat * 1000 < after) fail('auth.revoked');
  if (verified && t.email_verified !== true) fail('auth.emailUnverified');
  return req.auth.uid;
}

async function requireEntitled(ctx, req, o = {}) {
  const { bundle = null, feature = null, rate = null, maxBytes = ctx.plans.LIMITS_PAYLOAD_BYTES, verified = true, allowFree = false } = o;
  const uid = await requireSignedIn(ctx, req, { verified, appCheck: o.appCheck !== false });
  if (bytesOf(req.data) > maxBytes) fail('input.tooLarge');
  const flags = (await ctx.flags()) || {};
  if (o.mfa && !(flags.mfa && flags.mfa[o.mfa] === false)) { const f = (req.auth.token || {}).firebase || {}; if (!f.sign_in_second_factor) fail('auth.mfaRequired'); }   // second factor in THIS sign-in (Firebase token claim); config/flags.mfa.<name>=false relaxes it (sandbox only)
  if (feature && flags.killSwitch && flags.killSwitch[feature]) fail('feature.off');
  const ent = await get(ctx.db, `entitlements/${uid}`);
  const nowMs = ctx.now();
  if (!allowFree && bundle && !bundleActive(ent, bundle, nowMs)) fail('entitlement.required', { bundle });
  if (rate) await limit.hit(ctx, uid, rate);
  return { uid, ent, flags, nowMs };
}
module.exports = { requireEntitled, requireSignedIn, bundleActive, bundlesActive, secs };
