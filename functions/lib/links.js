'use strict';
// Shared plumbing for links that leave the app (a helper link for a cleaner, a clinician link for a doctor): the public address, and reading a public page safely.
const { fail } = require('./errors'); const limit = require('./limit');
// The address the static pages live at: config/flags.publicBaseUrl (not a secret; https only, no query, no trailing slash). No address, no link.
async function publicBase(ctx, off) {
  const u = String((((await ctx.flags()) || {}).publicBaseUrl) || '').replace(/\/+$/, ''); if (!/^https:\/\/[A-Za-z0-9.-]+(:\d+)?(\/[\w./-]*)?$/.test(u)) fail(off); return u;
}
// A public page read is limited per link (not per person: the reader has no account), so one leaked link cannot be used to hammer the server.
const publicHit = (ctx, linkId) => limit.hit(ctx, `_link_${linkId}`, 'public');
module.exports = { publicBase, publicHit };
