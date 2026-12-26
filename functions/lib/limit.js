'use strict';
const { fail } = require('./errors');
// Per-person counters in limits/{uid} (admin only), changed in a transaction:
//   rate:  a fixed window per function group (docs/architecture/08-server.md 8.4)
//   quota: day and month counters per key (AI calls and cost units; mirrored to account/usage so the app can show "12 of 20 left")
const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);
const monthKey = (ms) => new Date(ms).toISOString().slice(0, 7);

async function hit(ctx, uid, group, { limit, windowSec } = ctx.plans.LIMITS[group]) {
  const ref = ctx.db.doc(`limits/${uid}`);
  const now = ctx.now();
  const res = await ctx.db.runTransaction(async (tx) => {
    const s = await tx.get(ref); const d = s.exists ? s.data() : {};
    const w = (d.rate && d.rate[group]) || { start: 0, count: 0 };
    const fresh = now - w.start >= windowSec * 1000;
    const nw = fresh ? { start: now, count: 1 } : { start: w.start, count: w.count + 1 };
    if (nw.count > limit) return { ok: false, retryAfterSec: Math.ceil((w.start + windowSec * 1000 - now) / 1000) };
    tx.set(ref, { rate: { [group]: nw } }, { merge: true });
    return { ok: true };
  });
  if (!res.ok) fail('rate.limited', { retryAfterSec: res.retryAfterSec });
}

// Reserve `units` from a quota, or fail with quota.exceeded. cost is added later by addCost (real token counts).
async function reserve(ctx, uid, key, units, caps) {
  const ref = ctx.db.doc(`limits/${uid}`); const now = ctx.now(); const dk = dayKey(now); const mk = monthKey(now);
  return ctx.db.runTransaction(async (tx) => {
    const s = await tx.get(ref); const d = s.exists ? s.data() : {};
    const q = (d.quota && d.quota[key]) || {};
    const day = q.day === dk ? q.dayUsed || 0 : 0; const mon = q.month === mk ? q.monthUsed || 0 : 0; const cost = q.month === mk ? q.monthCostMicro || 0 : 0;
    const dayCost = q.day === dk ? q.dayCostMicro || 0 : 0;                                  // per-person day spend cap (caps.costMicroDay; 0 or absent = none)
    if (day + units > caps.day || mon + units > caps.month || cost >= caps.costMicroMonth || (caps.costMicroDay > 0 && dayCost >= caps.costMicroDay)) return { ok: false, day, mon, cost };
    const nq = { day: dk, dayUsed: day + units, month: mk, monthUsed: mon + units, monthCostMicro: cost, dayCostMicro: dayCost };
    tx.set(ref, { quota: { [key]: nq } }, { merge: true });
    return { ok: true, left: { day: caps.day - nq.dayUsed, month: caps.month - nq.monthUsed } };
  });
}
async function release(ctx, uid, key, units) { // give units back when the call produced nothing (provider error): the person is not charged
  const ref = ctx.db.doc(`limits/${uid}`);
  await ctx.db.runTransaction(async (tx) => {
    const s = await tx.get(ref); if (!s.exists) return; const q = (s.data().quota || {})[key]; if (!q) return;
    tx.set(ref, { quota: { [key]: { ...q, dayUsed: Math.max(0, (q.dayUsed || 0) - units), monthUsed: Math.max(0, (q.monthUsed || 0) - units) } } }, { merge: true });
  });
}
async function addCost(ctx, uid, key, micro) {
  const ref = ctx.db.doc(`limits/${uid}`);
  await ctx.db.runTransaction(async (tx) => {
    const s = await tx.get(ref); const q = ((s.exists ? s.data() : {}).quota || {})[key]; if (!q) return;
    const dk = dayKey(ctx.now());
    tx.set(ref, { quota: { [key]: { ...q, monthCostMicro: (q.monthCostMicro || 0) + micro, dayCostMicro: (q.day === dk ? q.dayCostMicro || 0 : 0) + micro } } }, { merge: true });
  });
}
async function usage(ctx, uid, key, caps) {
  const s = await ctx.db.doc(`limits/${uid}`).get(); const q = (s.exists && (s.data().quota || {})[key]) || {}; const now = ctx.now();
  const day = q.day === dayKey(now) ? q.dayUsed || 0 : 0; const mon = q.month === monthKey(now) ? q.monthUsed || 0 : 0;
  return { leftToday: Math.max(0, caps.day - day), leftMonth: Math.max(0, caps.month - mon) };
}
// Free lookups that cost us (food, maps, weather; ENTITLEMENTS §5.3): per account a minute window (LIMITS[group]) and a daily cap, and per
// caller IP the same two. The IP is never stored: only a keyed hash of ip | day (ipKey) keys an ipLimits/ counter, which a TTL policy removes after
// its day ends (expireAt, ipExpire), so counters cannot be joined across days or to an account. No IP (tests, the emulator) = only the account limits.
// expireAt of an ipLimits/{ipKey(ip, day)} counter: fixed by the key's own UTC day (end of that day + 1 hour), never moved by a later write
// (K-10 H6). With Firestore's TTL delay (up to about a day after expireAt) a counter is gone within 3 days of its first write.
const ipExpire = (ctx) => ctx.ts(Date.parse(dayKey(ctx.now()) + 'T00:00:00Z') + 86400e3 + 3600e3);
const ipOf = (req) => { const r = req && req.rawRequest; const h = r && r.headers ? String(r.headers['x-forwarded-for'] || '').split(',')[0].trim() : ''; return String((r && r.ip) || h || '').slice(0, 64); };
async function count(ctx, path, group, lim, windowSec, extra) {
  const ref = ctx.db.doc(path); const now = ctx.now();
  return ctx.db.runTransaction(async (tx) => {
    const s = await tx.get(ref); const d = s.exists ? s.data() : {}; const w = (d.rate && d.rate[group]) || { start: 0, count: 0 };
    const nw = now - w.start >= windowSec * 1000 ? { start: now, count: 1 } : { start: w.start, count: w.count + 1 };
    if (nw.count > lim) return { ok: false, retryAfterSec: Math.ceil((w.start + windowSec * 1000 - now) / 1000) };
    tx.set(ref, { rate: { [group]: nw }, ...(extra || {}) }, { merge: true }); return { ok: true };
  });
}
// The ipLimits/ key: HMAC-SHA256 of 'ip:' + ip + '|' + day with the server secret LOG_SALT (as lib/log.js), so nobody can rebuild it by
// hashing every address for the day (docs/ACCOUNTS.md §14). No LOG_SALT: a plain hash (tests, the emulator); in production that is never
// silent: a WARNING at startup (below) says to set it (LAUNCH-READINESS OP-13).
const saltNow = () => (process.env.LOG_SALT && process.env.LOG_SALT !== 'off' ? process.env.LOG_SALT : '');
function ipKey(ip, day) { const C = require('./crypto'), salt = saltNow(); return (salt ? C.hmacHex(salt, `ip:${ip}|${day}`) : C.sha256(`${ip}|${day}`)).slice(0, 40); }
const inProduction = () => !!process.env.K_SERVICE && process.env.FUNCTIONS_EMULATOR !== 'true';      // Cloud Run sets K_SERVICE; the emulator sets FUNCTIONS_EMULATOR
function warnIfNoSalt(out = console.warn) {
  if (!inProduction() || saltNow()) return false;
  out(JSON.stringify({ severity: 'WARNING', event: 'config.logSaltMissing', message: 'LOG_SALT is not set: IP rate-limit keys and log user codes are unkeyed. Set LOG_SALT (32+ random characters) in production.' }));
  return true;
}
warnIfNoSalt();
async function lookup(ctx, req, uid, group) {
  const cap = ctx.plans.LOOKUP_CAPS[group];
  await hit(ctx, uid, group);
  const day = await count(ctx, `limits/${uid}`, `${group}Day`, cap.day, 86400); if (!day.ok) fail('quota.exceeded', { retryAfterSec: day.retryAfterSec });
  const ip = ipOf(req); if (!ip) return;
  const path = `ipLimits/${ipKey(ip, dayKey(ctx.now()))}`; const exp = { expireAt: ipExpire(ctx) };
  const m = await count(ctx, path, group, cap.ipMinute, 60, exp); if (!m.ok) fail('rate.limited', { retryAfterSec: m.retryAfterSec });
  const dd = await count(ctx, path, `${group}Day`, cap.ipDay, 86400, exp); if (!dd.ok) fail('quota.exceeded', { retryAfterSec: dd.retryAfterSec });
}
// A public page with no account (calendarPublic): per caller IP, keyed like lookup() by ipKey(ip, day) in ipLimits/ (gone within 3 days), never
// the IP itself. No IP (tests, the emulator) = no IP limit. Returns {ok, retryAfterSec}; does not throw (an HTTP page answers 429 itself).
async function ipHit(ctx, ip, group) {
  if (!ip) return { ok: true }; const { limit: lim, windowSec } = ctx.plans.LIMITS[group];
  const path = `ipLimits/${ipKey(ip, dayKey(ctx.now()))}`;
  return count(ctx, path, group, lim, windowSec, { expireAt: ipExpire(ctx) });
}
// The caller's IP from X-Forwarded-For, counted from the END: each proxy we trust appends the address that connected to it, so the
// entries before them are whatever the caller sent and can be faked. hops = how many trusted proxies stand in front of the function:
//   1  the function's own address (Google's front end appends the connecting client: the last entry)
//   2  through a Firebase Hosting rewrite (Hosting appends the browser's address, then Google's front end appends Hosting's: the last
//      but one). The landing endpoints use 2 (functions/index.js; LANDING_XFF_HOPS overrides; check once on the first deploy).
// A shorter list (a direct call to the function's address) gives its first entry. Never stored: only hashed into a day key (ipHit).
function forwardedIp(headers, hops = 1) {
  const raw = headers && (headers['x-forwarded-for'] || headers['X-Forwarded-For']);
  const list = String(Array.isArray(raw) ? raw.join(',') : raw || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!list.length) return '';
  return list[Math.max(0, list.length - Math.max(1, hops | 0))].slice(0, 64);
}
module.exports = { forwardedIp, hit, reserve, release, addCost, usage, lookup, ipOf, ipHit, count, dayKey, monthKey };
Object.assign(module.exports, { ipKey, ipExpire, warnIfNoSalt });
