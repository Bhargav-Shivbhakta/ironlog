#!/usr/bin/env node
'use strict';
// The Skin community's moderation queue, run by the admin with the project's credentials (GOOGLE_APPLICATION_CREDENTIALS).
//   node functions/scripts/community-queue.js                                   what waits, and what was reported
//   node functions/scripts/community-queue.js approve|reject|hide <routines|reviews> <id>
const STATE = { approve: 'live', reject: 'rejected', hide: 'hidden' };
async function queue(db) {
  const out = { pending: [], reports: [] };
  for (const kind of ['routines', 'reviews']) for (const d of (await db.collection(`community/${kind}/items`).where('state', '==', 'pending').get()).docs) out.pending.push({ kind, id: d.id, ...d.data() });
  for (const d of (await db.collection('community/reports/items').get()).docs) { const { item, kind, reason, handled } = d.data(); if (!handled) out.reports.push({ kind, id: item, reason }); }
  return out;
}
async function decide(db, verb, kind, id) {
  if (!STATE[verb] || !['routines', 'reviews'].includes(kind) || !id) throw new Error('usage: approve|reject|hide <routines|reviews> <id>');
  await db.doc(`community/${kind}/items/${id}`).update({ state: STATE[verb] });
  for (const d of (await db.collection('community/reports/items').where('item', '==', id).get()).docs) await db.doc(`community/reports/items/${d.id}`).delete();
}
module.exports = { queue, decide, STATE };
if (require.main === module) {
  const admin = require('firebase-admin'); admin.initializeApp();
  const db = admin.firestore(), [verb, kind, id] = process.argv.slice(2);
  (verb ? decide(db, verb, kind, id).then(() => console.log('done')) : queue(db).then((q) => console.log(JSON.stringify(q, null, 2)))).catch((e) => { console.error(e.message); process.exit(1); });
}
