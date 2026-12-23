'use strict';
// The admin callables (docs/ADMIN.md): setLanding, restoreLanding, setFlag, setBudget, setSupport, getStats, communityQueue, communityReview,
// waitlistList, waitlistDelete.
// Each one: requireAdmin (claim + sign-in under 10 minutes), check the input, write, and log in the same transaction.
const { fail } = require('../lib/errors');
const { get } = require('../lib/store');
const spend = require('../ops/spend');
const { requireAdmin, record } = require('./guard');
const catalog = require('./flags');
const landing = require('./landing');
const community = require('./community');
const stats = require('./stats');
const waitlist = require('./waitlist');

const EMAIL = /^[^@\s<>"'&]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,24}$/;
const input = (req) => (req.data && typeof req.data === 'object' ? req.data : {});

async function setLanding(ctx, req) { const by = await requireAdmin(ctx, req); return landing.publish(ctx, by, input(req)); }
async function restoreLanding(ctx, req) { const by = await requireAdmin(ctx, req); return landing.restore(ctx, by, input(req)); }

async function setFlag(ctx, req) {
  const by = await requireAdmin(ctx, req); const d = input(req);
  const flag = catalog.byId.get(d.flag); if (!flag || typeof d.value !== 'boolean') fail('input.invalid');
  if (flag.lock === 'on' && d.value) fail('input.invalid', { field: 'locked' });
  if (flag.danger && d.confirm !== true) fail('input.invalid', { field: 'confirm' });
  return ctx.db.runTransaction(async (tx) => {
    const ref = ctx.db.doc('config/flags'); const s = await tx.get(ref); const doc = s.exists ? s.data() : {};
    const before = catalog.read(doc, flag); const next = catalog.write(doc, flag, d.value);
    // a hand-set AI switch must survive the automatic one clearing itself (ops/spend.js evaluate)
    if (flag.id === 'killSwitch.ai' && next.auto && next.auto.ai) next.auto.ai.prevKill = d.value;
    tx.set(ref, next);
    record(ctx, tx, { by, action: 'setFlag', target: flag.id, before, after: d.value });
    return { flag: flag.id, value: d.value, previous: before };
  });
}

const money = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
async function setBudget(ctx, req) {
  const by = await requireAdmin(ctx, req); const d = input(req);
  const b = { dayUsd: d.dayUsd, monthUsd: d.monthUsd, expectedDayUsd: d.expectedDayUsd };
  if (!money(b.dayUsd, 1, 10000) || !money(b.monthUsd, 1, 200000) || !money(b.expectedDayUsd, 0.5, 10000) || b.dayUsd > b.monthUsd || b.expectedDayUsd > b.dayUsd) fail('input.invalid');
  await ctx.db.runTransaction(async (tx) => {
    const ref = ctx.db.doc('config/flags'); const s = await tx.get(ref); const doc = s.exists ? s.data() : {};
    const before = spend.budgetOf(ctx, doc);
    tx.set(ref, { ...doc, aiBudget: { ...(doc.aiBudget || {}), ...b } });
    record(ctx, tx, { by, action: 'setBudget', target: 'config/flags.aiBudget', before: { dayUsd: before.dayUsd, monthUsd: before.monthUsd, expectedDayUsd: before.expectedDayUsd }, after: b });
  });
  // apply the new caps now rather than at the next 10-minute run; a failure here does not undo the saved budget
  await spend.evaluate(ctx).catch(() => ctx.log.error('spend check failed', { fn: 'setBudget', outcome: 'error' }));
  return { budget: b };
}

async function setSupport(ctx, req) {
  const by = await requireAdmin(ctx, req); const d = input(req);
  const next = {}; for (const k of ['supportEmail', 'privacyEmail', 'securityEmail']) { const v = typeof d[k] === 'string' ? d[k].trim() : ''; if (!EMAIL.test(v)) fail('input.invalid', { field: k }); next[k] = v; }
  await ctx.db.runTransaction(async (tx) => {
    const ref = ctx.db.doc('site/support'); const s = await tx.get(ref);
    const before = s.exists ? s.data() : null;
    tx.set(ref, { ...next, updatedAt: ctx.now() });
    record(ctx, tx, { by, action: 'setSupport', target: 'site/support', before, after: next });
  });
  return next;
}

const SECTIONS = {
  landing: (ctx) => landing.read(ctx),
  flags: async (ctx) => {
    const doc = (await get(ctx.db, 'config/flags')) || {};
    return { flags: catalog.FLAGS.map(({ path, ...f }) => ({ ...f, value: catalog.read(doc, { path }) })), degradeStep: doc.degradeStep || 0 };
  },
  costs: (ctx) => stats.costs(ctx),
  health: (ctx) => stats.health(ctx),
  users: (ctx) => stats.users(ctx),
  support: async (ctx) => ({ support: await get(ctx.db, 'site/support') }),
  log: (ctx) => stats.log(ctx),
};
async function getStats(ctx, req) {
  const by = await requireAdmin(ctx, req); const d = input(req);
  if (d.section === 'user') { const out = await stats.lookup(ctx, d.uid); await record(ctx, null, { by, action: 'lookupUser', target: d.uid }); return out; }
  if (!Object.prototype.hasOwnProperty.call(SECTIONS, d.section)) fail('input.invalid');
  return SECTIONS[d.section](ctx);
}
module.exports = { communityQueue: community.communityQueue, communityReview: community.communityReview, waitlistList: waitlist.waitlistList, waitlistDelete: waitlist.waitlistDelete, setLanding, restoreLanding, setFlag, setBudget, setSupport, getStats };
