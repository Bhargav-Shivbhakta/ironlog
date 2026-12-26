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
const { sha256 } = require('../lib/crypto');
const WAIT_DAYS = 14; const DAY = 86400000; const FRESH_LOGIN_MS = 10 * 60 * 1000;
// server-only collections that hold a `uid` field
const BY_UID = ['bankItems', 'bankStates', 'healthTokens', 'healthLinks', 'healthAccounts', 'billingLinks', 'jobs', 'skinShares', 'choreHelpers', 'calendarShares', 'calendarStates', 'stakes', 'stakeCustomers', 'stravaStates', 'stravaTokens'];
const BY_DOC = ['userSecrets', 'limits', 'entitlements', 'blocks'];
// more server-only records that name the person (release hardening 2026-12-26; functions/test/deletion-coverage.test.js lists every
// collection the server writes and says for each one how it is erased, or why it is kept)
const BY_FIELD = [['invites', 'createdBy'], ['invites', 'usedBy'], ['groceryKrogerStates', 'uid']];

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

// The landing waitlist keys an address by the SHA-256 of its lower-case form (ops/landing.js). The account's address is read from Auth
// before the Auth user goes (or given by the Auth trigger, which runs after); no address known = nothing to remove.
async function eraseWaitlist(ctx, uid, email) {
  let e = email; if (!e && ctx.auth && typeof ctx.auth.email === 'function') e = await ctx.auth.email(uid).catch(() => null);
  if (typeof e !== 'string' || !e.includes('@')) return false;
  const ref = ctx.db.doc(`waitlist/${sha256(e.trim().toLowerCase())}`); const had = (await ref.get()).exists; if (had) await ref.delete();
  return had;
}
// Stored call results keyed by the person (lib/idempotency.js guardCall: idem/ai_<uid>_..., an AI answer kept an hour for a repeat call).
// A TTL policy removes them too (tools/release/ttl-policies.js); this makes the erasure immediate. Ids are a range: ai_<uid>_ .. ai_<uid>_\uf8ff.
async function eraseIdem(ctx, uid) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) return 0;
  const pre = `ai_${uid}_`; const s = await ctx.db.collection('idem').where('__name__', '>=', pre).where('__name__', '<', pre + '\uf8ff').get();
  for (const d of s.docs) await d.ref.delete();
  return s.size;
}
const HID = /^[A-Za-z0-9_-]{1,128}$/;
async function eraseAll(ctx, uid, { email = null } = {}) {
  // The household id is read before detach clears it, and saved on deletions/{uid} first (K-10 H4): a run that fails after detach and is
  // retried still knows it. Past households (household.detach keeps them in userSecrets/{uid}.pastHouseholds, K-10 H5) are erased too: the
  // person's files stay in a household they left until the account goes.
  const del = (await ctx.db.doc(`deletions/${uid}`).get()).data() || {};
  const hid = ((await ctx.db.doc(`users/${uid}`).get()).data() || {}).householdId || del.householdId || '';
  if (hid && hid !== del.householdId) await ctx.db.doc(`deletions/${uid}`).set({ householdId: hid }, { merge: true });
  await eraseWaitlist(ctx, uid, email);
  await circles.detachAll(ctx, uid);       // circles first: what the person added is deleted, an owned shared space is offered or ended
  await household.detach(ctx, uid);
  await ctx.storage.deletePrefix(`users/${uid}/`); await ctx.storage.deletePrefix(`exports/${uid}/`); await ctx.storage.deletePrefix(`skinPhotos/${uid}/`);   // sealed skin photos (client-written, storage.rules)
  const past = ((await ctx.db.doc(`userSecrets/${uid}`).get()).data() || {}).pastHouseholds || [];
  for (const h of [...new Set([hid, ...past])].filter((x) => typeof x === 'string' && HID.test(x))) {
    await ctx.storage.deletePrefix(`households/${h}/files/${uid}/`);
    // the person was the last member: the household is gone (household.detach), so are the files earlier members left in it
    if ((await ctx.db.collection(`households/${h}/members`).limit(1).get()).empty) await ctx.storage.deletePrefix(`households/${h}/`);
  }
  await community.erase(ctx, uid);        // what they shared in the Skin community
  await ctx.db.recursiveDelete(ctx.db.doc(`users/${uid}`));
  for (const c of BY_UID) { const s = await ctx.db.collection(c).where('uid', '==', uid).get(); for (const d of s.docs) await d.ref.delete(); }
  for (const c of BY_DOC) await ctx.db.doc(`${c}/${uid}`).delete();
  for (const [c, f] of BY_FIELD) { const s = await ctx.db.collection(c).where(f, '==', uid).get(); for (const d of s.docs) await d.ref.delete(); }
  await eraseIdem(ctx, uid);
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
async function onUserDeleted(ctx, { uid, email = null }) {
  try { await ctx.auth.deleteUser(uid); } catch (_) { /* already gone */ }
  // the account was removed in the console while the old Hub still holds its data under this uid: keep ALL data (an admin restores the
  // login or erases it by hand after "Retire the old Hub"); never erase the old Hub as a side effect (release review H2)
  if (await oldHubInUse(ctx, uid)) { await ctx.db.doc(`deletions/${uid}`).set({ status: 'blocked', reason: 'oldHubInUse', blockedAt: ctx.now() }, { merge: true }); ctx.log.error('deletion.authTriggerKept', { uid, outcome: 'oldHubInUse' }); return { blocked: true }; }
  try { await paddle.cancelForDeletion(ctx, uid); } catch (e) { ctx.log.error('deletion.paddleCancelFailed', { uid, code: (e && e.code) || 'unknown', outcome: 'authTrigger' }); }   // best effort: the login is already gone
  const noop = ctx.auth; const c2 = Object.assign({}, ctx, { auth: Object.assign({}, noop, { deleteUser: async () => {} }) });
  await eraseAll(c2, uid, { email });
  await ctx.db.doc(`deletions/${uid}`).set({ status: 'done', doneAt: ctx.now(), expireAt: ctx.ts(ctx.now() + 30 * DAY) });
  ctx.log.info('deletion.authTrigger', { uid, outcome: 'ok' });
  return { done: true };
}
// Deletions that should have run and did not (the queue gives up after 5 tries; a Paddle or Storage failure each time): one alert a day
// from the daily purge, with counts only (K-10 low). The person is still waiting to be erased: the runbook says how to run it again.
const STUCK_MS = 24 * 3600e3;
async function stuck(ctx) {
  const snap = await ctx.db.collection('deletions').where('status', '==', 'pending').limit(200).get();
  const late = snap.docs.map((d) => d.data()).filter((d) => typeof d.runAt === 'number' && d.runAt < ctx.now() - STUCK_MS);
  if (!late.length) return { stuck: 0 };
  const paddle = late.filter((d) => d.cancelFailedAt).length;
  ctx.log.error('deletion.stuck', { fn: 'purge', count: late.length, outcome: 'stuck' });
  await require('../ops/alert').raise(ctx, 'deletion', [`${late.length} account deletion(s) are more than a day late (${paddle} stopped at the Paddle cancel).`,
    'Firestore deletions/: status pending. Runbook: docs/runbooks/incident.md; run the deletion again once the cause is fixed.'], { everyMin: 20 * 60 }).catch(() => {});
  return { stuck: late.length };
}
module.exports = { stuck, requestDeletion, cancelDeletion, runDeletion, onUserDeleted, eraseAll, oldHubInUse, WAIT_DAYS, BY_UID, BY_DOC, BY_FIELD };
