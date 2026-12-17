'use strict';
// Shape A grants: users/{owner}/grants/{grantee}__{kind} (sharing-model 7.1). Written only here; the rules read them on every request, so deleting a
// grant ends access at once. A role is a template (config/sharing.js); sensitive kinds join only when the owner names them (`extra`).
const { fail } = require('../lib/errors');
const { TEMPLATES, OPT_IN, SHAREABLE } = require('../config/sharing');
const store = require('../lib/store');

const grantable = (k) => SHAREABLE.includes(k) || k === 'busySlots';
function kindsFor(app, role, extra = []) {
  const t = (TEMPLATES[app] || {})[role]; if (!t) fail('input.invalid');
  const out = { ...t };
  for (const k of extra) { if (!OPT_IN.includes(k) || !grantable(k)) fail('input.invalid'); out[k] = out[k] || 'view'; }   // named kinds are view-only
  return out;
}
const stamps = (ctx, uid) => ({ createdBy: uid, createdAt: ctx.ts(ctx.now()), updatedBy: uid, updatedAt: ctx.ts(ctx.now()) });
async function give(ctx, { owner, grantee, cid, app, role, kinds }) {
  for (const [kind, level] of Object.entries(kinds)) {
    await ctx.db.doc(`users/${owner}/grants/${grantee}__${kind}`).set({ owner, grantee, circleId: cid, app, kind, role, level, ...stamps(ctx, owner) });
  }
  return Object.keys(kinds).length;
}
// Removes every grant `owner` gave `grantee` for this circle.
async function drop(ctx, { owner, grantee, cid }) {
  const snap = await ctx.db.collection(`users/${owner}/grants`).where('grantee', '==', grantee).where('circleId', '==', cid).get();
  for (const d of snap.docs) await d.ref.delete(); return snap.size;
}
async function lower(ctx, { owner, cid }) { // closing circle: edit -> view for everyone
  const snap = await ctx.db.collection(`users/${owner}/grants`).where('circleId', '==', cid).get();
  for (const d of snap.docs) if (d.data().level === 'edit') await d.ref.set({ level: 'view', updatedBy: owner, updatedAt: ctx.ts(ctx.now()) }, { merge: true });
}
const has = async (ctx, owner, grantee, kind) => !!(await store.get(ctx.db, `users/${owner}/grants/${grantee}__${kind}`));
module.exports = { kindsFor, give, drop, lower, has, grantable };
