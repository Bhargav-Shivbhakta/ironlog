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
//   { email, variant, first, last }. One document per address, so asking twice changes nothing but `last`. The answer is the same
//   200 {"status":"ok"} for a new address and one already on the list, so nobody can test whether an address is listed (the page tells
//   "already on the list" from its own device's memory, site/landing/sections/signup/section.js). No client can read or write waitlist
//   (rules); the email is never logged. A filled `website` field (a hidden box people never see, only form-filling bots) gets the same
//   answer and nothing is kept.
// landingWaitlistLeave  POST /api/landing-waitlist-leave   body {"email":"…"}: the address is removed (site/leave/, linked from the form
//   and the privacy policy). The answer is the same whether or not it was on the list.
// Both endpoints refuse a request without an Origin header of ours or that did not come through our Hosting rewrite (403; ORIGINS and
//   viaHosting below), or not sent as Content-Type application/json (415), so another site's form or a plain cross-site post cannot fill
//   or empty the list. Joins and leaves each stop at their own cap a day (config/flags.waitlistDayCap, default 10,000 joins;
//   config/flags.waitlistLeaveDayCap, default 2,000 leaves; 429), the backstop for a caller who fakes the forwarding headers on the
//   function's own address. Separate caps, so a flood of joins never stops anyone leaving (security review M1). Reaching a cap raises the
//   ops alert `waitlist.cap` (ops/alert.js: an ERROR log line and one email). These caps only limit the damage: real protection needs a
//   challenge (reCAPTCHA / App Check on the page) or a mailed confirmation link (double opt-in), both waiting on the email provider the
//   CEO has not chosen yet (docs/RELEASE.md K1b). Both are limited per instance and per caller IP
//   (lib/limit.js ipHit, LIMITS.waitlistIp, as calendarPublic): the IP is the trusted X-Forwarded-For hop (lib/limit.js forwardedIp,
//   index.js), only used to key a counter by sha256(ip | day), deleted within three days (ipLimits/, TTL from the key's day), never stored itself. No App Check:
//   the page loads no Firebase SDK (docs/DECISIONS.md 2026-12-25).

const VARIANTS = new Set(['c1', 'c2', 'c3', 'mix', 'custom']);
const EVENTS = new Set(['view', 'signup']);
const EMAIL = /^[^\s@<>()[\]\\,;:"]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
const LIMITS = { eventBytes: 200, waitBytes: 600, perInstanceMinute: 600, waitPerInstanceMinute: 60, waitDayCap: 10000, leaveDayCap: 2000, alertEveryMs: 10 * 60000, waitHops: 2, shards: 10 };
const { sha256: sha } = require('../lib/crypto');
const limit = require('../lib/limit');
// the addresses the landing page is served from: the project's own Firebase Hosting domains (production and staging are separate
// projects), plus the public domain. The domain is not decided yet (LG-21): LANDING_ORIGINS (comma separated, functions/.env) REPLACES
// the placeholder https://wrenna.app and https://www.wrenna.app; the project's own domains always stay (docs/RELEASE.md).
function originsOf(env = process.env) {
  const project = env.GCLOUD_PROJECT || env.GCP_PROJECT || (() => { try { return JSON.parse(env.FIREBASE_CONFIG || '{}').projectId; } catch (_) { return ''; } })();
  const listed = String(env.LANDING_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  return new Set([...(project ? [`https://${project}.web.app`, `https://${project}.firebaseapp.com`] : []), ...(listed.length ? listed : ['https://wrenna.app', 'https://www.wrenna.app'])]);
}
const ORIGINS = originsOf();
// Came through our Firebase Hosting rewrite: X-Forwarded-Host (set by Hosting) is one of our sites, and X-Forwarded-For has at least the
// hops Hosting and Google's front end add (lib/limit.js forwardedIp). A call to the function's own address has neither, unless the caller
// writes both headers by hand: that is possible, so the per-day cap below is the backstop (DECISIONS 2026-12-26).
function viaHosting(headers, origins, hops) {
  const host = header(headers, 'x-forwarded-host').split(',')[0].trim().toLowerCase();
  const hosts = new Set([...origins].map((o) => { try { return new URL(o).host; } catch (_) { return ''; } }));
  const n = header(headers, 'x-forwarded-for').split(',').map((s) => s.trim()).filter(Boolean).length;
  return !!host && hosts.has(host) && n >= hops;
}
// joins and leaves each count against their own cap a day for the whole site (review M1): a join flood fills only the join cap.
// config/flags.waitlistDayCap (joins, default 10,000) and config/flags.waitlistLeaveDayCap (leaves, default 2,000); separate counter documents.
const CAPS = {
  join: { flag: 'waitlistDayCap', def: () => LIMITS.waitDayCap, path: 'limits/_waitlistDay', group: 'waitlistDay', fn: 'landingWaitlist' },
  leave: { flag: 'waitlistLeaveDayCap', def: () => LIMITS.leaveDayCap, path: 'limits/_waitlistLeaveDay', group: 'waitlistLeaveDay', fn: 'landingWaitlistLeave' },
};
const alerted = { join: 0, leave: 0 };   // per instance: the owner's alert is raised at most once every LIMITS.alertEveryMs, so a flood does not add two writes per request
async function dayCapHit(ctx, which) {
  const c = CAPS[which], flags = (await ctx.flags().catch(() => ({}))) || {};
  const set = Number(flags[c.flag]), cap = Number.isFinite(set) && set > 0 ? Math.floor(set) : c.def();
  const r = await limit.count(ctx, c.path, c.group, cap, 86400);
  if (r.ok) return null;
  ctx.log.warn('waitlist day cap', { fn: c.fn, outcome: 'dayCap', code: which, count: cap });
  if (ctx.now() - alerted[which] >= LIMITS.alertEveryMs) {
    alerted[which] = ctx.now();
    try { await require('./alert').raise(ctx, 'waitlist.cap', [`Waitlist ${which} cap reached: ${cap} a day (config/flags.${c.flag}).`, `Every ${which} is refused (429) until the window ends.`, 'Runbook: docs/RELEASE.md K1b.']); }
    catch (e) { ctx.log.warn('waitlist cap alert failed', { fn: c.fn, code: (e && e.code) || 'unknown' }); }
  }
  return { status: 429, body: { code: 'rate.limited', retryAfterSec: Math.max(1, r.retryAfterSec || 3600) } };
}
function header(headers, k) { const key = Object.keys(headers || {}).find((x) => x.toLowerCase() === k); const v = key ? headers[key] : ''; return Array.isArray(v) ? v.join(',') : String(v || ''); }
// our page, sending JSON: else 403 / 415
function fromOurPage(headers, origins = ORIGINS, hops = LIMITS.waitHops) {
  if (!origins.has(header(headers, 'origin')) || !viaHosting(headers, origins, hops)) return { status: 403, body: { code: 'blocked' } };
  if (!/^application\/json\s*(;|$)/i.test(header(headers, 'content-type'))) return { status: 415, body: { code: 'input.invalid' } };
  return null;
}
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
async function handleWaitlist(ctx, { method, rawBody, ip = '', headers = {}, origins = ORIGINS, hops = LIMITS.waitHops }) {
  const r = body(method, rawBody, LIMITS.waitBytes); if (r.err) return r.err;
  const foreign = fromOurPage(headers, origins, hops); if (foreign) return foreign;
  const email = emailOf(r.b), variant = VARIANTS.has(r.b.variant) ? r.b.variant : null;
  if (!email) return { status: 400, body: { code: 'input.email' } };
  const over = await limited(ctx, ip); if (over) return over;
  if (typeof r.b.website === 'string' && r.b.website.trim()) { ctx.log.info('waitlist', { fn: 'landingWaitlist', outcome: 'trap' }); return { status: 200, body: { status: 'ok' } }; }
  const capped = await dayCapHit(ctx, 'join'); if (capped) return capped;
  const now = ctx.now(), ref = ctx.db.doc(`waitlist/${sha(email.toLowerCase())}`);
  const again = await ctx.db.runTransaction(async (tx) => {
    const s = await tx.get(ref); const d = s.exists ? s.data() : null;
    tx.set(ref, { email, variant: d ? d.variant : variant, first: d ? d.first : now, last: now });
    return !!d;
  });
  ctx.log.info('waitlist', { fn: 'landingWaitlist', outcome: again ? 'again' : 'kept' });
  return { status: 200, body: { status: 'ok' } };                                     // the same answer either way (see the top)
}

// handleLeave(ctx, {method, rawBody, ip}) -> {status, body}: the same answer whether or not the address was on the list
async function handleLeave(ctx, { method, rawBody, ip = '', headers = {}, origins = ORIGINS, hops = LIMITS.waitHops }) {
  const r = body(method, rawBody, LIMITS.waitBytes); if (r.err) return r.err;
  const foreign = fromOurPage(headers, origins, hops); if (foreign) return foreign;
  const email = emailOf(r.b); if (!email) return { status: 400, body: { code: 'input.email' } };
  const over = await limited(ctx, ip); if (over) return over;
  const capped = await dayCapHit(ctx, 'leave'); if (capped) return capped;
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

module.exports = { handleEvent, handleWaitlist, handleLeave, originsOf, fromOurPage, viaHosting, sumDays, LIMITS, VARIANTS, EVENTS, _bursts: { eventBurst, waitBurst }, _alerted: alerted };
