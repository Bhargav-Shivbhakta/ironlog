'use strict';
// Account deletion (App Store 5.1.1(v), Play, GDPR erasure). requestDeletion marks the account and schedules runDeletion after
// 14 days (cancelDeletion any time); "Delete now" (immediate:true) needs a login in the last 10 minutes. runDeletion is idempotent
// and re-runnable: every step tolerates "already gone", and the Auth user goes LAST so a failed run can be retried.
// Kept on purpose (and stated in the policy): reports about OTHER people's content; billing events 400 days (no personal fields).
const { requireEntitled } = require('../lib/entitled');
const { fail } = require('../lib/errors');
const { get } = require('../lib/store');
const { compute } = require('../billing/entitlements');
const ent = require('../billing/entitlements');

const WAIT_DAYS = 14; const DAY = 86400000; const FRESH_LOGIN_MS = 10 * 60 * 1000;
// server-only collections that hold a `uid` field
const BY_UID = ['bankItems', 'bankStates', 'healthTokens', 'healthLinks', 'healthAccounts', 'billingLinks', 'jobs'];
const BY_DOC = ['userSecrets', 'limits', 'entitlements', 'blocks'];

async function requestDeletion(ctx, req) {
  const { uid, nowMs } = await requireEntitled(ctx, req, { allowFree: true, rate: 'deletion' });
  const immediate = !!(req.data && req.data.immediate);
  if (immediate) { const at = ((req.auth.token || {}).auth_time || 0) * 1000; if (!at || nowMs - at > FRESH_LOGIN_MS) fail('auth.recentLogin'); }
  const cur = await get(ctx.db, `deletions/${uid}`);
  if (cur && cur.status === 'pending' && !immediate) return { status: 'pending', runAt: cur.runAt, activeSubscription: await hasSub(ctx, uid) };
  const runAt = immediate ? nowMs : nowMs + WAIT_DAYS * DAY;
  await ctx.db.doc(`deletions/${uid}`).set({ status: 'pending', runAt, requestedAt: nowMs });
  await ctx.db.doc(`users/${uid}/account/deletion`).set({ status: 'pending', runAt, requestedAt: nowMs });
  await ctx.tasks.enqueue({ name: `delete-${uid}-${runAt}`, queue: 'data-rights', atMs: runAt, data: { uid, runAt } });
  ctx.log.info('deletion.requested', { uid, outcome: immediate ? 'now' : 'scheduled' });
  return { status: 'pending', runAt, activeSubscription: await hasSub(ctx, uid) };   // the client tells the person to cancel the store plan first
}
async function hasSub(ctx, uid) { const e = await get(ctx.db, `entitlements/${uid}`); return !!e && Object.values(e.subs || {}).some((s) => ['active', 'trialing', 'past_due'].includes(s.status)); }

async function cancelDeletion(ctx, req) {
  const { uid } = await requireEntitled(ctx, req, { allowFree: true });
  const cur = await get(ctx.db, `deletions/${uid}`);
  if (!cur || cur.status !== 'pending') fail('not.found');
  await ctx.db.doc(`deletions/${uid}`).delete(); await ctx.db.doc(`users/${uid}/account/deletion`).delete();
  ctx.log.info('deletion.cancelled', { uid, outcome: 'ok' });
  return { status: 'cancelled' };       // the queued task still fires and finds nothing to do
}

async function leaveHousehold(ctx, uid) {
  const u = await get(ctx.db, `users/${uid}`); const hid = u && u.householdId; if (!hid) return;
  await ctx.db.doc(`households/${hid}/members/${uid}`).delete();
  const rest = (await ctx.db.collection(`households/${hid}/members`).get()).docs.map((d) => d.id);
  if (!rest.length) { await ctx.db.recursiveDelete(ctx.db.doc(`households/${hid}`)); return; }
  for (const p of rest) {            // the partner keeps the shared records (name removed by the client); a plan we gave them ends
    const e = await get(ctx.db, `entitlements/${p}`);
    if (e && e.grants && e.grants.household) { delete e.grants.household; e.effective = compute(e, ctx.now()); e.v = (e.v || 0) + 1; e.updatedAt = ctx.now(); await ctx.db.doc(`entitlements/${p}`).set(e); await ent.publish(ctx, p, e); }
  }
  await ctx.db.doc(`households/${hid}`).set({ ent: ctx.fieldDelete }, { merge: true });
}

async function eraseAll(ctx, uid) {
  await leaveHousehold(ctx, uid);
  await ctx.storage.deletePrefix(`users/${uid}/`); await ctx.storage.deletePrefix(`exports/${uid}/`);
  await ctx.db.recursiveDelete(ctx.db.doc(`users/${uid}`));
  for (const c of BY_UID) { const s = await ctx.db.collection(c).where('uid', '==', uid).get(); for (const d of s.docs) await d.ref.delete(); }
  for (const c of BY_DOC) await ctx.db.doc(`${c}/${uid}`).delete();
  await ctx.auth.deleteUser(uid);
}

async function runDeletion(ctx, { uid, runAt }) {
  const cur = await get(ctx.db, `deletions/${uid}`);
  if (!cur || cur.status !== 'pending' || cur.runAt !== runAt || cur.runAt > ctx.now()) return { skipped: true };
  await eraseAll(ctx, uid);
  await ctx.db.doc(`deletions/${uid}`).set({ status: 'done', doneAt: ctx.now(), expireAt: ctx.ts(ctx.now() + 30 * DAY) });   // tombstone: no personal data
  ctx.log.info('deletion.done', { uid, outcome: 'ok' });
  return { done: true };
}
// Auth trigger: the user was removed some other way (console, support). Erase the data now; no wait (the person is already gone).
async function onUserDeleted(ctx, { uid }) {
  try { await ctx.auth.deleteUser(uid); } catch (_) { /* already gone */ }
  const noop = ctx.auth; const c2 = Object.assign({}, ctx, { auth: Object.assign({}, noop, { deleteUser: async () => {} }) });
  await eraseAll(c2, uid);
  await ctx.db.doc(`deletions/${uid}`).set({ status: 'done', doneAt: ctx.now(), expireAt: ctx.ts(ctx.now() + 30 * DAY) });
  ctx.log.info('deletion.authTrigger', { uid, outcome: 'ok' });
  return { done: true };
}
module.exports = { requestDeletion, cancelDeletion, runDeletion, onUserDeleted, eraseAll, WAIT_DAYS };
