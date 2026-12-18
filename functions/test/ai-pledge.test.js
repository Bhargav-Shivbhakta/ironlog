'use strict';
// Pledge AI tasks: shapes the client (engines/pledge/adapters.js) reads, the source list matches the app, safety rules.
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { testCtx, req, YEAR } = require('./support/ctx'); const door = require('../ai/door'); const tasks = require('../ai/tasks'); const { ok } = require('./fixtures/anthropic'); const { FAKE_KEY: KEY } = require('./support/fakes');
const code = async (p) => { try { await p; return null; } catch (e) { return e.code; } };
const mk = (responses = [], bundles = { b: YEAR, d: YEAR, h: YEAR }) => { const c = testCtx({ secrets: { ANTHROPIC_API_KEY: KEY }, responses }); c._.db.seed('entitlements/u1', { effective: bundles, subs: { p: { provider: 'paddle', status: 'active', expiresAt: YEAR * 1000, bundles: ['b'], eventTime: 1 } }, grants: {}, v: 1 }); c._.db.seed('users/u1/account/consent', { ai: true }); return c; };
const run = (c, task, input) => door.run(c, req('u1', { task, input }));
test('the source list is the app\'s own (engines/pledge/sources.js)', async () => { const { TYPES } = await import('../../engines/pledge/sources.js'); assert.deepEqual(require('../ai/tasks-more').PLEDGE_SOURCES, TYPES); });
test('pledge.suggestSource: a source id from the list (with its parameter) or null; unknown ids are rejected', async () => {
  assert.deepEqual((await run(mk([ok({ src: { type: 'steps', min: 8000 } })]), 'pledge.suggestSource', { title: 'Walk 8000 steps' })).result, { src: { type: 'steps', min: 8000 } });
  assert.deepEqual((await run(mk([ok({ src: null })]), 'pledge.suggestSource', { title: 'Be kind' })).proposal, { src: null });
  const bad = ok({ src: { type: 'bitcoin' } }); assert.equal((await run(mk([bad, bad]), 'pledge.suggestSource', { title: 'x' })).reason, 'ai.badOutput');
});
test('pledge.rewrite: a measurable title with a number; per-week mode; no number or no title is thrown away', async () => {
  const good = { proposal: { title: 'Train 3 times a week', src: { type: 'gym' }, mode: 'perweek', perWeek: 3 } }; assert.deepEqual((await run(mk([ok(good)]), 'pledge.rewrite', { text: 'get fitter' })).result, good);
  const nonum = ok({ proposal: { title: 'Train more often' } }); assert.equal((await run(mk([nonum, nonum]), 'pledge.rewrite', { text: 'get fitter' })).reason, 'ai.badOutput');
  const long = ok({ proposal: { title: 'x1'.repeat(50) } }); assert.equal((await run(mk([long, long]), 'pledge.rewrite', { text: 'x' })).reason, 'ai.badOutput');
  assert.equal((await run(mk(), 'pledge.rewrite', { text: 'lose 10 kg in a week and starve' })).reason, 'ai.safePath', 'extreme weight talk never reaches the model');
});
test('pledge.recap: one sentence of at most 160 characters, no percentages, no shaming', async () => {
  const input = { kept: 9, total: 12, per: [{ title: 'Evening walk', kept: 5, total: 7 }], line: 'Mind Fridays.' }; const good = { text: 'A good week: 9 of 12 ticks kept. Fridays are the one to watch.' };
  assert.deepEqual((await run(mk([ok(good)]), 'pledge.recap', input)).result, good);
  for (const t of ['You kept 75% of them', 'No excuses next week', 'x'.repeat(161)]) { const b = ok({ text: t }); assert.equal((await run(mk([b, b]), 'pledge.recap', input)).reason, 'ai.badOutput', t); }
});
test('Pledge tasks need the Body bundle and count against the same AI caps', async () => {
  for (const [t, i] of [['pledge.suggestSource', { title: 'x' }], ['pledge.rewrite', { text: 'x' }], ['pledge.recap', { kept: 1, total: 2 }]]) { assert.equal(tasks.get(t).bundle, 'b'); assert.equal(await code(run(mk([], { b: 0, d: YEAR, h: YEAR }), t, i)), 'entitlement.required'); }
  const c = mk([ok({ text: 'Fine.' })]); assert.equal((await run(c, 'pledge.recap', { kept: 1, total: 2 })).usage.leftToday, 19);
});
