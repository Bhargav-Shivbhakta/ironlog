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
const SIGNUP_RATE = { limit: 10, windowSec: 3600 }; const SIGNUP_IP = { limit: 20, windowSec: 3600 }; const CONSENT_RATE = { limit: 30, windowSec: 3600 }; const LOG_MAX = 50;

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

// New accounts only while sign-up is open (account/gate.js: config/flags.signupsOpen, off by default) and the admin site's
// "Stop new sign-ups" kill switch is off (admin/flags.js)
const gate = require('./gate');

async function completeSignup(ctx, req) {
  const uid = await requireSignedIn(ctx, req, { verified: false }); await limit.hit(ctx, uid, 'signup', SIGNUP_RATE);
  const d = req.data || {}; const acc = d.accept && typeof d.accept === 'object' ? d.accept : {};
  if (!CONSENTS.every((k) => acc[k] === true)) fail('input.invalid');
  const nowMs = ctx.now(); const user = await store.get(ctx.db, `users/${uid}`);
  let ageBand = user && user.ageBand;
  if (!ageBand) {
    if (!gate.member(user)) await gate.requireOpen(ctx);                                // only a new account: someone already set up or in a household is never refused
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
// --- The age step the raw SDK cannot skip (Identity Platform blocking function, index.js beforeUserCreated) -------------------------------
// 1 signupTicket {email, birthDate, accept}: BEFORE the account exists (no sign-in; App Check). Same age and consent checks as completeSignup;
//   under the minimum age it refuses and stores nothing. Else signupTickets/{sha256(email)} = {ageBand, birthYear, version, expires}, 30 minutes,
//   one use. The answer never says whether the address already has an account. Rate limited per caller IP (a keyed hash by day in ipLimits/, gone within 3 days).
// 2 beforeCreate (the blocking function): an email account is made only while sign-up is open (account/gate.js) and a live ticket for
//   that address exists. Accounts made with the Admin SDK (owner setup, console) do not run blocking functions.
// 3 applyTicket (the auth trigger onUserCreated, after the profile): writes the band, birth year and consents, deletes the ticket.
const TICKET_MS = 30 * 60 * 1000; const EMAIL = /^[^@\s]{1,64}@[^@\s]{1,190}\.[^@\s]{2,}$/;
const ticketPath = (email) => `signupTickets/${require('../lib/crypto').sha256(String(email || '').trim().toLowerCase()).slice(0, 48)}`;
async function signupTicket(ctx, req) {
  if (!(req.app && req.app.appId)) fail('appcheck.required');
  const d = req.data || {}; const email = typeof d.email === 'string' ? d.email.trim() : ''; const acc = d.accept && typeof d.accept === 'object' ? d.accept : {};
  if (!EMAIL.test(email) || !CONSENTS.every((k) => acc[k] === true)) fail('input.invalid');
  // per caller IP: a counter in ipLimits/ under a keyed hash of ip | day, which the TTL policy on expireAt removes within 3 days (lib/limit.js
  // ipExpire; the same store, key and expiry as lookup and ipHit). It was limits/ip_<hash>, which never expired (docs/ACCOUNTS.md §14).
  const ip = limit.ipOf(req); if (ip) {
    const path = `ipLimits/${limit.ipKey(ip, limit.dayKey(ctx.now()))}`;          // keyed hash (lib/limit.js ipKey, HMAC with LOG_SALT); never the IP
    const r = await limit.count(ctx, path, 'signupTicket', SIGNUP_IP.limit, SIGNUP_IP.windowSec, { expireAt: limit.ipExpire(ctx) });
    if (!r.ok) fail('rate.limited', { retryAfterSec: r.retryAfterSec });
  }
  await gate.requireOpen(ctx);
  const nowMs = ctx.now(); const age = ageOn(d.birthDate, nowMs); if (age === null) fail('input.invalid');
  if (age < await minAge(ctx)) { ctx.log.info('signup.refused', { fn: 'signupTicket', outcome: 'tooYoung' }); fail('account.tooYoung'); }
  const expires = nowMs + TICKET_MS;
  await ctx.db.doc(ticketPath(email)).set({ ageBand: bandOf(age), birthYear: Number(String(d.birthDate).slice(0, 4)), version: LEGAL_VERSION, at: nowMs, expires, expireAt: ctx.ts(expires + 86400e3) });
  return { ok: true, expiresAt: expires };
}
async function beforeCreate(ctx, { email, providers = [] }) {
  if (!email) fail('account.ageRequired');                      // every sign-up method of this app carries an email (email + password; later Apple and Google)
  if (!(await gate.open(ctx))) { ctx.log.info('signup.blocked', { fn: 'beforeUserCreated', outcome: 'closed' }); fail('account.signupClosed'); }
  const t = await store.get(ctx.db, ticketPath(email));
  if (!t || !(t.expires > ctx.now()) || !t.ageBand) { ctx.log.info('signup.blocked', { fn: 'beforeUserCreated', outcome: 'noTicket', count: providers.length }); fail('account.ageRequired'); }
  return { ageBand: t.ageBand };
}
async function applyTicket(ctx, { uid, email }) {
  if (!email) return { applied: false }; const path = ticketPath(email); const t = await store.get(ctx.db, path); if (!t) return { applied: false };
  const user = await store.get(ctx.db, `users/${uid}`);
  if (!(user && user.ageBand)) await ctx.db.doc(`users/${uid}`).set({ ageBand: t.ageBand, birthYear: t.birthYear }, { merge: true });
  const cur = await store.get(ctx.db, `users/${uid}/account/consent`); const at = t.at || ctx.now();
  await ctx.db.doc(`users/${uid}/account/consent`).set({ ...Object.fromEntries(CONSENTS.map((k) => [k, { version: t.version, at }])), signupAt: (cur && cur.signupAt) || at,
    log: logged(cur, CONSENTS.map((k) => ({ what: k, given: true, version: t.version, at }))) }, { merge: true });
  await ctx.db.doc(path).delete();
  return { applied: true };
}
module.exports = { completeSignup, setConsent, revokeSessions, signupTicket, beforeCreate, applyTicket, ticketPath, ageOn, bandOf, LEGAL_VERSION, MIN_AGE, CONSENTS };
