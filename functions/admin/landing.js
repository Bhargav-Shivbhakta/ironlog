'use strict';
// The public landing document site/landing, and its history siteVersions/{number} (the last 10; admin functions only).
// What may be published is decided by the landing page's own validate() (functions/admin/site/, copied from site/landing/ by
// tools/admin/sync-landing.js). The page drops a bad key with a warning; here any warning refuses the publish.
const { fail } = require('../lib/errors');
const { bytesOf } = require('../lib/schema');
const { record } = require('./guard');
const { sumDays } = require('../ops/landing');

const KEEP = 10;
const LIVE = 'site/landing';
const META = ['version', 'updatedAt'];
const pad = (n) => String(n).padStart(8, '0');
const versionPath = (n) => `siteVersions/${pad(n)}`;
const configOf = (doc) => Object.fromEntries(Object.entries(doc || {}).filter(([k]) => !META.includes(k)));

// Text goes on a public page: no markup, whatever the page does with it.
function markup(v, key = '') {
  if (typeof v === 'string') return /[<>]/.test(v) ? key : null;
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { const bad = markup(x, k); if (bad !== null) return bad; }
  return null;
}
let rules = null;
async function load() {
  rules = rules || { lib: await import('./site/config.mjs'), registry: (await import('./site/registry.mjs')).default };
  return rules;
}
async function check(config) {
  const { lib, registry } = await load();
  if (!config || typeof config !== 'object' || Array.isArray(config) || bytesOf(config) > lib.LIMITS.bytes) fail('input.invalid');
  if (META.some((k) => k in config) || 'updatedBy' in config) fail('input.invalid', { field: 'version, updatedAt and updatedBy are set by the server' });
  const r = lib.validate(config, registry); const why = [...r.errors, ...r.warnings];
  if (why.length) fail('input.invalid', { field: why[0].slice(0, 200) });
  const bad = markup(config); if (bad !== null) fail('input.invalid', { field: `${bad}: no < or >` });
  return r.config;
}

// One transaction: the new live document, its history entry, the pruned old entry and the log line, or none of them.
async function put(ctx, by, action, makeConfig, baseVersion) {
  return ctx.db.runTransaction(async (tx) => {
    const liveRef = ctx.db.doc(LIVE); const snap = await tx.get(liveRef);
    const cur = snap.exists ? snap.data() : null; const curV = (cur && cur.version) || 0;
    if (baseVersion !== curV) fail('call.inFlight', { current: curV });            // someone else published meanwhile
    const config = await makeConfig(tx);
    const at = ctx.now(); const version = curV + 1;
    const curEntry = cur && !(await tx.get(ctx.db.doc(versionPath(curV)))).exists;   // a document seeded by hand: keep it restorable
    if (curEntry) tx.set(ctx.db.doc(versionPath(curV)), { version: curV, config: configOf(cur), at: cur.updatedAt || at, by: null });
    tx.set(liveRef, { ...config, version, updatedAt: at });
    tx.set(ctx.db.doc(versionPath(version)), { version, config, at, by });
    if (version - KEEP >= 0) tx.delete(ctx.db.doc(versionPath(version - KEEP)));
    record(ctx, tx, { by, action, target: LIVE, before: cur ? configOf(cur) : null, after: config });
    return { version, updatedAt: at, previous: cur ? curV : null };
  });
}
const publish = async (ctx, by, data) => { const config = await check(data.config); return put(ctx, by, 'setLanding', async () => config, data.baseVersion); };
const restore = (ctx, by, data) => {
  if (!Number.isInteger(data.version) || data.version < 0) fail('input.invalid');
  return put(ctx, by, 'restoreLanding', async (tx) => {
    const s = await tx.get(ctx.db.doc(versionPath(data.version))); if (!s.exists) fail('not.found');
    return check(s.data().config);
  }, data.baseVersion);
};

async function read(ctx) {
  const live = await ctx.db.doc(LIVE).get();
  const q = await ctx.db.collection('siteVersions').orderBy('version', 'desc').limit(KEEP).get();
  // views and sign-up taps of the last 30 days, written by landingEvent (ops/landing.js): siteStats/{day}_{shard}
  const since = new Date(ctx.now() - 29 * 864e5).toISOString().slice(0, 10);
  const c = await ctx.db.collection('siteStats').where('day', '>=', since).limit(400).get();
  // counters: the 30 days together; days: each day, newest first, {day, variants: {<variant>: {views, signups}}}
  const counters = {}; const days = [];
  for (const d of sumDays(c.docs.map((x) => x.data()))) {
    const one = {};
    for (const [v, n] of Object.entries(d.variants)) {
      const t = (counters[v] = counters[v] || { views: 0, signups: 0 }); t.views += n.view; t.signups += n.signup;
      one[v] = { views: n.view, signups: n.signup };
    }
    days.unshift({ day: d.day, variants: one });
  }
  return {
    config: live.exists ? configOf(live.data()) : null, version: live.exists ? live.data().version || 0 : 0,
    versions: q.docs.map((d) => ({ version: d.data().version, at: d.data().at, variant: (d.data().config || {}).variant || null })),
    counters, days,
  };
}
module.exports = { publish, restore, read, check, KEEP };
