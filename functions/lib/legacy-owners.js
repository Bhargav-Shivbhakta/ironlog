'use strict';
// The old-Hub write allowlist (firestore.rules legacyOwner, launch review SC-2): config/legacyHub = { owners: { <uid>: true }, updatedAt }.
// Only accounts that ALREADY hold old Home Hub data are listed, found with the same test the deletion guard uses (data-rights/deletion.js
// oldHubInUse: any of the ten old top-level folders has a document). The uids live only in that document, never in the repo.
// plan(): what would change (dry run). apply(): writes the merged list; it never drops an owner already listed (removing one is done by
// hand in the console, after "Retire the old Hub").
const { oldHubInUse } = require('../data-rights/deletion');
const PATH = 'config/legacyHub';

async function scan(ctx, { limit = 5000 } = {}) {
  const col = ctx.db.collection('users'); const users = typeof col.listDocuments === 'function' ? await col.listDocuments() : (await col.get()).docs.map((d) => d.ref); const found = [];
  const quiet = { ...ctx, flags: async () => ({}) };            // ignore oldHubRetired here: the question is "is there old data", not "may we delete"
  for (const ref of users.slice(0, limit)) if (await oldHubInUse(quiet, ref.id)) found.push(ref.id);
  return found;
}
async function plan(ctx, o = {}) {
  const cur = ((await ctx.db.doc(PATH).get()).data() || {}).owners || {};
  const found = await scan(ctx, o); const add = found.filter((u) => cur[u] !== true);
  return { listed: Object.keys(cur).filter((u) => cur[u] === true).length, found: found.length, add };
}
async function apply(ctx, o = {}) {
  const p = await plan(ctx, o);
  if (p.add.length) await ctx.db.doc(PATH).set({ owners: Object.fromEntries(p.add.map((u) => [u, true])), updatedAt: ctx.now() }, { merge: true });
  else if (!(await ctx.db.doc(PATH).get()).exists) await ctx.db.doc(PATH).set({ owners: {}, updatedAt: ctx.now() });   // the doc exists either way
  return p;
}
module.exports = { scan, plan, apply, PATH };
