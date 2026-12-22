'use strict';
// Account set-up and safety calls (docs/LAUNCH-READINESS.md LG-5, LG-6, AC-7). None of them needs a verified email or a paid plan.
//   completeSignup {birthDate:'YYYY-MM-DD', accept:{terms, privacy, notMedical, healthData}}  -> {ageBand}
//       Right after the account is made (doors/signin.js). The server checks the age again (the client check is only the first gate):
//       under the minimum age (MIN_AGE, 18 by DECISIONS 2026-12-17 "minimum age 18"; never below 13, COPPA) it refuses and nothing is stored.
//       It keeps the age BAND and the birth year only (health-compliance §6.3: no full date of birth), written to users/{uid}.ageBand,
//       the field the AI door already reads (functions/ai/door.js). The band is set once; a later call only records new consents.
//       Consents (terms, privacy policy, "not medical advice" W1, health data C1) go to users/{uid}/account/consent with the legal
//       version and time, plus a short log (what, version, when). The client cannot write either (firestore.rules: account/* is read only).
//   setConsent {ai: true|false}  -> {ai}     AI help (C2) on or off; read by functions/ai/door.js and adapters/voice.js. Withdrawing is one call.
//   revokeSessions {}            -> {revokedAt}   "Sign out everywhere": every refresh token of the account stops working (Admin
//       revokeRefreshTokens); requireSignedIn refuses older ID tokens at once ('auth.revoked'). Firestore keeps accepting an ID token
//       already handed out until it expires (at most one hour): a Firebase limit, stated in the Account screen text.
const { fail } = require('../lib/errors');
const { requireSignedIn } = require('../lib/entitled');
const limit = require('../lib/limit');
const store = require('../lib/store');
const household = require('../sharing/household');

const LEGAL_VERSION = '2026-12-22-draft';          // app/legal/*.html carry the same date; change both together
const MIN_AGE = 18; const FLOOR_AGE = 13;           // config/flags.minAge may raise it, or lower it to 13 at the lowest (CEO decision only)
const CONSENTS = ['terms', 'privacy', 'notMedical', 'healthData'];
const SIGNUP_RATE = { limit: 10, windowSec: 3600 }; const CONSENT_RATE = { limit: 30, windowSec: 3600 }; const LOG_MAX = 50;

// whole years between a civil date and today's UTC date; null for anything that is not a real past date
function ageOn(birthDate, nowMs) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(birthDate || '')); if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]; const t = Date.UTC(y, mo - 1, d); const back = new Date(t);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;      // 2001-02-30 and the like
  const now = new Date(nowMs); if (t > nowMs) return null;
  let age = now.getUTCFullYear() - y; if (now.getUTCMonth() + 1 < mo || (now.getUTCMonth() + 1 === mo && now.getUTCDate() < d)) age -= 1;   // utc-ok: a day either side of a birthday is accepted
  return age >= 0 && age <= 120 ? age : null;
}
const bandOf = (age) => (age < 18 ? 'under18' : age < 30 ? '18-29' : age < 45 ? '30-44' : age < 60 ? '45-59' : '60+');
async function minAge(ctx) { const f = (await ctx.flags().catch(() => ({}))) || {}; const n = Number(f.minAge); return Number.isInteger(n) ? Math.max(FLOOR_AGE, n) : MIN_AGE; }
const logged = (cur, entries) => [...((cur && Array.isArray(cur.log)) ? cur.log : []), ...entries].slice(-LOG_MAX);

async function completeSignup(ctx, req) {
  const uid = await requireSignedIn(ctx, req, { verified: false }); await limit.hit(ctx, uid, 'signup', SIGNUP_RATE);
  const d = req.data || {}; const acc = d.accept && typeof d.accept === 'object' ? d.accept : {};
  if (!CONSENTS.every((k) => acc[k] === true)) fail('input.invalid');
  const nowMs = ctx.now(); const user = await store.get(ctx.db, `users/${uid}`);
  let ageBand = user && user.ageBand;
  if (!ageBand) {
    const age = ageOn(d.birthDate, nowMs); if (age === null) fail('input.invalid');
    if (age < await minAge(ctx)) { ctx.log.info('signup.refused', { fn: 'completeSignup', uid, outcome: 'tooYoung' }); fail('account.tooYoung'); }   // nothing about the person is written
    ageBand = bandOf(age);
    if (!user) await household.onUserCreated(ctx, { uid, displayName: '' });           // the auth trigger may not have run yet: make the profile first, the same way
    await ctx.db.doc(`users/${uid}`).set({ ageBand, birthYear: Number(String(d.birthDate).slice(0, 4)) }, { merge: true });
  }
  const ref = ctx.db.doc(`users/${uid}/account/consent`); const cur = await store.get(ctx.db, `users/${uid}/account/consent`);
  const rec = Object.fromEntries(CONSENTS.map((k) => [k, { version: LEGAL_VERSION, at: nowMs }]));
  await ref.set({ ...rec, signupAt: (cur && cur.signupAt) || nowMs, log: logged(cur, CONSENTS.map((k) => ({ what: k, given: true, version: LEGAL_VERSION, at: nowMs }))) }, { merge: true });
  ctx.log.info('signup.done', { fn: 'completeSignup', uid, outcome: 'ok' });
  return { ageBand, version: LEGAL_VERSION };
}

async function setConsent(ctx, req) {
  const uid = await requireSignedIn(ctx, req, { verified: false }); await limit.hit(ctx, uid, 'consent', CONSENT_RATE);
  const d = req.data || {}; if (typeof d.ai !== 'boolean') fail('input.invalid');
  const cur = await store.get(ctx.db, `users/${uid}/account/consent`); const nowMs = ctx.now();
  await ctx.db.doc(`users/${uid}/account/consent`).set({ ai: d.ai, aiAt: nowMs, aiVersion: LEGAL_VERSION, log: logged(cur, [{ what: 'ai', given: d.ai, version: LEGAL_VERSION, at: nowMs }]) }, { merge: true });
  ctx.log.info('consent.set', { fn: 'setConsent', uid, outcome: d.ai ? 'on' : 'off' });
  return { ai: d.ai };
}

async function revokeSessions(ctx, req) {
  const uid = await requireSignedIn(ctx, req, { verified: false }); await limit.hit(ctx, uid, 'revoke');
  if (typeof ctx.auth.revoke !== 'function') fail('server.error');
  await ctx.auth.revoke(uid); const at = ctx.now();
  await ctx.db.doc(`users/${uid}/account/sessions`).set({ revokedAt: at }, { merge: true });
  ctx.log.info('sessions.revoked', { fn: 'revokeSessions', uid, outcome: 'ok' });
  return { revokedAt: at };
}
module.exports = { completeSignup, setConsent, revokeSessions, ageOn, bandOf, LEGAL_VERSION, MIN_AGE, CONSENTS };
