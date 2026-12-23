'use strict';
// Everything the admin site reads. Aggregates and operations data only: no name, email, address or record content of any person.
// A lookup by uid returns account status, plan and flags, nothing they saved.
const { fail } = require('../lib/errors');
const { get } = require('../lib/store');
const { bundlesActive } = require('../lib/entitled');
const spend = require('../ops/spend');
const featureCount = require('../ops/feature-count');
const webVitals = require('../ops/web-vitals');

const DAY = 86400000;
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const UID = /^[A-Za-z0-9_-]{1,128}$/;
const PAGE_CAP = 200;   // 200 x 1000 accounts

const planOf = (ent, now) => {
  const on = bundlesActive(ent, now); if (!on.length) return 'free';
  const paid = Object.values((ent && ent.subs) || {}).some((s) => ['active', 'trialing', 'past_due'].includes(s.status));
  const g = (ent && ent.grants) || {};
  if (!paid && g.trial && Object.values(g.trial).some((end) => end > now) && !g.owner && !g.household) return 'trial';
  if (on.length === 3) return 'everything';
  return on.map((b) => ({ b: 'body', d: 'day', h: 'home' })[b]).join(' + ');
};

async function users(ctx) {
  const now = ctx.now();
  const cached = await get(ctx.db, 'ops/adminStats'); if (cached && now - cached.at < 10 * 60000) return cached;
  const signups = new Map(); for (let i = 29; i >= 0; i--) signups.set(dayOf(now - i * DAY), 0);
  const active = new Set(); let total = 0; let page; let n = 0;
  do {
    const r = await ctx.auth.listUsers(page); page = r.next;
    for (const u of r.users) {
      total++; const d = dayOf(u.created); if (signups.has(d)) signups.set(d, signups.get(d) + 1);
      if (u.lastActive && now - u.lastActive < 30 * DAY) active.add(u.uid);
    }
  } while (page && ++n < PAGE_CAP);
  const households = new Set();
  let q = ctx.db.collection('users').where('householdId', '>', ''); if (q.select) q = q.select('householdId');
  for (const d of (await q.get()).docs) if (active.has(d.id)) households.add(d.data().householdId);
  const plans = {}; let onPlan = 0;
  for (const d of (await ctx.db.collection('entitlements').get()).docs) { const p = planOf(d.data(), now); if (p !== 'free') { plans[p] = (plans[p] || 0) + 1; onPlan++; } }
  plans.free = Math.max(0, total - onPlan);
  const out = { at: now, total, active30: active.size, activeHouseholds: households.size, signups: [...signups].map(([day, count]) => ({ day, count })), plans, truncated: !!page };
  await ctx.db.doc('ops/adminStats').set(out);
  return out;
}

// support case: status, plan, flags. Never a name, an email or anything the person saved.
async function lookup(ctx, uid) {
  if (typeof uid !== 'string' || !UID.test(uid)) fail('input.invalid');
  const acct = await ctx.auth.account(uid);
  if (!acct) return { found: false };
  const now = ctx.now(); const ent = await get(ctx.db, `entitlements/${uid}`); const del = await get(ctx.db, `deletions/${uid}`); const user = await get(ctx.db, `users/${uid}`);
  const ends = Object.values((ent && ent.effective) || {}).filter((s) => s * 1000 > now);
  return {
    found: true, created: dayOf(acct.created), lastActive: acct.lastActive ? dayOf(acct.lastActive) : null,
    disabled: !!acct.disabled, emailVerified: !!acct.verified, admin: !!acct.admin,
    plan: planOf(ent, now), planUntil: ends.length ? dayOf(Math.max(...ends) * 1000) : null, trialUsed: !!(ent && ent.trialUsed),
    inHousehold: !!(user && user.householdId), deletionPending: !!(del && del.status === 'pending'), deletionOn: del && del.status === 'pending' ? dayOf(del.runAt) : null,
  };
}

async function costs(ctx) {
  const t = await spend.totals(ctx); const p = ctx.plans; const f = t.flags || {};
  const fire = {}; for (const kind of ['reads', 'writes']) fire[kind] = await get(ctx.db, `ops/usage/hours/${kind}`);
  return {
    dayUsd: t.dayUsd, monthUsd: t.monthUsd, budget: { dayUsd: t.budget.dayUsd, monthUsd: t.budget.monthUsd, expectedDayUsd: t.budget.expectedDayUsd },
    degradeStep: f.degradeStep || 0, aiStopped: spend.blocked(f), auto: (f.auto && f.auto.ai && f.auto.ai.reason) || null,
    perPerson: { ai: p.AI_CAPS, voice: p.VOICE_CAPS }, firestore: fire,
  };
}

async function health(ctx) {
  const uptime = await get(ctx.db, 'ops/uptime');
  const runs = await ctx.db.collection('ops/backups/runs').orderBy('day', 'desc').limit(14).get();
  const errs = await ctx.db.collection('opsErrors').orderBy('last', 'desc').limit(30).get();
  // anonymous screen counts, the last 30 UTC days (ops/feature-count.js): 10 shards a day, so at most 300 small documents
  const since = new Date(ctx.now() - 29 * 86400000).toISOString().slice(0, 10);
  const fc = await ctx.db.collection('featureStats').where('day', '>=', since).get();
  // real-user speed, the same 30 days (ops/web-vitals.js): histogram bins per door, at most 300 small documents
  const vs = await ctx.db.collection('vitalStats').where('day', '>=', since).get();
  return {
    uptime: uptime ? { at: uptime.at, results: uptime.results || {}, streak: uptime.streak || {} } : null,
    features: { since, top: featureCount.sum(fc.docs.map((d) => d.data())).slice(0, 40) },
    vitals: { since, doors: webVitals.summary(vs.docs.map((d) => d.data())), good: webVitals.GOOD },
    backups: runs.docs.map((d) => { const x = d.data(); return { day: x.day, startedAt: x.startedAt, counts: x.counts || null }; }),
    errors: errs.docs.map((d) => { const x = d.data(); const s = x.lastSample || x.sample || {};
      return { id: d.id, kind: x.kind, door: x.door, v: x.v, count: x.count, first: x.first, last: x.last, message: s.message || '', route: s.route || '', browser: s.browser || '',
        frames: (s.frames || []).slice(0, 3).map((fr) => `${fr.fn} ${fr.file}:${fr.line}`) }; }),
  };
}

async function log(ctx) {
  const q = await ctx.db.collection('adminLog').orderBy('at', 'desc').limit(50).get();
  return { entries: q.docs.map((d) => d.data()) };
}
module.exports = { users, lookup, costs, health, log, planOf };
