'use strict';
// The one AI door: callable `ai` (docs/architecture/10-ai.md 10.3-10.8; SECURITY-PLAN 4.7).
//   App Check -> sign-in -> verified email -> consent -> (own key, or entitlement + caps) -> rate -> schema -> safety pre-check
//   -> prompt (cached prefix) -> model -> schema -> safety post-check -> (one repair) -> meter -> proposal.
// Auth, entitlement, input and rate problems are thrown (coded). Everything about the model's side (capped, provider down, bad output,
// safe path, key problems) is returned as {source:'rules', reason, fallback:'rules'} so the app uses its on-device rules version at once.
// The door never writes the person's data, never calls other tools and keeps no conversation state.
const { fail, AppError } = require('../lib/errors');
const gate = require('../account/gate');
const { requireSignedIn, bundleActive, bundlesActive } = require('../lib/entitled');
const { validate, bytesOf } = require('../lib/schema');
const { sha256 } = require('../lib/crypto');
const limit = require('../lib/limit');
const idem = require('../lib/idempotency');
const store = require('../lib/store');
const tasks = require('./tasks');
const safety = require('./safety');
const prompt = require('./prompt');
const anthropic = require('./anthropic');
const byok = require('./byok');
const budget = require('./budget');

const rules = (reason, extra = {}) => ({ ok: true, source: 'rules', reason, fallback: 'rules', ...extra });
const nextMidnightUtc = (ms) => { const d = new Date(ms); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1); };

function planFor(ent, nowMs) { // caps follow what the person actually has: paid subscription > trial > nothing
  if (!ent) return 'free';
  const paid = Object.values(ent.subs || {}).some((s) => ['active', 'canceled', 'past_due'].includes(s.status) && (s.status === 'past_due' ? s.graceUntil : s.expiresAt) > nowMs);
  const owner = ent.grants && ent.grants.owner && Math.max(...['b', 'd', 'h'].map((b) => ent.grants.owner[b] || 0)) > nowMs;
  const hh = ent.grants && ent.grants.household;
  if (paid || owner || hh) return 'paid';
  const tr = ent.grants && ent.grants.trial; if (tr && Math.max(...['b', 'd', 'h'].map((b) => tr[b] || 0)) > nowMs) return 'trial';
  return bundlesActive(ent, nowMs).length ? 'paid' : 'free';
}
function allowed(task, ent, nowMs) { return task.bundle === 'any' ? bundlesActive(ent, nowMs).length > 0 : bundleActive(ent, task.bundle, nowMs); }

const OWN_DAY = 300;   // calls a day with the person's own key (it costs them, not us, but each call still runs our server)
async function run(ctx, req) {
  const d = req.data || {}; const task = typeof d.task === 'string' ? tasks.get(d.task) : null; if (!task) fail('input.invalid');
  const uid = await requireSignedIn(ctx, req, { verified: true });
  await gate.requireMemberOrOpen(ctx, uid);                                             // sign-up gate (account/gate.js)
  const maxBytes = task.vision ? (Math.ceil(ctx.plans.IMAGE_MAX_BYTES * 1.4) + 8192) * (task.images || 1) : task.maxBytes || ctx.plans.LIMITS_PAYLOAD_BYTES; if (bytesOf(d) > maxBytes) fail('input.tooLarge');
  const flags = (await ctx.flags()) || {}; const ks = flags.killSwitch || {};
  if (ks.ai || ks[`ai.${task.name}`] || (flags.degradeStep || 0) >= 3) return rules('feature.off');
  if (task.flag && flags[task.flag] !== true) return rules('feature.off');                      // a task behind its own switch (skinAi): off until the flag is true
  const consent = await store.get(ctx.db, `users/${uid}/account/consent`); if (!consent || consent.ai !== true) fail('ai.consentRequired');
  const user = (await store.get(ctx.db, `users/${uid}`)) || {}; if (user.ageBand === 'under18' && /^(diet|training|skin)\./.test(task.name)) fail('blocked');
  const v = validate(task.input, d.input, { strip: true }); if (!v.ok) fail('input.invalid');
  const input = safety.sanitize(v.value, task.input);

  const own = await byok.settings(ctx, uid); const useOwn = !!(own.has && own.enabled);
  let ent = null; let plan = 'own';
  if (!useOwn) {
    ent = await store.get(ctx.db, `entitlements/${uid}`); const now = ctx.now(); plan = planFor(ent, now);
    if (!allowed(task, ent, now)) fail('entitlement.required', { bundle: task.bundle });
    if ((flags.degradeStep || 0) >= 2 && plan !== 'paid') return rules('ai.capped', { resetAt: nextMidnightUtc(now) }); // degrade ladder step 2: paying users only
  }
  await limit.hit(ctx, uid, 'ai');
  if (useOwn) await limit.hit(ctx, uid, 'aiOwnDay', { limit: OWN_DAY, windowSec: 86400 });   // own key: no paid caps apply, so a daily ceiling on our server's work
  const hash = sha256(JSON.stringify([task.name, input])).slice(0, 32);
  const key = d.requestId && /^[\w-]{8,64}$/.test(d.requestId) ? `ai_${uid}_r_${d.requestId}` : `ai_${uid}_${hash}`;
  return idem.guardCall(ctx, key, ctx.plans.BURST.duplicateWindowSec, () => execute(ctx, { uid, task, input, useOwn, plan, flags, ent }), { replay: key.includes('_r_') });
}

async function execute(ctx, { uid, task, input: asked, useOwn, plan, flags }) {
  const t0 = ctx.now(); const log = (o, f = {}) => ctx.log.info('ai', { fn: 'ai', uid, task: task.name, outcome: o, source: useOwn ? 'own' : 'platform', ...f });
  let input = asked;
  const pre = safety.pre(task.name, input);
  if (pre) { log('safe-path', { reason: pre.reason }); return rules('ai.safePath', { safe: pre.kind, message: pre.reason }); } // no model call, no charge
  if (task.prepare) {                                  // a task that reads something first (diet.importRecipe): nothing is charged when there is nothing to read
    const p = await task.prepare(ctx, { uid, input }); if (p.reason) { log('nothing-to-read'); return rules(p.reason); }
    input = safety.sanitize(p.input, p.shape);
  }
  // the input budget (ai/budget.js): trimmed to the task's cap before anything is reserved or sent; still too big = no call, no charge
  const fitted = budget.fit(task, input, (x) => ({ system: prompt.system(task), tool: task.tool, messages: [prompt.userMessage(task, x)] }));
  if (fitted.over) { log('too-large', { tokensEst: fitted.tokens }); return rules('ai.tooLarge'); }
  input = fitted.input; const trimmed = fitted.dropped + fitted.cut;
  let caps = null; let reserved = 0;
  if (!useOwn) {
    const base = ctx.plans.AI_CAPS[plan]; const half = (flags.degradeStep || 0) >= 2 ? 0.5 : 1;
    caps = { day: Math.floor(base.day * half), month: Math.floor(base.month * half), costMicroMonth: base.costUsdMonth * 1e6, costMicroDay: (base.costUsdDay || 0) * 1e6 };
    const q = await limit.reserve(ctx, uid, 'ai', task.units, caps);
    if (!q.ok) { log('capped'); return rules('ai.capped', { resetAt: nextMidnightUtc(ctx.now()) }); }
    reserved = task.units;
  }
  const apiKey = useOwn ? await byok.load(ctx, uid) : ctx.secret('ANTHROPIC_API_KEY');
  const model = ctx.plans.MODELS[(flags.models && flags.models[task.name]) || task.model] || ctx.plans.MODELS[task.model];
  const first = prompt.userMessage(task, input); const system = prompt.system(task);
  const cap = budget.capOf(task);
  const call = (msgs) => budget.estimate({ system, tool: task.tool, messages: msgs }) > cap ? Promise.resolve({ ok: false, code: 'ai.tooLarge', ours: false }) : anthropic.messages(ctx, { apiKey, own: useOwn, model: model.id, system, messages: msgs, tool: task.tool, maxTokens: task.maxOut, toolChoice: ctx.secret('AI_TOOL_CHOICE') === 'tool' ? { type: 'tool', name: 'answer' } : undefined });
  let usage = { in: 0, out: 0, cached: 0, written: 0, cost: 0 }; const meter = (r) => { const u = r.usage || {}; usage.in += u.input_tokens || 0; usage.out += u.output_tokens || 0; usage.cached += u.cache_read_input_tokens || 0; usage.written += u.cache_creation_input_tokens || 0; usage.cost += anthropic.costMicro(model, u); };
  const giveBack = async () => { if (reserved) await limit.release(ctx, uid, 'ai', reserved).catch(() => {}); };
  const fallback = async (r) => { await giveBack(); await onProviderError(ctx, uid, useOwn, r, task, log); return rules(r.code, { retryAfterSec: r.retryAfterSec || undefined, ...(useOwn && ['ai.keyInvalid', 'ai.outOfCredit', 'ai.keyNoAccess'].includes(r.code) ? { offerPlan: true } : {}) }); };

  let r = await call([first]); if (!r.ok) return fallback(r); meter(r);
  let problems = []; let out = null; let repaired = false;
  const judge = (res) => {
    if (!res.toolUse || res.toolUse.name !== 'answer') return ['no answer returned'];
    const val = validate(task.output, res.toolUse.input); if (!val.ok) return val.errors.slice(0, 5);
    const bad = safety.post(task.name, input, val.value); if (bad.length) return bad; out = val.value; return [];
  };
  problems = judge(r);
  if (problems.length) { // one repair attempt, then the rules result
    repaired = true;
    if (r.toolUse) { const r2 = await call(prompt.repairMessages(first, r.toolUse, problems)); if (!r2.ok) return fallback(r2); meter(r2); r = r2; problems = judge(r2); }
    else { const r2 = await call([first]); if (!r2.ok) return fallback(r2); meter(r2); r = r2; problems = judge(r2); }
  }
  if (usage.cost) { await limit.addCost(ctx, uid, 'ai', useOwn ? 0 : usage.cost); }
  const cacheHit = usage.cached > 0;
  if (problems.length) { log('bad-output', { repaired, tokensIn: usage.in, tokensOut: usage.out, costMicro: usage.cost, latencyMs: ctx.now() - t0 }); await giveBack(); return rules('ai.badOutput'); }
  if (task.finish) out = task.finish(out, input);                                                  // server-set fields the model must not decide (estimate flags, allergens unverified)
  const left = useOwn ? null : await limit.usage(ctx, uid, 'ai', caps);
  if (left) await ctx.db.doc(`users/${uid}/account/usage`).set({ ai: left, at: ctx.now() }, { merge: true }); // mirror for "12 of 20 left today"
  log(repaired ? 'repaired' : 'ok', { model: model.id, tokensIn: usage.in, tokensCached: usage.cached, tokensCacheWrite: usage.written, tokensEst: fitted.tokens, trimmed, tokensOut: usage.out, costMicro: usage.cost, cacheHit, latencyMs: ctx.now() - t0, repaired });
  return { ok: true, source: 'ai', task: task.name, proposal: out, result: out, usage: left, ...(repaired ? { repaired: true } : {}) };
}

async function onProviderError(ctx, uid, useOwn, r, task, log) {
  log('provider-error', { code: r.code, status: r.status || 0 });
  if (useOwn) { if (['ai.keyInvalid', 'ai.outOfCredit', 'ai.keyNoAccess', 'ai.rateLimited'].includes(r.code)) await byok.markProblem(ctx, uid, r.code).catch(() => {}); return; }
  if (r.ours) ctx.log.error('platform ai problem', { fn: 'ai', code: r.code, status: r.status || 0, reason: r.credit ? 'credit' : r.badRequest ? 'request' : 'provider' }); // ops alert: our key, credit, model id or request is wrong
}
module.exports = { run, planFor, execute };
