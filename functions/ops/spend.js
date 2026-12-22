'use strict';
// Global AI spend on OUR key (LAUNCH-READINESS OP-8; runbook docs/runbooks/ai-cost-spike.md). Per-person caps are in lib/limit.js (AI_CAPS);
// this file is the cap across everyone, enforced on the server:
//   record(ctx, micro)   every platform-key model call (ai/anthropic.js) adds its real cost to one of N shard counters (ops/spend/shards/{i}).
//                        When that one shard suggests the total is near a cap, the full check runs at once (no waiting for the schedule).
//   blocked(flags)       ai/anthropic.js refuses a platform-key call while the kill switch is on (the AI door already returns the rules version).
//   evaluate(ctx)        sums the shards; at dayUsd or monthUsd sets config/flags.killSwitch.ai; steps config/flags.degradeStep with the DEGRADE
//                        ladder (multiples of expectedDayUsd: 1 alert, 2 paying users only + half caps, 3 AI off). What it set itself is marked
//                        in config/flags.auto.ai and undone automatically when the day (or month) turns and spend is back under the line.
//                        A switch the CEO set by hand is never cleared here.
//   watch(ctx)           the 10-minute schedule (index.js spendWatch): evaluate + one email to OPS_ALERT_EMAIL per change (ops/alert.js).
// Budgets: config/plans.js AI_GLOBAL, overridden by config/flags.aiBudget. Only money totals are stored: no uid, no task text.
const { dayKey, monthKey } = require('../lib/limit');

const budgetOf = (ctx, flags) => ({ ...ctx.plans.AI_GLOBAL, ...(((flags || {}).aiBudget) || {}) });
const shardRef = (ctx, i) => ctx.db.doc(`ops/spend/shards/${i}`);
const blocked = (flags) => !!(flags && ((flags.killSwitch && flags.killSwitch.ai) || (flags.degradeStep || 0) >= 3));

async function record(ctx, micro, { rnd = Math.random } = {}) {
  if (!(micro > 0)) return null;
  const flags = (await ctx.flags().catch(() => ({}))) || {}; const b = budgetOf(ctx, flags); const n = Math.max(1, b.shards | 0);
  const i = Math.floor(rnd() * n) % n; const now = ctx.now(); const dk = dayKey(now); const mk = monthKey(now);
  const s = await ctx.db.runTransaction(async (tx) => {
    const snap = await tx.get(shardRef(ctx, i)); const d = snap.exists ? snap.data() : {};
    const next = { day: dk, dayMicro: (d.day === dk ? d.dayMicro || 0 : 0) + micro, month: mk, monthMicro: (d.month === mk ? d.monthMicro || 0 : 0) + micro, at: now };
    tx.set(shardRef(ctx, i), next); return next;
  });
  // one shard holds about 1/n of the total: near 90 % of a cap by this shard's estimate, run the full check now
  const near = s.dayMicro * n >= 0.9 * b.dayUsd * 1e6 || s.monthMicro * n >= 0.9 * b.monthUsd * 1e6 || s.dayMicro * n >= ctx.plans.DEGRADE.alert * b.expectedDayUsd * 1e6;
  if (near) await evaluate(ctx).catch(() => ctx.log.error('spend check failed', { fn: 'spend', outcome: 'error' }));
  return s;
}

async function totals(ctx) {
  const flags = (await ctx.flags().catch(() => ({}))) || {}; const b = budgetOf(ctx, flags); const now = ctx.now(); const dk = dayKey(now); const mk = monthKey(now);
  let day = 0; let month = 0;
  for (let i = 0; i < Math.max(1, b.shards | 0); i++) { const s = await shardRef(ctx, i).get(); if (!s.exists) continue; const d = s.data(); if (d.day === dk) day += d.dayMicro || 0; if (d.month === mk) month += d.monthMicro || 0; }
  return { dayUsd: day / 1e6, monthUsd: month / 1e6, budget: b, flags, dk, mk };
}

// The step the numbers call for: 0 none, 1 alert, 2 paying users only, 3 AI off (readOnly, step 4, is never set automatically).
function stepFor(t, ladder) {
  const x = t.budget.expectedDayUsd > 0 ? t.dayUsd / t.budget.expectedDayUsd : 0;
  return x >= ladder.aiOff ? 3 : x >= ladder.pauseSignups ? 2 : x >= ladder.alert ? 1 : 0;
}

async function evaluate(ctx) {
  const t = await totals(ctx); const ladder = ctx.plans.DEGRADE;
  const capHit = t.dayUsd >= t.budget.dayUsd ? 'day' : t.monthUsd >= t.budget.monthUsd ? 'month' : null;
  const want = stepFor(t, ladder);
  const ref = ctx.db.doc('config/flags');
  const change = await ctx.db.runTransaction(async (tx) => {
    const snap = await tx.get(ref); const f = snap.exists ? snap.data() : {}; const ks = f.killSwitch || {}; const auto = (f.auto && f.auto.ai) || null;
    const manualStep = auto ? auto.prevStep || 0 : f.degradeStep || 0; const manualKill = auto ? !!auto.prevKill : !!ks.ai;
    const step = Math.max(manualStep, want); const kill = manualKill || !!capHit;
    const autoOn = step > manualStep || (kill && !manualKill);
    const nowStep = f.degradeStep || 0; const nowKill = !!ks.ai;
    if (step === nowStep && kill === nowKill && !!auto === autoOn) return null;          // nothing to do
    const next = { ...f, degradeStep: step, killSwitch: { ...ks, ai: kill } };
    next.auto = { ...(f.auto || {}) };
    if (autoOn) next.auto.ai = { by: 'spendWatch', at: ctx.now(), step, kill, reason: capHit ? `cap.${capHit}` : `ladder.${step}`, prevStep: manualStep, prevKill: manualKill, day: t.dk, month: t.mk };
    else delete next.auto.ai;
    tx.set(ref, next);
    return { from: { step: nowStep, kill: nowKill }, to: { step, kill }, reason: autoOn ? next.auto.ai.reason : 'cleared' };
  });
  if (change) ctx.log.error('ai spend switch', { fn: 'spend', reason: change.reason, step: String(change.to.step), flag: change.to.kill ? 'killSwitch.ai:on' : 'killSwitch.ai:off', outcome: 'changed' });
  return { dayUsd: t.dayUsd, monthUsd: t.monthUsd, budget: t.budget, want, capHit, change };
}

async function watch(ctx) {
  const r = await evaluate(ctx); const alert = require('./alert');
  const facts = [`Spend on our AI key today: $${r.dayUsd.toFixed(2)} of $${r.budget.dayUsd}`, `This month: $${r.monthUsd.toFixed(2)} of $${r.budget.monthUsd}`,
    `Expected a day: $${r.budget.expectedDayUsd}`];
  if (r.change && r.change.reason !== 'cleared') await alert.raise(ctx, 'ai.spend', [...facts, `Switch: degradeStep ${r.change.to.step}, AI kill switch ${r.change.to.kill ? 'ON' : 'off'} (${r.change.reason})`, 'Runbook: docs/runbooks/ai-cost-spike.md'], { everyMin: 0 });
  else if (r.change) await alert.clear(ctx, 'ai.spend', [...facts, 'The automatic AI switch was cleared.']);
  else if (r.want >= 1) await alert.raise(ctx, 'ai.spend', [...facts, 'Spend is above the alert line.', 'Runbook: docs/runbooks/ai-cost-spike.md']);
  return r;
}

module.exports = { record, evaluate, watch, totals, blocked, stepFor, budgetOf };
