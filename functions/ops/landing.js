'use strict';
// The landing page's two endpoints (site/landing/landing.js), through hosting rewrites, same origin, no sign-in, no App Check.
//
// landingEvent  POST /api/landing-event   body {"variant":"mix","event":"view"|"signup"}, 200 bytes at most.
//   Counts views and sign-ups per variant, per UTC day: siteStats/{day}_{shard} = { day, shard, variants: { mix: { view, signup } }, updatedAt }.
//   Ten shards a day (a random one per event), so a busy page never waits on one document; the admin site sums a day's shards
//   (rules: admins read siteStats, no client writes it). Nothing about the visitor is kept or even read: no IP, no user agent,
//   no cookie, no id. The only limit is per instance (perInstanceMinute), so a flood costs at most that many writes a minute each.
//
// landingWaitlist  POST /api/landing-waitlist   body {"email":"…","variant":"mix"}, 600 bytes at most.
//   The waitlist (signup mode "waitlist", the default while the site says coming soon): waitlist/{sha256 of the lower-case email} =
//   { email, variant, first, last }. One document per address, so asking twice changes nothing but `last`. Answers 200
//   {"status":"joined"} the first time and {"status":"already"} after, so the page can say which. No client can read or write waitlist
//   (rules); the email is never logged. A filled `website` field (a hidden box people never see, only form-filling bots) is answered
//   like a success and nothing is kept.
// landingWaitlistLeave  POST /api/landing-waitlist-leave   body {"email":"…"}: the address is removed (site/leave/, linked from the form
//   and the privacy policy). The answer is the same whether or not it was on the list.
// Both are limited per instance and per caller IP (lib/limit.js ipHit, LIMITS.waitlistIp, as calendarPublic): the IP is only used to
//   key a counter by sha256(ip | day), kept two days at most (ipLimits/, TTL), never stored itself. No App Check: the page loads no
//   Firebase SDK (docs/DECISIONS.md 2026-12-25).

const VARIANTS = new Set(['c1', 'c2', 'c3', 'mix', 'custom']);
const EVENTS = new Set(['view', 'signup']);
const EMAIL = /^[^\s@<>()[\]\\,;:"]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
const LIMITS = { eventBytes: 200, waitBytes: 600, perInstanceMinute: 600, waitPerInstanceMinute: 60, shards: 10 };
const { sha256: sha } = require('../lib/crypto');
const limit = require('../lib/limit');
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);

function burst() { const b = { minute: 0, n: 0 }; return { b, ok(now, max) { const m = Math.floor(now / 60000); if (b.minute !== m) { b.minute = m; b.n = 0; } b.n++; return b.n <= max; } }; }
const eventBurst = burst(), waitBurst = burst();

function body(method, rawBody, max) {
  if (method !== 'POST') return { err: { status: 405, body: { code: 'input.invalid' } } };
  const text = String(rawBody || '');
  if (Buffer.byteLength(text) > max) return { err: { status: 413, body: { code: 'input.tooLarge' } } };
  try { const b = JSON.parse(text); if (b && typeof b === 'object' && !Array.isArray(b)) return { b }; } catch (_) { /* below */ }
  return { err: { status: 400, body: { code: 'input.invalid' } } };
}

// handleEvent(ctx, {method, rawBody}, {rnd}) -> {status, body}
async function handleEvent(ctx, { method, rawBody }, { rnd = Math.random } = {}) {
  const r = body(method, rawBody, LIMITS.eventBytes); if (r.err) return r.err;
  const { variant, event } = r.b;
  if (!VARIANTS.has(variant) || !EVENTS.has(event) || Object.keys(r.b).some((k) => k !== 'variant' && k !== 'event')) return { status: 400, body: { code: 'input.invalid' } };
  const now = ctx.now();
  if (!eventBurst.ok(now, LIMITS.perInstanceMinute)) return { status: 429, body: { code: 'rate.limited' } };
  const day = dayOf(now), shard = Math.floor(rnd() * LIMITS.shards) % LIMITS.shards, ref = ctx.db.doc(`siteStats/${day}_${shard}`);
  await ctx.db.runTransaction(async (tx) => {
    const s = await tx.get(ref); const d = s.exists ? s.data() : { day, shard, variants: {} };
    const variants = { ...(d.variants || {}) }; const v = { view: 0, signup: 0, ...(variants[variant] || {}) };
    v[event] = (v[event] || 0) + 1; variants[variant] = v;
    tx.set(ref, { day, shard, variants, updatedAt: now });
  });
  ctx.log.info('landing event', { fn: 'landingEvent', code: `${variant}.${event}`, outcome: 'counted' });
  return { status: 204, body: null };
}

// the address, checked: control characters (C0, DEL, C1) and bidi overrides are never part of an address: refused, so no stored email can
// carry them into a list or a CSV
function emailOf(b) {
  const email = typeof b.email === 'string' ? b.email.trim() : '';
  return !email || email.length > 254 || /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(email) || !EMAIL.test(email) ? null : email;
}
async function limited(ctx, ip) {
  if (!waitBurst.ok(ctx.now(), LIMITS.waitPerInstanceMinute)) return { status: 429, body: { code: 'rate.limited' } };
  const byIp = await limit.ipHit(ctx, ip, 'waitlistIp');
  return byIp.ok ? null : { status: 429, body: { code: 'rate.limited', retryAfterSec: Math.max(1, byIp.retryAfterSec || 60) } };
}

// handleWaitlist(ctx, {method, rawBody, ip}) -> {status, body}
async function handleWaitlist(ctx, { method, rawBody, ip = '' }) {
  const r = body(method, rawBody, LIMITS.waitBytes); if (r.err) return r.err;
  const email = emailOf(r.b), variant = VARIANTS.has(r.b.variant) ? r.b.variant : null;
  if (!email) return { status: 400, body: { code: 'input.email' } };
  const over = await limited(ctx, ip); if (over) return over;
  if (typeof r.b.website === 'string' && r.b.website.trim()) { ctx.log.info('waitlist', { fn: 'landingWaitlist', outcome: 'trap' }); return { status: 200, body: { status: 'joined' } }; }
  const now = ctx.now(), ref = ctx.db.doc(`waitlist/${sha(email.toLowerCase())}`);
  const again = await ctx.db.runTransaction(async (tx) => {
    const s = await tx.get(ref); const d = s.exists ? s.data() : null;
    tx.set(ref, { email, variant: d ? d.variant : variant, first: d ? d.first : now, last: now });
    return !!d;
  });
  ctx.log.info('waitlist', { fn: 'landingWaitlist', outcome: again ? 'again' : 'kept' });
  return { status: 200, body: { status: again ? 'already' : 'joined' } };
}

// handleLeave(ctx, {method, rawBody, ip}) -> {status, body}: the same answer whether or not the address was on the list
async function handleLeave(ctx, { method, rawBody, ip = '' }) {
  const r = body(method, rawBody, LIMITS.waitBytes); if (r.err) return r.err;
  const email = emailOf(r.b); if (!email) return { status: 400, body: { code: 'input.email' } };
  const over = await limited(ctx, ip); if (over) return over;
  const ref = ctx.db.doc(`waitlist/${sha(email.toLowerCase())}`), had = (await ref.get()).exists;
  if (had) await ref.delete();
  ctx.log.info('waitlist', { fn: 'landingWaitlistLeave', outcome: had ? 'removed' : 'none' });
  return { status: 200, body: { status: 'removed' } };
}

// the admin site's view of the counters: [{day, variants}] summed over shards (for a callable or a script; the site may also read siteStats itself)
function sumDays(docs) {
  const by = {};
  for (const d of docs) {
    const day = (by[d.day] = by[d.day] || { day: d.day, variants: {} });
    for (const [v, c] of Object.entries(d.variants || {})) { const t = (day.variants[v] = day.variants[v] || { view: 0, signup: 0 }); t.view += c.view || 0; t.signup += c.signup || 0; }
  }
  return Object.values(by).sort((a, b) => (a.day < b.day ? -1 : 1));
}

module.exports = { handleEvent, handleWaitlist, handleLeave, sumDays, LIMITS, VARIANTS, EVENTS, _bursts: { eventBurst, waitBurst } };
