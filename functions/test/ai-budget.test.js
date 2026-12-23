'use strict';
// The AI input budget (ai/budget.js), prompt caching (marked system blocks, cached tokens logged) and the fallback to the on-device rules on
// 5xx, 429 and timeout (launch ops 2026-12-23).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { testCtx, req, YEAR } = require('./support/ctx');
const door = require('../ai/door'); const tasks = require('../ai/tasks'); const prompt = require('../ai/prompt'); const budget = require('../ai/budget');
const { ok, E } = require('./fixtures/anthropic');
const { FAKE_KEY: KEY } = require('./support/fakes');
const ent = () => ({ effective: { b: YEAR, d: YEAR, h: YEAR }, subs: { paddle_s1: { provider: 'paddle', status: 'active', expiresAt: YEAR * 1000, bundles: ['b', 'd', 'h'], eventTime: 1 } }, grants: {}, v: 1 });
function mk(responses = [], flags) { const ctx = testCtx({ secrets: { ANTHROPIC_API_KEY: KEY }, responses, flags }); ctx._.db.seed('entitlements/u1', ent()); ctx._.db.seed('users/u1/account/consent', { ai: true }); return ctx; }
const call = (ctx, task, input) => door.run(ctx, req('u1', { task, input }));
const body = (ctx, i = 0) => JSON.parse(ctx._.calls[i].init.body);
const sent = (ctx, i = 0) => { const b = body(ctx, i); return budget.estimate({ system: b.system, tool: b.tools && b.tools[0], messages: b.messages }); };
const withBudget = (name, inBudget, fn) => { const t = tasks.get(name), was = t.inBudget; t.inBudget = inBudget; return Promise.resolve(fn()).finally(() => { if (was === undefined) delete t.inBudget; else t.inBudget = was; }); };
const render = (task) => (x) => ({ system: prompt.system(task), tool: task.tool, messages: [prompt.userMessage(task, x)] });

test('budget: the estimate counts the system blocks, the tool schema and every message; an image counts as 1,600 tokens', () => {
  const task = tasks.get('diet.swap'); const base = budget.estimate(render(task)({}));
  assert.ok(base > 1000 && base < 2500, String(base)); assert.equal(budget.estimate({ messages: [{ role: 'user', content: 'x'.repeat(3000) }] }), 8 + 1000);
  assert.equal(budget.estimate({ messages: [{ role: 'user', content: [{ type: 'image', source: {} }] }] }), 8 + budget.IMAGE_TOKENS);
  for (const [n, t] of Object.entries(tasks.TASKS)) assert.ok(budget.estimate(render(t)({})) < budget.capOf(t) / 2, `${n}: the fixed prompt leaves at least half the budget for the data`);
});
test('budget: over the cap, lists lose their OLDEST items first, then long text is cut; the sent request is within the cap', async () => {
  const task = tasks.get('training.progression');
  const history = Array.from({ length: 40 }, (_, i) => ({ exercise: `Lift ${String(i).padStart(2, '0')} ` + 'x'.repeat(40), sets: Array.from({ length: 12 }, () => ({ reps: 5, kg: 60 })) }));
  await withBudget('training.progression', 4000, async () => {
    const f = budget.fit(task, { history }, render(task));
    assert.ok(!f.over && f.tokens <= 4000 && f.dropped > 0, JSON.stringify({ tokens: f.tokens, dropped: f.dropped }));
    const kept = f.input.history.map((h) => h.exercise.slice(0, 7)); assert.equal(kept[kept.length - 1], 'Lift 39', 'the newest is kept'); assert.ok(!kept.includes('Lift 00'), 'the oldest went first');
    assert.equal(history.length, 40, 'the caller\'s data is not changed');
    const ctx = mk([ok({ changes: [], deload: false })]); const r = await call(ctx, 'training.progression', { history });
    assert.equal(r.source, 'ai'); assert.ok(sent(ctx) <= 4000, `sent ${sent(ctx)} tokens`); assert.ok(body(ctx).messages[0].content[0].text.length < JSON.stringify({ history }).length);
    const l = ctx._.logs.find((x) => x[2] && x[2].outcome === 'ok' && x[2].task); assert.ok(l[2].trimmed > 0 && l[2].tokensEst <= 4000);
  });
  const text = { text: 'word '.repeat(4000) }; const t2 = tasks.get('notes.structure');
  await withBudget('notes.structure', 2500, () => { const f = budget.fit(t2, text, render(t2)); assert.ok(!f.over && f.cut > 0 && f.input.text.length < text.text.length); });
});
test('budget: what cannot be trimmed (the photos) is never sent: rules version, no model call, nothing charged', async () => {
  const img = { mediaType: 'image/jpeg', data: 'QUJD' };
  await withBudget('skin.compare', 3000, async () => {
    const ctx = mk([ok({ notes: [] })], { skinAi: true }); const r = await call(ctx, 'skin.compare', { images: [{ role: 'before', ...img }, { role: 'after', ...img }], consent: true });
    assert.equal(r.source, 'rules'); assert.equal(r.reason, 'ai.tooLarge'); assert.equal(ctx._.calls.length, 0, 'no request left');
    assert.equal(((ctx._.db.read('limits/u1') || {}).quota || {}).ai, undefined, 'nothing reserved');
  });
});
test('budget: a repair turn that would pass the cap is not sent either', async () => {
  const bad = ok({ options: [{ name: 'x' }] });                                   // fails the schema: a repair would follow
  const task = tasks.get('diet.swap'); const first = budget.estimate(render(task)({ food: { name: 'White rice', kcal: 200 } }));
  await withBudget('diet.swap', first + 30, async () => {
    const ctx = mk([bad, ok({ options: [] })]); const r = await call(ctx, 'diet.swap', { food: { name: 'White rice', kcal: 200 } });
    assert.equal(ctx._.calls.length, 1, 'the repair (first message + the answer + the error) is over the cap: not sent'); assert.equal(r.source, 'rules');
  });
});
test('prompt caching: both system blocks are marked ephemeral, the shared prefix is the same for every task, and cache reads and writes are logged', async () => {
  const a = prompt.system(tasks.get('diet.swap')), b = prompt.system(tasks.get('todo.breakDown'));
  assert.ok([...a, ...b].every((s) => s.cache_control && s.cache_control.type === 'ephemeral')); assert.equal(a[0].text, b[0].text);
  assert.ok(budget.estimate({ system: [a[0]] }) >= 512, 'the shared prefix alone is past the 512-token minimum for Haiku 5.5 and Sonnet 5.5');
  const ctx = mk([ok({ options: [] }, { cr: 1200, cw: 300 })]); await call(ctx, 'diet.swap', { food: { name: 'Rice', kcal: 200 } });
  const l = ctx._.logs.find((x) => x[2] && x[2].outcome === 'ok' && x[2].task)[2]; assert.equal(l.tokensCached, 1200); assert.equal(l.tokensCacheWrite, 300); assert.equal(l.cacheHit, true);
  const { scrub } = require('../lib/log'); assert.deepEqual(Object.keys(scrub(l)).filter((k) => /^tokens|trimmed|cacheHit/.test(k)).sort(), ['cacheHit', 'tokensCacheWrite', 'tokensCached', 'tokensEst', 'tokensIn', 'tokensOut', 'trimmed'], 'the real logger keeps them');
});
test('fallback: a 5xx (after one retry), a 429 and a timeout all answer with the on-device rules at once, quota given back', async () => {
  for (const [name, resp, reason] of [['500', E.api500, 'ai.unavailable'], ['529', E.overloaded, 'ai.busy'], ['504', E.timeout504, 'ai.unavailable'], ['429', E.rate, 'ai.busy'], ['timeout', { throw: 'AbortError' }, 'ai.unavailable'], ['network', { throw: 'TypeError' }, 'ai.unavailable']]) {
    const ctx = mk([resp, resp]); const r = await call(ctx, 'diet.swap', { food: { name: 'Rice', kcal: 200 } });
    assert.equal(r.ok, true, name); assert.equal(r.source, 'rules', name); assert.equal(r.fallback, 'rules', name); assert.equal(r.reason, reason, name);
    if (name === '429') assert.equal(r.retryAfterSec, 12, '429 carries the wait');
    const q = ctx._.db.read('limits/u1').quota.ai; assert.equal(q.dayUsed, 0, name + ': quota given back'); assert.equal(q.dayCostMicro, 0, name + ': nothing charged');
  }
});
