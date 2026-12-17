'use strict';
// Normalised health samples (one shape for the Shortcut bridge, Junction and Terra) and the one writer into users/{uid}/healthInbox/{id}.
// The inbox is function-written and never shareable (health is H/H+ data): the person's app imports from it through the Training/Diet/Water engines, which keep
// hand-typed values (typed-value protection, native README). Deterministic ids make every delivery idempotent. Body bundle checked on every write.
const { fail } = require('../lib/errors');
const { sha256 } = require('../lib/crypto');
const store = require('../lib/store');
const TYPES = {
  steps: [0, 200000], activeEnergyKcal: [0, 20000], restingHeartRate: [20, 250], heartRate: [20, 260], weightKg: [20, 500], bodyFatPct: [2, 70], sleepMinutes: [0, 1440],
  workoutMinutes: [0, 1440], distanceM: [0, 500000], waterMl: [0, 20000], vo2max: [10, 100], hrvMs: [1, 500],
};
const DAY = 86400e3;
function cleanSample(s, now) {
  if (!s || typeof s !== 'object' || !TYPES[s.type]) return null; const [lo, hi] = TYPES[s.type]; const v = Number(s.value); if (!Number.isFinite(v) || v < lo || v > hi) return null;
  const start = typeof s.start === 'number' ? s.start : Date.parse(s.start); const end = s.end === undefined ? start : typeof s.end === 'number' ? s.end : Date.parse(s.end);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start || start > now + 3600e3 || start < now - 400 * DAY || end - start > 2 * DAY) return null;
  return { type: s.type, value: Math.round(v * 100) / 100, start, end, source: String(s.source || 'unknown').replace(/[^\w.-]/g, '').slice(0, 24) || 'unknown' };
}
async function bodyActive(ctx, uid) { const e = await store.get(ctx.db, `entitlements/${uid}`); return !!(e && e.effective && e.effective.b * 1000 > ctx.now()); }
// -> {accepted, rejected, duplicates}
async function write(ctx, uid, raw, { max = 500 } = {}) {
  if (!Array.isArray(raw) || raw.length > max) fail('input.invalid');
  if (!(await bodyActive(ctx, uid))) fail('entitlement.required', { bundle: 'b' });
  const now = ctx.now(); let accepted = 0; let rejected = 0; let duplicates = 0;
  for (const r of raw) {
    const s = cleanSample(r, now); if (!s) { rejected++; continue; }
    const id = sha256(`${uid}|${s.type}|${s.start}|${s.end}|${s.source}`).slice(0, 32);
    if (await store.createOnce(ctx.db, `users/${uid}/healthInbox/${id}`, { ...s, owner: uid, receivedAt: now, expireAt: ctx.ts(now + 30 * DAY) })) accepted++; else duplicates++;
  }
  return { accepted, rejected, duplicates };
}
const secsToMin = (x) => (Number.isFinite(Number(x)) ? Number(x) / 60 : NaN);
module.exports = { write, cleanSample, bodyActive, TYPES, secsToMin };
