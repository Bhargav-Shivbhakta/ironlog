'use strict';
// aiRun diet.importRecipe: the page is fetched under limits, the model reads it as data, AI off and unreadable pages cost nothing. No live calls.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { testCtx, req, YEAR } = require('./support/ctx');
const door = require('../ai/door');
const { ok } = require('./fixtures/anthropic'); const { FAKE_KEY: KEY } = require('./support/fakes');
const code = async (p) => { try { await p; return null; } catch (e) { return e.code; } };
const PAGE = '<script type="application/ld+json">{"@type":"Recipe","name":"Dal","recipeYield":"4 servings","recipeIngredient":["200 g red lentils","1 onion"]}</script>';
const OUT = { name: 'Dal', servings: 4, ingredients: ['200 g red lentils', '1 onion'] };
function mk({ responses = [ok(OUT)], flags = {}, page = PAGE } = {}) {
  const ctx = testCtx({ secrets: { ANTHROPIC_API_KEY: KEY }, responses, flags }); const seen = [];
  ctx.fetchPage = async (u) => { seen.push(u.href); if (page === null) throw new Error('down'); return page; }; ctx.seen = seen;
  ctx._.db.seed('entitlements/u1', { effective: { b: YEAR }, subs: { paddle_s1: { provider: 'paddle', status: 'active', expiresAt: YEAR * 1000, bundles: ['b'], eventTime: 1 } }, grants: {}, v: 1 });
  ctx._.db.seed('users/u1/account/consent', { ai: true }); return ctx;
}
const run = (ctx, url = 'https://example.com/dal') => door.run(ctx, req('u1', { task: 'diet.importRecipe', input: { url } }));

test('the page is read and the model gets its lines as data, not the address', async () => {
  const ctx = mk(); const r = await run(ctx);
  assert.equal(r.source, 'ai'); assert.deepEqual(r.proposal, OUT); assert.deepEqual(ctx.seen, ['https://example.com/dal']);
  const sent = JSON.parse(ctx._.calls[0].init.body).messages[0].content.at(-1).text;
  assert.match(sent, /200 g red lentils/); assert.match(sent, /"servings":4/); assert.doesNotMatch(sent, /example\.com/);
});
test('AI off: says so without fetching the page or calling the model', async () => {
  for (const flags of [{ killSwitch: { ai: true } }, { killSwitch: { 'ai.diet.importRecipe': true } }]) {
    const ctx = mk({ flags }); const r = await run(ctx);
    assert.equal(r.source, 'rules'); assert.equal(r.reason, 'feature.off'); assert.equal(ctx.seen.length, 0); assert.equal(ctx._.calls.length, 0);
  }
});
test('private and plain-http addresses are refused before any fetch; an unreadable or empty page costs nothing', async () => {
  for (const url of ['http://example.com/a', 'https://127.0.0.1/', 'https://169.254.169.254/latest', 'https://localhost/']) {
    const ctx = mk(); assert.equal(await code(run(ctx, url)), 'input.invalid', url); assert.equal(ctx.seen.length, 0);
  }
  for (const page of [null, '', '<p>no</p>']) { const ctx = mk({ page }); const r = await run(ctx); assert.equal(r.reason, 'not.found'); assert.equal(ctx._.calls.length, 0); }
});
test('fetches are limited by the door: 5 a minute a person', async () => {
  const ctx = mk({ page: '' }); for (let i = 0; i < 5; i++) await run(ctx, 'https://example.com/' + i);
  assert.equal(await code(run(ctx, 'https://example.com/6')), 'rate.limited'); assert.equal(ctx.seen.length, 5);
});
