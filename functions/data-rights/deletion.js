'use strict';
// Account deletion (App Store 5.1.1(v), Play, GDPR erasure). requestDeletion marks the account and schedules runDeletion after
// 14 days (cancelDeletion any time); "Delete now" (immediate:true) needs a login in the last 10 minutes. runDeletion is idempotent
// and re-runnable: every step tolerates "already gone", and the Auth user goes LAST so a failed run can be retried.
// Kept on purpose (and stated in the policy): reports about OTHER people's content; billing events 400 days (no personal fields).
const { requireEntitled } = require('../lib/entitled');
const { fail } = require('../lib/errors');
const { get } = require('../lib/store');
const community = require('./community'); const household = require('../sharing/household'); const circles = require('../sharing/circles'); const paddle = require('../billing/paddle');

const { LEGACY_TOP } = require('../config/legacy');
const WAIT_DAYS = 14; const DAY = 86400000; const FRESH_LOGIN_MS = 10 * 60 * 1000;
// server-only collections that hold a `uid` field
const BY_UID = ['bankItems', 'bankStates', 'healthTokens', 'healthLinks', 'healthAccounts', 'billingLinks', 'jobs', 'skinShares', 'choreHelpers', 'calendarShares', 'calendarStates', 'stakes', 'stakeCustomers', 'stravaStates', 'stravaTokens'];
const BY_DOC = ['userSecrets', 'limits', 'entitlements', 'blocks'];

// Release review H2: while the old Home Hub still uses this login, its data lives in the same users/{uid} tree; erasing the account
// would erase the old Hub. True when any old top-level collection holds a document (also a "missing" parent that only has
// subcollections, e.g. apps/hub/data/*), unless config/flags.oldHubRetired is true. Fails closed: if it cannot tell, it says "in use".
async function oldHubInUse(ctx, uid) {
  const flags = (await ctx.flags().catch(() => ({}))) || {}; if (flags.oldHubRetired === true) return false;
  try {
    const user = ctx.db.doc(`users/${uid}`);
    if (typeof user.listCollections === 'function') { const names = (await user.listCollections()).map((c) => c.id); if (names.some((n) => LEGACY_TOP.includes(n))) return true; }
    for (const top of LEGACY_TOP) {
      const col = ctx.db.collection(`users/${uid}/${top}`);
      if (typeof col.listDocuments === 'function') { if ((await col.listDocuments()).length) return true; }
      else if (!(await col.limit(1).get()).empty) return true;
    }
    return false;
  } catch (e) { ctx.log.error('deletion.oldHubCheck', { uid, outcome: 'error' }); return true; }
}

// verified:false + recentIfUnverified: deleting never waits on a verified email (App Store 5.1.1(v), GDPR erasure; LAUNCH-READINESS LG-14),
// but an unverified account needs a sign-in from the last 10 minutes. Stopping a deletion is always allowed.
async function requestDeletion(ctx, req) {
  const { uid, nowMs } = await requireEntitled(ctx, req, { allowFree: true, rate: 'deletion', verified: false, recentIfUnverified: true });
  if (await oldHubInUse(ctx, uid)) { ctx.log.warn('deletion.refused', { uid, outcome: 'oldHubInUse' }); fail('deletion.oldHubInUse'); }
  const immediate = !!(req.data && req.data.immediate);
  if (immediate) { const at = ((req.auth.token || {}).auth_time || 0) * 1000; if (!at || nowMs - at > FRESH_LOGIN_MS) fail('auth.recentLogin'); }
  const cur = await get(ctx.db, `deletions/${uid}`);
  if (cur && cur.status === 'pending' && !immediate) return { status: 'pending', runAt: cur.runAt, ...(await subsOf(ctx, uid)) };
  const runAt = immediate ? nowMs : nowMs + WAIT_DAYS * DAY;
  await ctx.db.doc(`deletions/${uid}`).set({ status: 'pending', runAt, requestedAt: nowMs });
  await ctx.db.doc(`users/${uid}/account/deletion`).set({ status: 'pending', runAt, requestedAt: nowMs });
  await ctx.tasks.enqueue({ name: `delete-${uid}-${runAt}`, queue: 'data-rights', atMs: runAt, data: { uid, runAt } });
  ctx.log.info('deletion.requested', { uid, outcome: immediate ? 'now' : 'scheduled' });
  return { status: 'pending', runAt, ...(await subsOf(ctx, uid)) };   // a web plan is cancelled by runDeletion; a store plan the person cancels in the store
}
// activeSubscription (any live plan, kept for older clients); storeSubscription: Apple or Google, which only the person can cancel (the
// app shows the store's steps); webSubscription: Paddle, which runDeletion cancels through Paddle's API before anything is erased
async function subsOf(ctx, uid) {
  const e = await get(ctx.db, `entitlements/${uid}`); const live = Object.values((e && e.subs) || {}).filter((s) => ['active', 'trialing', 'past_due'].includes(s.status));
  return { activeSubscription: live.length > 0, storeSubscription: live.some((s) => s.provider === 'apple' || s.provider === 'google'), webSubscription: live.some((s) => s.provider === 'paddle') };
}

async function cancelDeletion(ctx, req) {
  const { uid } = await requireEntitled(ctx, req, { allowFree: true, verified: false });
  const cur = await get(ctx.db, `deletions/${uid}`);
  if (!cur || cur.status !== 'pending') fail('not.found');
  await ctx.db.doc(`deletions/${uid}`).delete(); await ctx.db.doc(`users/${uid}/account/deletion`).delete();
  ctx.log.info('deletion.cancelled', { uid, outcome: 'ok' });
  return { status: 'cancelled' };       // the queued task still fires and finds nothing to do
}

async function eraseAll(ctx, uid) {
  const hid = ((await ctx.db.doc(`users/${uid}`).get()).data() || {}).householdId || '';      // read before detach clears it: the person's files in the household folder go too
  await circles.detachAll(ctx, uid);       // circles first: what the person added is deleted, an owned shared space is offered or ended
  await household.detach(ctx, uid);
  await ctx.storage.deletePrefix(`users/${uid}/`); await ctx.storage.deletePrefix(`exports/${uid}/`); await ctx.storage.deletePrefix(`skinPhotos/${uid}/`);   // sealed skin photos (client-written, storage.rules)
  if (hid) await ctx.storage.deletePrefix(`households/${hid}/files/${uid}/`);
  await community.erase(ctx, uid);        // what they shared in the Skin community
  await ctx.db.recursiveDelete(ctx.db.doc(`users/${uid}`));
  for (const c of BY_UID) { const s = await ctx.db.collection(c).where('uid', '==', uid).get(); for (const d of s.docs) await d.ref.delete(); }
  for (const c of BY_DOC) await ctx.db.doc(`${c}/${uid}`).delete();
  await ctx.auth.deleteUser(uid);
}

async function runDeletion(ctx, { uid, runAt }) {
  const cur = await get(ctx.db, `deletions/${uid}`);
  if (!cur || cur.status !== 'pending' || cur.runAt !== runAt || cur.runAt > ctx.now()) return { skipped: true };
  if (await oldHubInUse(ctx, uid)) {            // asked before the guard existed, or the old data came back: keep everything, ask again later
    await ctx.db.doc(`deletions/${uid}`).set({ status: 'blocked', reason: 'oldHubInUse', blockedAt: ctx.now() }, { merge: true });
    ctx.log.warn('deletion.refused', { uid, outcome: 'oldHubInUse' }); return { blocked: true };
  }
  // the web plan stops first (health-compliance §5.1 rule 8): if Paddle cannot be reached nothing is erased, the run fails and the queue
  // retries it (5 tries, 5 minutes apart), so a deleted person is never billed again for an account that no longer exists
  try { await paddle.cancelForDeletion(ctx, uid); } catch (e) {
    await ctx.db.doc(`deletions/${uid}`).set({ cancelFailedAt: ctx.now(), cancelCode: (e && e.code) || 'unknown' }, { merge: true });
    ctx.log.error('deletion.paddleCancelFailed', { uid, code: (e && e.code) || 'unknown', outcome: 'error' }); throw e;
  }
  await eraseAll(ctx, uid);
  await ctx.db.doc(`deletions/${uid}`).set({ status: 'done', doneAt: ctx.now(), expireAt: ctx.ts(ctx.now() + 30 * DAY) });   // tombstone: no personal data
  ctx.log.info('deletion.done', { uid, outcome: 'ok' });
  return { done: true };
}
// Auth trigger: the user was removed some other way (console, support). Erase the data now; no wait (the person is already gone).
async function onUserDeleted(ctx, { uid }) {
  try { await ctx.auth.deleteUser(uid); } catch (_) { /* already gone */ }
  // the account was removed in the console while the old Hub still holds its data under this uid: keep ALL data (an admin restores the
  // login or erases it by hand after "Retire the old Hub"); never erase the old Hub as a side effect (release review H2)
  if (await oldHubInUse(ctx, uid)) { await ctx.db.doc(`deletions/${uid}`).set({ status: 'blocked', reason: 'oldHubInUse', blockedAt: ctx.now() }, { merge: true }); ctx.log.error('deletion.authTriggerKept', { uid, outcome: 'oldHubInUse' }); return { blocked: true }; }
  try { await paddle.cancelForDeletion(ctx, uid); } catch (e) { ctx.log.error('deletion.paddleCancelFailed', { uid, code: (e && e.code) || 'unknown', outcome: 'authTrigger' }); }   // best effort: the login is already gone
  const noop = ctx.auth; const c2 = Object.assign({}, ctx, { auth: Object.assign({}, noop, { deleteUser: async () => {} }) });
  await eraseAll(c2, uid);
  await ctx.db.doc(`deletions/${uid}`).set({ status: 'done', doneAt: ctx.now(), expireAt: ctx.ts(ctx.now() + 30 * DAY) });
  ctx.log.info('deletion.authTrigger', { uid, outcome: 'ok' });
  return { done: true };
}
module.exports = { requestDeletion, cancelDeletion, runDeletion, onUserDeleted, eraseAll, oldHubInUse, WAIT_DAYS };
