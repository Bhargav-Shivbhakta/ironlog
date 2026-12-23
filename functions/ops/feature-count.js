'use strict';
// Product counts that respect privacy (LAUNCH-READINESS MK-5; 12-release §12.8): how often each part of the app is opened, by feature name only.
// Same style as the landing counter (ops/landing.js): a hosting rewrite (same origin, /api/feature-count), no sign-in, no App Check.
//
// featureCount  POST /api/feature-count   body {"counts":{"open.grocery":3,"open.diet-recipes":1}}, 1 KB at most.
//   Adds the counts to featureStats/{day}_{shard} = { day, shard, counts: { "open.grocery": n }, updatedAt } (ten shards a UTC day).
//   Kept: the feature name and a number. NOT kept, NOT read: who, which account, which device, IP, user agent, cookies, time of day, order.
//   Only names on the list below are counted (anything else is dropped, so nobody can write free text or an id into the counters).
//   Off switches: the person's own (Settings › Privacy, "Share anonymous usage counts"; also Global Privacy Control and Do Not Track: the client
//   never sends, core/usage/counts.js), and ours: config/flags.killSwitch.featureCounts (admin site, Flags) makes this answer 204 and write nothing.
// The admin site sums the last 30 days (admin/stats.js health -> features; admin/pages/ops.js "Feature use").
// The same request may carry {"vitals":{...}}: real-user speed per door, kept as histogram bins only (ops/web-vitals.js, its own off switch).
const { FEATURES } = require('./feature-names');
const vitals = require('./web-vitals');

const LIMITS = { bytes: 1024, names: 40, perName: 50, perInstanceMinute: 1200, shards: 10 };
const KNOWN = new Set(FEATURES);
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const burst = { minute: 0, n: 0 };
const okBurst = (now) => { const m = Math.floor(now / 60000); if (burst.minute !== m) { burst.minute = m; burst.n = 0; } burst.n++; return burst.n <= LIMITS.perInstanceMinute; };

// the counts a body may add: known names only, whole numbers 1..50 each, at most 40 names ({} when the body has vitals only)
function clean(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b) || Object.keys(b).some((k) => k !== 'counts' && k !== 'vitals') || !('counts' in b || 'vitals' in b)) return null;
  if (!('counts' in b)) return {};
  const c = b.counts; if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
  const out = {}; let n = 0;
  for (const [name, v] of Object.entries(c)) {
    if (!KNOWN.has(name) || !Number.isInteger(v) || v < 1) continue;
    out[name] = Math.min(v, LIMITS.perName); if (++n >= LIMITS.names) break;
  }
  return out;
}

// handle(ctx, {method, rawBody}, {rnd}) -> {status, body}
async function handle(ctx, { method, rawBody }, { rnd = Math.random } = {}) {
  if (method !== 'POST') return { status: 405, body: { code: 'input.invalid' } };
  const text = String(rawBody || '');
  if (Buffer.byteLength(text) > LIMITS.bytes) return { status: 413, body: { code: 'input.tooLarge' } };
  let b; try { b = JSON.parse(text); } catch (_) { return { status: 400, body: { code: 'input.invalid' } }; }
  const counts = clean(b); if (!counts) return { status: 400, body: { code: 'input.invalid' } };
  const vit = 'vitals' in b ? vitals.clean(b.vitals) : null; if ('vitals' in b && !vit) return { status: 400, body: { code: 'input.invalid' } };
  const flags = (await ctx.flags().catch(() => ({}))) || {}, ks = flags.killSwitch || {};
  const keepCounts = ks.featureCounts !== true && Object.keys(counts).length > 0, keepVitals = !!vit && ks.webVitals !== true && Object.keys(vit.bins).length > 0;  // our off switches: nothing kept
  if (!keepCounts && !keepVitals) return { status: 204, body: null };
  const now = ctx.now();
  if (!okBurst(now)) return { status: 429, body: { code: 'rate.limited' } };
  if (keepVitals) { await vitals.keep(ctx, vit, { rnd, shards: LIMITS.shards }); ctx.log.info('web vitals', { fn: 'featureCount', count: Object.keys(vit.bins).length, outcome: 'counted' }); }
  if (!keepCounts) return { status: 204, body: null };
  const day = dayOf(now), shard = Math.floor(rnd() * LIMITS.shards) % LIMITS.shards, ref = ctx.db.doc(`featureStats/${day}_${shard}`);
  await ctx.db.runTransaction(async (tx) => {
    const s = await tx.get(ref); const d = s.exists ? s.data() : { counts: {} };
    const next = { ...(d.counts || {}) }; for (const [k, v] of Object.entries(counts)) next[k] = (next[k] || 0) + v;
    tx.set(ref, { day, shard, counts: next, updatedAt: now });
  });
  ctx.log.info('feature counts', { fn: 'featureCount', count: Object.keys(counts).length, outcome: 'counted' });
  return { status: 204, body: null };
}

// the admin site's view: [{name, count}] over the given shard documents, most used first
function sum(docs) {
  const by = {};
  for (const d of docs) for (const [k, v] of Object.entries(d.counts || {})) if (KNOWN.has(k) && Number.isFinite(v)) by[k] = (by[k] || 0) + v;
  return Object.entries(by).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || (a.name < b.name ? -1 : 1));
}
module.exports = { handle, clean, sum, LIMITS, _burst: burst };
