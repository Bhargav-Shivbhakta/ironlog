'use strict';
// The Skin community's review queue for the admin site: what waits, what was reported, and one decision at a time.
//   communityQueue  {}  -> {items: [{kind, id, state, at, title, product, stars, text, by, parts, reasons}]}      (never who wrote it beyond the name they chose to show)
//   communityReview {kind, id, to: 'live'|'rejected'|'hidden'|'pending', seen: at, restore?: [report ids]} -> {previous, cleared: [report ids]}
// `seen` is the version the admin read: an item its owner changed since is refused, so nothing unread goes live. Undo sends `to: previous` and `restore: cleared`.
const { fail } = require('../lib/errors');
const { requireAdmin, record } = require('./guard');

const KINDS = ['routines', 'reviews'];
const STATES = ['live', 'rejected', 'hidden', 'pending'];
const ID = /^[A-Za-z0-9_-]{1,128}$/;
const millis = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : Number(t) || 0);
const view = (kind, id, d, reasons) => ({ kind, id, state: d.state, at: millis(d.at), title: d.title || '', product: d.product || '', stars: d.stars || 0, text: d.text || '', by: d.by || '',
  parts: ['am', 'pm', 'other'].filter((p) => d[p] && d[p].length).map((p) => ({ part: p, steps: d[p] })), reasons });

async function communityQueue(ctx, req) {
  await requireAdmin(ctx, req);
  const reports = (await ctx.db.collection('community/reports/items').limit(500).get()).docs.map((x) => x.data()).filter((r) => !r.handled);
  const why = new Map(); for (const r of reports) { const k = r.kind + '/' + r.item; why.set(k, [...(why.get(k) || []), r.reason]); }
  const items = [];
  for (const kind of KINDS) for (const x of (await ctx.db.collection(`community/${kind}/items`).where('state', '==', 'pending').limit(100).get()).docs) items.push(view(kind, x.id, x.data(), why.get(kind + '/' + x.id) || []));
  for (const [key, reasons] of why) {
    const [kind, id] = key.split('/'); if (!KINDS.includes(kind) || items.some((i) => i.kind === kind && i.id === id)) continue;
    const s = await ctx.db.doc(`community/${kind}/items/${id}`).get(); if (s.exists) items.push(view(kind, id, s.data(), reasons));
  }
  return { items: items.sort((a, b) => a.at - b.at) };
}

async function communityReview(ctx, req) {
  const by = await requireAdmin(ctx, req); const d = req.data && typeof req.data === 'object' ? req.data : {};
  const restore = d.restore === undefined ? [] : d.restore;
  if (!KINDS.includes(d.kind) || typeof d.id !== 'string' || !ID.test(d.id) || !STATES.includes(d.to) || typeof d.seen !== 'number') fail('input.invalid');
  if (!Array.isArray(restore) || restore.length > 500 || !restore.every((r) => typeof r === 'string' && /^[A-Za-z0-9_-]{1,260}$/.test(r))) fail('input.invalid', { field: 'restore' });
  // an undo puts the reports back; a decision clears the ones that are open
  const open = restore.length ? [] : (await ctx.db.collection('community/reports/items').where('item', '==', d.id).limit(500).get()).docs.filter((x) => x.data().kind === d.kind && !x.data().handled).map((x) => x.id);
  return ctx.db.runTransaction(async (tx) => {
    const ref = ctx.db.doc(`community/${d.kind}/items/${d.id}`); const s = await tx.get(ref); if (!s.exists) fail('not.found');
    const item = s.data(); if (millis(item.at) !== d.seen) fail('input.invalid', { field: 'changed' });
    const back = []; for (const r of restore) { const rr = ctx.db.doc(`community/reports/items/${r}`); const got = await tx.get(rr); if (got.exists && got.data().item === d.id) back.push([rr, got.data()]); }
    const openRefs = []; for (const r of open) { const rr = ctx.db.doc(`community/reports/items/${r}`); const got = await tx.get(rr); if (got.exists) openRefs.push([rr, got.data()]); }
    tx.set(ref, { ...item, state: d.to });
    for (const [rr, data] of openRefs) tx.set(rr, { ...data, handled: true });
    for (const [rr, data] of back) tx.set(rr, { ...data, handled: false });
    record(ctx, tx, { by, action: 'communityReview', target: `${d.kind}/${d.id}`, before: item.state, after: d.to });
    return { previous: item.state, cleared: openRefs.map(([rr]) => rr.id) };
  });
}
module.exports = { communityQueue, communityReview };
