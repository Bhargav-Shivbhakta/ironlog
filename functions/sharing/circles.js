'use strict';
// Circles (sharing-model 5, 7.3): a named group of 2 to 5 people inside one app. Shape B = a shared space (members + records), Shape A = the owner
// grants role-sized access to their own data (grants). Everything is a function; the rules only read. Joining needs an account, age 16+ (confirmed by
// the person; recorded on the member doc), and no bundle (the owner's purchase covers the circle, sharing-model Q1, recommended).
const { requireEntitled } = require('../lib/entitled');
const { fail } = require('../lib/errors');
const gate = require('../account/gate');
const store = require('../lib/store');
const cfg = require('../config/sharing');
const invites = require('./invites'); const grants = require('./grants');
const safety = require('../data-rights/safety');
const DAY = 86400000;
const guard = (ctx, req, rate = 'sharing') => requireEntitled(ctx, req, { allowFree: true, rate });
const ts = (ctx, ms) => ctx.ts(ms === undefined ? ctx.now() : ms);
const cleanName = (s, max = 40) => String(s || '').replace(/[<>]/g, '').trim().slice(0, max);
async function circle(ctx, cid) { if (typeof cid !== 'string' || !/^[\w-]{1,64}$/.test(cid)) fail('input.invalid'); const c = await store.get(ctx.db, `circles/${cid}`); if (!c) fail('not.found'); return c; }
async function memberDoc(ctx, cid, uid) { return store.get(ctx.db, `circles/${cid}/members/${uid}`); }
async function ownerOnly(ctx, cid, uid) { const c = await circle(ctx, cid); if (c.ownerUid !== uid) fail('entitlement.required'); return c; }
async function refs(ctx, uid) { return (await ctx.db.collection(`users/${uid}/circleRefs`).get()).docs.map((d) => ({ cid: d.id, ...d.data() })); }

async function createCircle(ctx, req) {
  const { uid } = await guard(ctx, req, 'circle'); await gate.requireMemberOrOpen(ctx, uid);   // sign-up gate (account/gate.js)
  const d = req.data || {}; const app = cfg.APPS[d.app]; const name = cleanName(d.name);
  if (!app || !name) fail('input.invalid'); if (d.age16 !== true) fail('circle.ageRequired');
  const mine = await refs(ctx, uid); if (mine.length >= cfg.LIMITS.total || mine.filter((r) => r.app === d.app).length >= cfg.LIMITS.perApp) fail('circle.limit');
  const u = (await store.get(ctx.db, `users/${uid}`)) || {}; const cid = `c_${ctx.id().replace(/-/g, '')}`;
  await ctx.db.doc(`circles/${cid}`).create({ app: d.app, name, shape: app.shape, ownerUid: uid, maxMembers: cfg.LIMITS.members, state: 'active', createdAt: ts(ctx) });
  await ctx.db.doc(`circles/${cid}/members/${uid}`).set({ uid, role: 'owner', displayName: u.displayName || 'Me', color: u.color || 'blue', joinedAt: ts(ctx), age16: true });
  await ctx.db.doc(`users/${uid}/circleRefs/${cid}`).set({ app: d.app, name, role: 'owner', shape: app.shape });
  ctx.log.info('circle.created', { uid, outcome: 'ok', code: d.app }); return { cid, shape: app.shape };
}
async function createCircleInvite(ctx, req) {
  const { uid } = await guard(ctx, req, 'invite'); const d = req.data || {}; const c = await circle(ctx, d.cid);
  if (c.state !== 'active') fail('circle.closing');
  const me = await memberDoc(ctx, d.cid, uid); const canInvite = c.ownerUid === uid || (me && me.role === 'editor' && c.editorsInvite === true && c.shape === 'B'); if (!canInvite) fail('entitlement.required');
  const roles = c.shape === 'B' ? cfg.ROLES_B : Object.keys(cfg.TEMPLATES[c.app] || {}); const role = d.role || 'viewer'; if (!roles.includes(role)) fail('input.invalid');
  if (c.shape === 'A') grants.kindsFor(c.app, role, d.extra || []);                                           // validates the named kinds now, not at accept
  const members = await ctx.db.collection(`circles/${d.cid}/members`).get(); if (members.size >= c.maxMembers) fail('circle.full');
  const { code } = await invites.createInvite(ctx, { type: 'circle', cid: d.cid, role, extra: c.shape === 'A' ? (d.extra || []) : [], mutual: c.shape === 'A' && d.mutual === true, createdBy: uid }, cfg.LIMITS.inviteHours.circle, 10);
  return { code, expiresAt: ctx.now() + cfg.LIMITS.inviteHours.circle * 3600000, role };
}
// What the invited person is shown before accepting: who, which app, which role, what they will see. No state changes (a wrong code still counts as a failed try).
async function previewCircleInvite(ctx, req) {
  const { uid } = await guard(ctx, req); const { inv } = await invites.lookup(ctx, uid, (req.data || {}).code, 'circle'); const c = await circle(ctx, inv.cid);
  const owner = (await memberDoc(ctx, inv.cid, c.ownerUid)) || {};
  return { app: c.app, name: c.name, shape: c.shape, role: inv.role, inviter: owner.displayName || '', sees: c.shape === 'A' ? Object.keys(grants.kindsFor(c.app, inv.role, inv.extra)) : cfg.CIRCLE_KINDS.filter((k) => k !== 'comments' || inv.role !== 'viewer'), ownerSeesYourName: true };
}
async function acceptCircleInvite(ctx, req) {
  const { uid } = await guard(ctx, req); await gate.requireMemberOrOpen(ctx, uid);   // sign-up gate (account/gate.js)
  const d = req.data || {}; if (d.age16 !== true) fail('circle.ageRequired');
  const { hash, inv } = await invites.lookup(ctx, uid, d.code, 'circle'); const c = await circle(ctx, inv.cid);
  if (c.state !== 'active') fail('circle.closing'); if (await safety.isBlocked(ctx, uid, c.ownerUid) || await safety.isBlocked(ctx, uid, inv.createdBy)) fail('invite.invalid');
  const mine = await refs(ctx, uid); if (mine.some((r) => r.cid === inv.cid)) fail('household.exists');
  if (mine.length >= cfg.LIMITS.total || mine.filter((r) => r.app === c.app).length >= cfg.LIMITS.perApp) fail('circle.limit');
  const u = (await store.get(ctx.db, `users/${uid}`)) || {}; const mdir = ctx.db.collection(`circles/${inv.cid}/members`);
  await ctx.db.runTransaction(async (tx) => {                          // the 5-member cap holds even for two accepts at once
    const iref = ctx.db.doc(`invites/${hash}`); const cur = (await tx.get(iref)).data(); if (!cur || cur.usedBy) fail('invite.invalid');
    if ((await tx.get(mdir)).size >= c.maxMembers) fail('circle.full');
    tx.update(iref, { usedBy: uid, usedAt: ctx.now() });
    tx.set(ctx.db.doc(`circles/${inv.cid}/members/${uid}`), { uid, role: inv.role, displayName: u.displayName || 'Me', color: u.color || 'blue', joinedAt: ts(ctx), age16: true });
  });
  await ctx.db.doc(`users/${uid}/circleRefs/${inv.cid}`).set({ app: c.app, name: c.name, role: inv.role, shape: c.shape });
  if (c.shape === 'A') {
    await grants.give(ctx, { owner: c.ownerUid, grantee: uid, cid: inv.cid, app: c.app, role: inv.role, kinds: grants.kindsFor(c.app, inv.role, inv.extra) });
    if (inv.mutual) await grants.give(ctx, { owner: uid, grantee: c.ownerUid, cid: inv.cid, app: c.app, role: 'viewer', kinds: grants.kindsFor(c.app, 'viewer', []) });   // buddies see each other
  }
  ctx.log.info('circle.joined', { uid, outcome: 'ok', code: c.app }); return { cid: inv.cid, app: c.app, role: inv.role, shape: c.shape };
}
async function changeCircleRole(ctx, req) {
  const { uid } = await guard(ctx, req); const d = req.data || {}; const c = await ownerOnly(ctx, d.cid, uid); if (c.state !== 'active') fail('circle.closing');
  const m = await memberDoc(ctx, d.cid, d.uid); if (!m || m.role === 'owner' || d.uid === uid) fail('not.found');
  const roles = c.shape === 'B' ? cfg.ROLES_B : Object.keys(cfg.TEMPLATES[c.app] || {}); if (!roles.includes(d.role)) fail('input.invalid');
  const kinds = c.shape === 'A' ? grants.kindsFor(c.app, d.role, d.extra || []) : null;
  await ctx.db.doc(`circles/${d.cid}/members/${d.uid}`).set({ role: d.role }, { merge: true }); await ctx.db.doc(`users/${d.uid}/circleRefs/${d.cid}`).set({ role: d.role }, { merge: true });
  if (kinds) { await grants.drop(ctx, { owner: uid, grantee: d.uid, cid: d.cid }); await grants.give(ctx, { owner: uid, grantee: d.uid, cid: d.cid, app: c.app, role: d.role, kinds }); }
  return { role: d.role };
}
async function deleteMine(ctx, cid, uid) {            // "Delete what I added" (and account deletion): records the person created in the shared space
  let n = 0; for (const kind of cfg.CIRCLE_KINDS) { const s = await ctx.db.collection(`circles/${cid}/${kind}`).where('createdBy', '==', uid).get(); for (const x of s.docs) { await x.ref.delete(); n++; } } return n;
}
async function removeMemberCore(ctx, c, cid, uid, { removeMine = false } = {}) {
  await ctx.db.doc(`circles/${cid}/members/${uid}`).delete(); await ctx.db.doc(`users/${uid}/circleRefs/${cid}`).delete();
  if (c.shape === 'A') { await grants.drop(ctx, { owner: c.ownerUid, grantee: uid, cid }); await grants.drop(ctx, { owner: uid, grantee: c.ownerUid, cid }); }
  return removeMine ? deleteMine(ctx, cid, uid) : 0;
}
async function leaveCircle(ctx, req) {
  const { uid } = await guard(ctx, req); const d = req.data || {}; const c = await circle(ctx, d.cid); const m = await memberDoc(ctx, d.cid, uid); if (!m) fail('not.found');
  if (c.ownerUid === uid) fail('circle.ownerMustTransfer');
  const removed = await removeMemberCore(ctx, c, d.cid, uid, { removeMine: d.deleteMine === true }); return { left: true, removed };
}
async function removeCircleMember(ctx, req) {
  const { uid } = await guard(ctx, req); const d = req.data || {}; const c = await ownerOnly(ctx, d.cid, uid);
  if (d.uid === uid || !(await memberDoc(ctx, d.cid, d.uid))) fail('not.found'); await removeMemberCore(ctx, c, d.cid, d.uid); return { removed: true };
}
async function closeCircle(ctx, req) {
  const { uid } = await guard(ctx, req); const c = await ownerOnly(ctx, (req.data || {}).cid, uid); const cid = req.data.cid; if (c.state === 'closing') return { closeAt: c.closeAt };
  const closeAt = ctx.now() + cfg.LIMITS.closeDays * DAY;
  await ctx.db.doc(`circles/${cid}`).set({ state: 'closing', closeAt }, { merge: true }); await revokeInvites(ctx, cid);
  if (c.shape === 'A') await grants.lower(ctx, { owner: uid, cid }); else for (const m of (await ctx.db.collection(`circles/${cid}/members`).get()).docs) await ctx.db.doc(`users/${m.id}/circleRefs/${cid}`).set({ closing: true }, { merge: true });
  return { closeAt };   // the rules make a closing circle read-only; the purge erases it after closeAt
}
async function revokeInvites(ctx, cid) { for (const d of (await ctx.db.collection('invites').where('cid', '==', cid).get()).docs) await d.ref.set({ revoked: true }, { merge: true }); }
async function transferCircle(ctx, req) {
  const { uid } = await guard(ctx, req); const d = req.data || {}; const c = await ownerOnly(ctx, d.cid, uid); if (c.shape !== 'B') fail('input.invalid');
  const m = await memberDoc(ctx, d.cid, d.uid); if (!m || m.role !== 'editor') fail('not.found'); await swapOwner(ctx, d.cid, uid, d.uid); return { owner: d.uid };
}
async function swapOwner(ctx, cid, from, to) {
  await ctx.db.doc(`circles/${cid}`).set({ ownerUid: to, offerUntil: ctx.fieldDelete }, { merge: true }); await ctx.db.doc(`circles/${cid}/members/${to}`).set({ role: 'owner' }, { merge: true });
  await ctx.db.doc(`users/${to}/circleRefs/${cid}`).set({ role: 'owner' }, { merge: true });
  if (from) { await ctx.db.doc(`circles/${cid}/members/${from}`).set({ role: 'editor' }, { merge: true }); await ctx.db.doc(`users/${from}/circleRefs/${cid}`).set({ role: 'editor' }, { merge: true }); }
}
// An owner who deleted their account left a Shape B circle on offer for 14 days: the first editor to claim it becomes owner.
async function claimCircle(ctx, req) {
  const { uid } = await guard(ctx, req); const c = await circle(ctx, (req.data || {}).cid); const cid = req.data.cid; const m = await memberDoc(ctx, cid, uid);
  if (c.ownerUid || !c.offerUntil || c.offerUntil <= ctx.now() || !m || m.role !== 'editor') fail('not.found'); await swapOwner(ctx, cid, null, uid); return { owner: uid };
}
// Account deletion: leave everything. Shape A owner: the circle ends. Shape B owner: offered to editors for 14 days, or deleted. Members: what they added is deleted too.
async function detachAll(ctx, uid) {
  let n = 0;
  for (const r of await refs(ctx, uid)) {
    const c = await store.get(ctx.db, `circles/${r.cid}`); if (!c) { await ctx.db.doc(`users/${uid}/circleRefs/${r.cid}`).delete(); continue; }
    n++;
    if (c.ownerUid !== uid) { await removeMemberCore(ctx, c, r.cid, uid, { removeMine: true }); continue; }
    const editors = (await ctx.db.collection(`circles/${r.cid}/members`).get()).docs.filter((x) => x.data().role === 'editor');
    if (c.shape === 'B' && editors.length) {
      await deleteMine(ctx, r.cid, uid); await ctx.db.doc(`circles/${r.cid}/members/${uid}`).delete(); await ctx.db.doc(`users/${uid}/circleRefs/${r.cid}`).delete();
      await ctx.db.doc(`circles/${r.cid}`).set({ ownerUid: null, offerUntil: ctx.now() + cfg.LIMITS.offerDays * DAY }, { merge: true });
    } else await eraseCircle(ctx, r.cid, c);
  }
  return n;
}
async function eraseCircle(ctx, cid, c) {
  for (const m of (await ctx.db.collection(`circles/${cid}/members`).get()).docs) { await ctx.db.doc(`users/${m.id}/circleRefs/${cid}`).delete(); if (c && c.shape === 'A' && c.ownerUid) { await grants.drop(ctx, { owner: c.ownerUid, grantee: m.id, cid }); await grants.drop(ctx, { owner: m.id, grantee: c.ownerUid, cid }); } }
  await revokeInvites(ctx, cid); await ctx.db.recursiveDelete(ctx.db.doc(`circles/${cid}`));
}
// Scheduled: closing circles past closeAt, unclaimed offers past offerUntil.
async function reap(ctx) {
  let n = 0;
  for (const d of (await ctx.db.collection('circles').where('state', '==', 'closing').where('closeAt', '<=', ctx.now()).limit(200).get()).docs) { await eraseCircle(ctx, d.id, d.data()); n++; }
  for (const d of (await ctx.db.collection('circles').where('ownerUid', '==', null).limit(200).get()).docs) { if (d.data().offerUntil && d.data().offerUntil <= ctx.now()) { await eraseCircle(ctx, d.id, d.data()); n++; } }
  return n;
}
async function myCircles(ctx, req) { const { uid } = await guard(ctx, req); return { circles: await refs(ctx, uid) }; }
module.exports = { createCircle, createCircleInvite, previewCircleInvite, acceptCircleInvite, changeCircleRole, leaveCircle, removeCircleMember, closeCircle, transferCircle, claimCircle, detachAll, eraseCircle, reap, myCircles };
