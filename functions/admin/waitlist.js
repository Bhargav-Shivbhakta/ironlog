'use strict';
// The landing page's waitlist for the admin site (written by landingWaitlist, ops/landing.js; no client may read it, rules).
//   waitlistList   {}        -> {items: [{id, email, variant, first, last}], total, truncated}   newest first; logged (count only)
//   waitlistDelete {id}      -> {removed: id}                                                  one address, for a data-rights request; logged
// The log never holds an address: only the document id (a SHA-256 of the lower-case email) and a count.
const { fail } = require('../lib/errors');
const { requireAdmin, record } = require('./guard');

const CAP = 5000;
const ID = /^[0-9a-f]{64}$/;
const input = (req) => (req.data && typeof req.data === 'object' ? req.data : {});

async function waitlistList(ctx, req) {
  const by = await requireAdmin(ctx, req);
  const q = await ctx.db.collection('waitlist').orderBy('first', 'desc').limit(CAP + 1).get();
  const docs = q.docs.slice(0, CAP);
  const items = docs.map((d) => { const x = d.data(); return { id: d.id, email: String(x.email || ''), variant: x.variant || null, first: x.first || 0, last: x.last || x.first || 0 }; });
  await record(ctx, null, { by, action: 'waitlistList', target: 'waitlist', after: { count: items.length } });
  return { items, total: items.length, truncated: q.docs.length > CAP };
}

async function waitlistDelete(ctx, req) {
  const by = await requireAdmin(ctx, req); const d = input(req);
  if (typeof d.id !== 'string' || !ID.test(d.id)) fail('input.invalid', { field: 'id' });
  return ctx.db.runTransaction(async (tx) => {
    const ref = ctx.db.doc(`waitlist/${d.id}`); const s = await tx.get(ref);
    if (!s.exists) fail('not.found');
    tx.delete(ref);
    record(ctx, tx, { by, action: 'waitlistDelete', target: `waitlist/${d.id}` });
    return { removed: d.id };
  });
}
module.exports = { waitlistList, waitlistDelete, CAP };
