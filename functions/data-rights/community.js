'use strict';
// What a person shared in the Skin community (community/*): found through the private owner records, for account deletion and export.
async function mine(db, uid) {
  const owned = await db.collection('community/owners/items').where('uid', '==', uid).get(), out = [];
  for (const d of owned.docs) { const kind = d.data().kind, snap = await db.doc(`community/${kind}/items/${d.id}`).get(); out.push({ id: d.id, kind, data: snap.exists ? snap.data() : null }); }
  return out;
}
async function erase(ctx, uid) {
  for (const x of await mine(ctx.db, uid)) { await ctx.db.doc(`community/${x.kind}/items/${x.id}`).delete(); await ctx.db.doc(`community/owners/items/${x.id}`).delete(); }
  const reports = await ctx.db.collection('community/reports/items').where('by', '==', uid).get();
  for (const d of reports.docs) await ctx.db.doc(`community/reports/items/${d.id}`).delete();
  await ctx.db.recursiveDelete(ctx.db.doc(`community/people/users/${uid}`));
}
module.exports = { mine, erase };
