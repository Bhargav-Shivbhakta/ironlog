'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { testCtx, req, grant, YEAR } = require('./support/ctx');
const R = require('../grocery-recipe');
const code = async (p) => { try { await p; return null; } catch (e) { return e.code; } };

test('only public https pages: no plain http, no passwords, no other ports, no private or local addresses', () => {
  for (const u of ['http://example.com/a', 'https://user:pw@example.com/', 'https://example.com:8443/', 'https://localhost/', 'https://metadata/', 'https://127.0.0.1/', 'https://169.254.169.254/latest', 'https://10.1.2.3/', 'https://192.168.0.1/', 'https://[::1]/', 'https://[::ffff:127.0.0.1]/', 'https://[fd00::1]/', 'https://2130706433/', 'ftp://example.com/', 'not a url']) assert.equal(R.parseUrl(u), null, u);
  assert.ok(R.parseUrl('https://example.com/recipe?x=1'));
  for (const ip of ['93.184.216.34', '2606:4700::1111']) assert.equal(R.publicAddress(ip), true, ip);
  for (const ip of ['172.20.0.1', '100.64.0.1', '224.0.0.1', '2002:7f00:1::', '2001:db8::1', 'fe80::1']) assert.equal(R.publicAddress(ip), false, ip);
});
test('a name that resolves to a local address is refused at connect time', async () => {
  const err = await new Promise((res) => R.lookup('localhost', {}, (e) => res(e)));
  assert.match(err.message, /blocked/);
});
test('ingredients come from the recipe data a page publishes; otherwise its caption', () => {
  const page = '<script type="application/ld+json">{"@graph":[{"@type":["Recipe"],"name":"Dal &amp; rice","recipeIngredient":["200 g red lentils","1 &frac12; cups rice","<b>2</b> onions"]}]}</script>';
  assert.deepEqual(R.extract(page), { title: 'Dal & rice', ingredients: ['200 g red lentils', '1 ½ cups rice', '2 onions'], text: '' });
  const video = '<meta property="og:title" content="Quick pasta"><meta property="og:description" content="You need pasta, 2 eggs &amp; cheese">';
  assert.deepEqual(R.extract(video), { title: 'Quick pasta', ingredients: [], text: 'You need pasta, 2 eggs & cheese' });
  assert.deepEqual(R.extract('<script type="application/ld+json">{broken</script>'), { title: '', ingredients: [], text: '' });
});
test('the call needs a signed-in person and a good address, and a page that cannot be read is an empty answer', async () => {
  const ctx = testCtx({}); grant(ctx._.db, 'u1', { b: 0, d: 0, h: YEAR }); const ok = req('u1', { url: 'https://example.com/r' });
  assert.equal(await code(R.read(ctx, req(null, { url: 'https://example.com/r' }), async () => '')), 'auth.required');
  assert.equal(await code(R.read(ctx, req('u1', { url: 'https://127.0.0.1/' }), async () => { throw new Error('must not fetch'); })), 'input.invalid');
  assert.deepEqual(await R.read(ctx, ok, async () => { throw new Error('down'); }), { title: '', ingredients: [], text: '' });
  assert.equal(await code(R.read(testCtx({}), ok, async () => { throw new Error('must not fetch'); })), 'entitlement.required', 'Grocery is Home');
});
