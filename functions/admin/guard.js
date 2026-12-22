'use strict';
// Who may call an admin function, and the append-only log of what they changed (docs/ADMIN.md).
// Every admin callable: App Check, signed in, not revoked, custom claim admin:true (functions/scripts/set-admin.js), and a sign-in
// from the last 10 minutes. 2FA: once the app can enrol a second factor (TOTP), require it for admins here (firebase.sign_in_second_factor).
const { fail } = require('../lib/errors');
const { requireSignedIn, RECENT_MS } = require('../lib/entitled');
const limit = require('../lib/limit');

const ADMIN_RATE = { limit: 600, windowSec: 3600 };
async function requireAdmin(ctx, req) {
  const uid = await requireSignedIn(ctx, req, { verified: false });
  const t = req.auth.token || {};
  if (t.admin !== true) fail('entitlement.required');
  const at = (t.auth_time || 0) * 1000;
  if (!at || ctx.now() - at > RECENT_MS) fail('auth.recentLogin');
  await limit.hit(ctx, uid, 'admin', ADMIN_RATE);
  return uid;
}

// Plain JSON with no undefined, so what is logged is exactly what was stored.
const plain = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
// One log entry. `w` is a transaction (the entry commits with the write it describes) or null (a plain create). create() never overwrites.
function record(ctx, w, { by, action, target = '', before = null, after = null }) {
  const at = ctx.now(); const ref = ctx.db.doc(`adminLog/${at}_${ctx.id()}`);
  const entry = { at, by, action, target, before: plain(before), after: plain(after) };
  if (w) { w.create(ref, entry); return null; }
  return ref.create(entry);
}
module.exports = { requireAdmin, record, plain, ADMIN_RATE };
