'use strict';
// Household setup (DATA-MODEL 3.2.1): create, invite, join, leave, remove, people without a login. Only functions write membership;
// the rules then give the partner access at once (they check households/{hid}/members on every request).
const { requireEntitled } = require('../lib/entitled');
const { fail } = require('../lib/errors');
const store = require('../lib/store');
const { SHAREABLE, LIMITS, PARTNER_DEFAULT, PARTNER_APPS } = require('../config/sharing');
const invites = require('./invites');
const gate = require('../account/gate');
const ent = require('../billing/entitlements');
const { compute } = ent;
const COLORS = ['blue', 'green', 'orange', 'purple', 'teal', 'pink'];

// Auth trigger: the person's own doc (rules: created by a function only). Safe to run twice.
async function onUserCreated(ctx, { uid, displayName }) {
  const name = String(displayName || '').replace(/[<>]/g, '').trim().slice(0, 40) || 'Me';
  await store.createOnce(ctx.db, `users/${uid}`, { displayName: name, color: COLORS[parseInt(uid.slice(0, 4), 36) % COLORS.length] || 'blue', householdId: '' });
  return { created: true };
}
const stamps = (ctx, uid) => ({ createdBy: uid, createdAt: ctx.ts(ctx.now()), updatedBy: uid, updatedAt: ctx.ts(ctx.now()) });
async function writeShares(ctx, uid) {      // default VIEW for every shareable kind (CEO 2026-12-18, R-9), never over a choice the person already made
  for (const kind of SHAREABLE) await store.createOnce(ctx.db, `users/${uid}/shares/${kind}`, { owner: uid, kind, level: PARTNER_DEFAULT, ...stamps(ctx, uid) });
}
// The per-app edit switch (R-9): {app, on}. on = the partner may change this app's records (edit on each of its kinds); off = back to view.
// A kind the owner set to 'none' stays 'none' when the switch goes off. The owner may also write their share docs directly (rules allow it); this is the one the app uses.
async function setPartnerEdit(ctx, req) {
  const { uid } = await requireEntitled(ctx, req, { allowFree: true, rate: 'sharing' }); const d = req.data || {};
  const kinds = Object.prototype.hasOwnProperty.call(PARTNER_APPS, d.app) ? PARTNER_APPS[d.app] : null; if (!kinds || typeof d.on !== 'boolean') fail('input.invalid');
  const now = ctx.ts(ctx.now());
  for (const kind of kinds) {
    const ref = ctx.db.doc(`users/${uid}/shares/${kind}`); const cur = await store.get(ctx.db, `users/${uid}/shares/${kind}`);
    const level = d.on ? 'edit' : cur && cur.level === 'none' ? 'none' : 'view';
    if (cur) await ref.set({ level, app: d.app, updatedBy: uid, updatedAt: now }, { merge: true }); else await ref.set({ owner: uid, kind, level, app: d.app, ...stamps(ctx, uid) });
  }
  ctx.log.info('household.editSwitch', { uid, kind: d.app, outcome: d.on ? 'edit' : 'view' }); return { app: d.app, edit: d.on };
}
async function me(ctx, uid) { const u = await store.get(ctx.db, `users/${uid}`); if (!u) fail('not.found'); return u; }
const member = (ctx, u) => ({ uid: u.uid, displayName: u.displayName || 'Me', color: u.color || 'blue', joinedAt: ctx.ts(ctx.now()) });

// users/{uid} trigger: a changed name or colour reaches the household's member record (members are written by functions only)
async function syncMember(ctx, { uid }) {
  const u = await store.get(ctx.db, `users/${uid}`); if (!u || !u.householdId) return { synced: false };
  const ref = `households/${u.householdId}/members/${uid}`, cur = await store.get(ctx.db, ref); if (!cur) return { synced: false };
  const displayName = String(u.displayName || '').replace(/[<>]/g, '').trim().slice(0, 40) || 'Me', color = String(u.color || 'blue').slice(0, 20);
  if (cur.displayName === displayName && cur.color === color) return { synced: false };
  await ctx.db.doc(ref).set({ displayName, color }, { merge: true }); return { synced: true };
}
// New households and joins only while sign-up is open (account/gate.js; CEO 2026-12-25 "coming soon"), except for someone who is or was
// in a household (users/{uid}.wasMember, stamped on create, join and leave/remove), so an owner who left can come back. The release's owner setup
// (tools/release/owner-setup-core.js, Admin SDK) passes {setup: true}; the callables in index.js pass only (ctx, req), so no app can.
async function createHousehold(ctx, req, { setup = false } = {}) {
  const { uid } = await requireEntitled(ctx, req, { allowFree: true, rate: 'sharing' }); const u = await me(ctx, uid);
  if (u.householdId) fail('household.exists');
  if (!setup && !gate.member(u)) await gate.requireOpen(ctx);                         // someone who was in a household before may start or join again
  const hid = `h_${ctx.id().replace(/-/g, '')}`;
  await ctx.db.doc(`households/${hid}`).create({ createdBy: uid, createdAt: ctx.ts(ctx.now()) });
  await ctx.db.doc(`households/${hid}/members/${uid}`).set(member(ctx, { ...u, uid }));
  await ctx.db.doc(`users/${uid}`).set({ householdId: hid, wasMember: true }, { merge: true }); await writeShares(ctx, uid);
  ctx.log.info('household.created', { uid, outcome: 'ok' }); return { householdId: hid };
}
async function createInvite(ctx, req) {
  const { uid } = await requireEntitled(ctx, req, { allowFree: true, rate: 'invite' }); const u = await me(ctx, uid); if (!u.householdId) fail('household.none');
  const members = await ctx.db.collection(`households/${u.householdId}/members`).get(); if (members.size >= LIMITS.household) fail('household.full');
  await invites.revokeOpen(ctx, uid, 'household');
  const { code } = await invites.createInvite(ctx, { type: 'household', hid: u.householdId, createdBy: uid }, LIMITS.inviteHours.household, 8);
  ctx.log.info('household.invite', { uid, outcome: 'ok' }); return { code, expiresAt: ctx.now() + LIMITS.inviteHours.household * 3600000 };
}
async function joinHousehold(ctx, req, { setup = false } = {}) {
  const { uid } = await requireEntitled(ctx, req, { allowFree: true });
  const u = await me(ctx, uid); if (u.householdId) fail('household.exists');
  if (!setup && !gate.member(u)) await gate.requireOpen(ctx);                         // someone who was in a household before may start or join again
  const { hash, inv } = await invites.lookup(ctx, uid, (req.data || {}).code, 'household');
  if (await require('../data-rights/safety').isBlocked(ctx, uid, inv.createdBy)) fail('invite.invalid');
  const hid = inv.hid; const mref = ctx.db.collection(`households/${hid}/members`);
  await ctx.db.runTransaction(async (tx) => {                       // one transaction: two simultaneous joins cannot both take the last seat
    const iref = ctx.db.doc(`invites/${hash}`); const cur = (await tx.get(iref)).data(); if (!cur || cur.usedBy) fail('invite.invalid');
    const all = await tx.get(mref); if (all.size >= LIMITS.household) fail('household.full');
    tx.update(iref, { usedBy: uid, usedAt: ctx.now() }); tx.set(ctx.db.doc(`households/${hid}/members/${uid}`), member(ctx, { ...u, uid })); tx.update(ctx.db.doc(`users/${uid}`), { wasMember: true, householdId: hid });
  });
  await writeShares(ctx, uid);
  for (const m of (await mref.get()).docs) await ent.syncHousehold(ctx, m.id).catch(() => {});     // a household plan now covers the partner
  ctx.log.info('household.joined', { uid, outcome: 'ok' }); return { householdId: hid };
}
// Shared by leaveHousehold, removeMember and account deletion. The person's own data stays theirs; the partner keeps the shared records.
async function detach(ctx, uid) {
  const u = await store.get(ctx.db, `users/${uid}`); const hid = u && u.householdId; if (!hid) return { left: false };
  // the households a person was in (server-only, userSecrets): their files stay in each for the members until the account is deleted, which
  // erases them (data-rights/deletion.js eraseAll, K-10 H5). At most the last 20.
  const sec = await store.get(ctx.db, `userSecrets/${uid}`); const past = ((sec && sec.pastHouseholds) || []).filter((h) => h !== hid);
  await ctx.db.doc(`userSecrets/${uid}`).set({ pastHouseholds: [...past, hid].slice(-20) }, { merge: true });
  await ctx.db.doc(`households/${hid}/members/${uid}`).delete(); await ctx.db.doc(`users/${uid}`).set({ householdId: '', wasMember: true }, { merge: true });   // wasMember: the sign-up gate lets them back in (account/gate.js)
  // Helper links the leaver made for this household stop working at once (review L10); the partner can make new ones.
  for (const d of (await ctx.db.collection('choreHelpers').where('uid', '==', uid).get()).docs) if (d.data().hid === hid && !d.data().revoked) await d.ref.set({ revoked: true, revokedAt: ctx.now(), revokedBy: 'left' }, { merge: true });
  const rest = (await ctx.db.collection(`households/${hid}/members`).get()).docs.map((d) => d.id);
  if (!rest.length) { await ctx.db.recursiveDelete(ctx.db.doc(`households/${hid}`)); return { left: true, closed: true }; }
  for (const p of rest) {            // a plan we gave the partner through the household ends
    const e = await store.get(ctx.db, `entitlements/${p}`);
    if (e && e.grants && e.grants.household) { delete e.grants.household; e.effective = compute(e, ctx.now()); e.v = (e.v || 0) + 1; e.updatedAt = ctx.now(); await ctx.db.doc(`entitlements/${p}`).set(e); await ent.publish(ctx, p, e); }
  }
  await ctx.db.doc(`households/${hid}`).set({ ent: ctx.fieldDelete }, { merge: true });
  for (const p of rest) await ent.syncHousehold(ctx, p).catch(() => {});                          // the partner's own plan may still cover others
  return { left: true };
}
async function leaveHousehold(ctx, req) {   // leaving or removing never waits on a verified email (a way out is always open)
  const { uid } = await requireEntitled(ctx, req, { allowFree: true, rate: 'sharing', verified: false }); const r = await detach(ctx, uid); if (!r.left) fail('household.none');
  ctx.log.info('household.left', { uid, outcome: 'ok' }); return { left: true };
}
async function removeMember(ctx, req) {
  const { uid } = await requireEntitled(ctx, req, { allowFree: true, rate: 'sharing', verified: false }); const target = (req.data || {}).uid;
  if (typeof target !== 'string' || target === uid) fail('input.invalid');
  const u = await me(ctx, uid); if (!u.householdId) fail('household.none');
  if (!(await ctx.db.doc(`households/${u.householdId}/members/${target}`).get()).exists) fail('not.found');
  await detach(ctx, target); ctx.log.info('household.removed', { uid, outcome: 'ok' }); return { removed: true };
}
// People without a login (Chores): max 10, name length checked.
async function people(ctx, req, op) {
  const { uid } = await requireEntitled(ctx, req, { allowFree: true, rate: 'sharing' }); const u = await me(ctx, uid); if (!u.householdId) fail('household.none');
  const d = req.data || {}; const base = `households/${u.householdId}/people`; const name = typeof d.name === 'string' ? d.name.replace(/[<>]/g, '').trim() : '';
  if (op !== 'remove' && (name.length < 1 || name.length > 30)) fail('input.invalid');
  if (op === 'add') { const all = await ctx.db.collection(base).get(); if (all.size >= LIMITS.people) fail('quota.exceeded'); const id = `p_${ctx.id().replace(/-/g, '').slice(0, 12)}`; await ctx.db.doc(`${base}/${id}`).set({ name, createdBy: uid, createdAt: ctx.ts(ctx.now()) }); return { id }; }
  if (typeof d.id !== 'string' || !/^[\w-]{1,64}$/.test(d.id) || !(await ctx.db.doc(`${base}/${d.id}`).get()).exists) fail('not.found');
  if (op === 'rename') await ctx.db.doc(`${base}/${d.id}`).set({ name }, { merge: true }); else await ctx.db.doc(`${base}/${d.id}`).delete();
  return { id: d.id };
}
module.exports = { onUserCreated, syncMember, setPartnerEdit, writeShares, createHousehold, createInvite, joinHousehold, leaveHousehold, removeMember, detach,
  addPerson: (c, r) => people(c, r, 'add'), renamePerson: (c, r) => people(c, r, 'rename'), removePerson: (c, r) => people(c, r, 'remove') };
