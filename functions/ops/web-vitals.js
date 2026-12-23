'use strict';
// Real-user speed (launch audit B4; A10 targets): Largest Contentful Paint, Interaction to Next Paint, Cumulative Layout Shift and Time to
// First Byte, per door, measured in the person's browser (core/usage/vitals.js) and sent with the screen counts to POST /api/feature-count.
//   body {"vitals":{"door":"training","lcp":1234,"inp":80,"cls":0.02,"ttfb":310}}   (any metric may be missing; one body per page load)
// Kept: vitalStats/{day}_{shard} = { day, shard, hist: { <door>: { <metric>: [count per bin] } }, updatedAt }, ten shards a UTC day.
// Only the BIN a value falls in is kept (BINS below), never the value, and never who, which account, device, IP, browser, page or time.
// Off switches: the person's (Settings › Privacy "Share anonymous usage counts", Global Privacy Control, Do Not Track: the client never sends)
// and ours: config/flags.killSwitch.webVitals (admin site, Flags) keeps nothing (screen counts go on).
// The admin site shows p75 per door and metric over 30 days (admin/stats.js health -> vitals; admin/pages/ops.js "Speed for real people").

// the app's doors (doors/doors.config.js DOORS; functions deploy without doors/, so the list is kept here and a test compares them)
const DOORS = Object.freeze(['today', 'training', 'diet', 'todo', 'schedule', 'grocery', 'budget', 'skin', 'chores', 'pledge', 'water', 'clock']);
// upper bin edges; a value above the last edge is dropped. The Core Web Vitals "good" and "poor" lines are edges, so ratings are exact.
const MS = [100, 200, 300, 400, 500, 600, 800, 1000, 1200, 1500, 1800, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 6000, 8000, 10000, 15000, 20000, 30000];
const BINS = Object.freeze({ lcp: MS, inp: MS, ttfb: MS, cls: [0.01, 0.025, 0.05, 0.075, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.75, 1, 2, 5] });
const GOOD = Object.freeze({ lcp: [2500, 4000], inp: [200, 500], cls: [0.1, 0.25], ttfb: [800, 1800] });
const METRICS = Object.keys(BINS);
const KNOWN = new Set(DOORS);

// index of the bin a value falls in (first edge >= value), or -1 when it is not a finite number in range
function binOf(metric, v) {
  const edges = BINS[metric]; if (!edges || typeof v !== 'number' || !Number.isFinite(v) || v < 0) return -1;
  for (let i = 0; i < edges.length; i++) if (v <= edges[i]) return i;
  return -1;
}

// the body's vitals -> {door, bins: {metric: index}} or null (refused); values out of range are dropped
function clean(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).some((k) => k !== 'door' && !METRICS.includes(k)) || !KNOWN.has(v.door)) return null;
  const bins = {};
  for (const m of METRICS) { if (!(m in v)) continue; const b = binOf(m, v[m]); if (b >= 0) bins[m] = b; }
  return { door: v.door, bins };
}

// adds one page load to a shard document's histograms (returns the new hist)
function fold(hist, { door, bins }) {
  const out = { ...(hist || {}) }, d = { ...(out[door] || {}) };
  for (const [m, b] of Object.entries(bins)) { const arr = Array.isArray(d[m]) && d[m].length === BINS[m].length ? d[m].slice() : BINS[m].map(() => 0); arr[b] += 1; d[m] = arr; }
  out[door] = d; return out;
}

async function keep(ctx, cleaned, { rnd = Math.random, shards = 10 } = {}) {
  const now = ctx.now(), day = new Date(now).toISOString().slice(0, 10), shard = Math.floor(rnd() * shards) % shards;     // utc-ok: shards per UTC day, as featureStats
  const ref = ctx.db.doc(`vitalStats/${day}_${shard}`);
  await ctx.db.runTransaction(async (tx) => {
    const s = await tx.get(ref); const d = s.exists ? s.data() : {};
    tx.set(ref, { day, shard, hist: fold(d.hist, cleaned), updatedAt: now });
  });
}

// p75 from a histogram: the upper edge of the bin where 75 % of the loads are reached (null with no loads)
function p75(metric, arr) {
  const n = (arr || []).reduce((a, x) => a + x, 0); if (!n) return null;
  let run = 0; for (let i = 0; i < arr.length; i++) { run += arr[i]; if (run >= 0.75 * n) return BINS[metric][i]; }
  return BINS[metric][arr.length - 1];
}
const rate = (metric, v) => (v == null ? null : v <= GOOD[metric][0] ? 'good' : v <= GOOD[metric][1] ? 'needs work' : 'poor');

// the admin site's view over shard documents: [{door, n:{metric}, p75:{metric}, rating:{metric}}], doors in DOORS order, those with data only
function summary(docs) {
  const by = {};
  for (const d of docs) for (const [door, ms] of Object.entries(d.hist || {})) {
    if (!KNOWN.has(door)) continue; const t = by[door] || (by[door] = {});
    for (const m of METRICS) { const a = ms && ms[m]; if (!Array.isArray(a) || a.length !== BINS[m].length) continue; const acc = t[m] || (t[m] = BINS[m].map(() => 0)); a.forEach((x, i) => { acc[i] += Number.isFinite(x) ? x : 0; }); }
  }
  return DOORS.filter((d) => by[d]).map((door) => {
    const h = by[door], n = {}, p = {}, r = {};
    for (const m of METRICS) { n[m] = (h[m] || []).reduce((a, x) => a + x, 0); p[m] = p75(m, h[m]); r[m] = rate(m, p[m]); }
    return { door, n, p75: p, rating: r };
  });
}
module.exports = { DOORS, BINS, GOOD, METRICS, binOf, clean, fold, keep, p75, summary };
