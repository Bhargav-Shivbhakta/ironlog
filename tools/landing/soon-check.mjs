#!/usr/bin/env node
// Coming soon (CEO 2026-12-25): the live landing in its default mode (waitlist), in a browser, at 390 and 1440, light and dark setting.
//   For every design (mix as served, c1, c2, c3 by ?variant=): every visible create / join button goes to an email form on the page and the
//   form is then on screen; no visible link to app/?screen=create; the coming-soon lines, the price note and "Sign in" are shown; no JS error.
//   The form posts to a stub of /api/landing-waitlist: a bad email is caught here, then "on the list", then "already on the list".
//   A published config with signup "open" puts the create links back (the build's waitlist page can switch back).
//   NODE_PATH=$(npm root -g) bash tools/ci/lock.sh node tools/landing/soon-check.mjs --base http://127.0.0.1:8941 [--shots DIR]
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const BASE = arg('base', 'http://127.0.0.1:8941'), SHOTS = arg('shots', '');
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const b = await chromium.launch();
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const enc = (o) => ({ fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { stringValue: v }])) });
const HERO = { mix: 'c2-hero-playground', c2: 'c2-hero-playground', c1: 'c1-day-story', c3: 'c3-nest-film' };

async function open({ variant = 'mix', W, scheme, config = null }) {
  const ctx = await b.newContext({ viewport: { width: W, height: W < 700 ? 844 : 900 }, colorScheme: scheme, deviceScaleFactor: 1 });
  const p = await ctx.newPage(); const errs = [], posts = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.route('https://firestore.googleapis.com/**', (r) => (config ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ name: 'x', ...enc(config) }) }) : r.fulfill({ status: 404, body: '{}' })));
  await p.route('**/api/landing-event', (r) => r.fulfill({ status: 204 }));
  let n = 0;
  await p.route('**/api/landing-waitlist', async (r) => { posts.push(JSON.parse(r.request().postData())); n++; await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: n === 1 ? 'joined' : 'already' }) }); });
  await p.goto(`${BASE}/site/index.html${variant === 'mix' ? '' : '?variant=' + variant}`, { waitUntil: 'load' });
  for (let t = 0; t < 150 && !(await p.evaluate(() => document.documentElement.dataset.lpMounted !== undefined)); t++) await p.waitForTimeout(100);
  await p.waitForTimeout(500);
  return { p, ctx, errs, posts };
}
// what is on screen, read in the page
const state = (p) => p.evaluate(() => {
  const vis = (e) => { if (!e || e.closest('[hidden]')) return false; const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && e.getClientRects().length > 0; };
  const ctas = [...document.querySelectorAll('[data-cta="create"], [data-cta="join"]')].filter(vis).map((e, i) => { e.dataset.soonI = i; return { i, tag: e.tagName, href: e.getAttribute('href'), text: e.textContent.trim(), inForm: !!e.closest('form') }; });
  const createLinks = [...document.querySelectorAll('a[href*="screen=create"]')].filter(vis).length;
  const texts = (sel) => [...document.querySelectorAll(sel)].filter(vis).map((e) => e.textContent.trim());
  return { ctas, createLinks, soon: texts('.soon'), fine: texts('.pr-fine, .fine'), heads: texts('#signup h2, #join h3'), signin: texts('a[data-cta="signin"]').length,
    form: !!document.querySelector('#signup form.su-wait:not([hidden]), #join form'), variant: document.documentElement.dataset.lpVariant };
});
const formOnScreen = (p) => p.evaluate(() => { const f = document.querySelector('#signup form.su-wait, #join form'); const r = f.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; });

for (const scheme of ['light', 'dark']) for (const W of [390, 1440]) for (const variant of ['mix', 'c1', 'c2', 'c3']) {
  const tag = `${variant} @${W} ${scheme}`, r = await open({ variant, W, scheme }), { p } = r;
  const s = await state(p);
  ok(s.variant === variant && s.form, `${tag}: the email form is on the page`);
  ok(s.createLinks === 0, `${tag}: no visible link to the create screen`);
  ok(s.ctas.length > 0 && s.ctas.every((c) => c.text === 'Join the waitlist' && (c.inForm || c.href === '#signup' || c.href === '#join')), `${tag}: ${s.ctas.length} buttons say Join the waitlist and point at the form ${JSON.stringify(s.ctas.map((c) => c.href || 'submit'))}`);
  ok(s.soon.some((t) => t.startsWith('Opening soon.')), `${tag}: the hero says opening soon`);
  ok(s.fine.some((t) => /Opening soon.*basic version still works/.test(t)), `${tag}: the price note says opening soon and keeps "the basic version still works"`);
  ok(s.heads.some((t) => /opens soon/.test(t)), `${tag}: the sign-up says it opens soon: ${s.heads.join(' | ')}`);
  ok(s.signin > 0, `${tag}: Sign in is there for members`);
  // click every link button: the page goes to the form, and the form is on screen
  const lands = [];
  for (const c of s.ctas.filter((x) => x.tag === 'A')) {
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(150);
    const el = p.locator(`[data-soon-i="${c.i}"]`);
    await el.scrollIntoViewIfNeeded().catch(() => {}); await el.click({ timeout: 3000 }).catch(async () => { await el.evaluate((e) => e.click()); });
    await p.waitForTimeout(700);
    lands.push((await p.evaluate(() => location.hash)) === c.href && await formOnScreen(p) && !/app\//.test(p.url()));
  }
  ok(lands.every(Boolean), `${tag}: each of ${lands.length} links lands on the form ${JSON.stringify(lands)}`);
  // the form: a bad email, then joined, then already
  const isC3 = variant === 'c3', input = isC3 ? '#c3-pricing--email' : '#signup--email', msg = isC3 ? '#c3-pricing--joinMsg' : '#signup--msg', go = isC3 ? '#c3-pricing--joinForm button[type=submit]' : '#signup form.su-wait button[type=submit]';
  await p.locator(input).scrollIntoViewIfNeeded();
  await p.fill(input, 'not-an-email'); await p.click(go); await p.waitForTimeout(200);
  const bad = await p.textContent(msg);
  await p.fill(input, 'someone@example.test'); await p.click(go); await p.waitForTimeout(500);
  const first = await p.textContent(msg);
  if (SHOTS && W === 390 && scheme === 'light') await p.locator(isC3 ? '#join' : '#signup').screenshot({ path: `${SHOTS}/${variant}-390-form-joined.png` });
  await p.fill(input, 'someone@example.test'); await p.click(go); await p.waitForTimeout(500);
  const second = await p.textContent(msg);
  ok(/doesn’t look complete/.test(bad) && r.posts.length === 2 && r.posts.every((x) => x.email === 'someone@example.test' && !('website' in x)), `${tag}: a bad email is caught here; the stub got two posts: ${JSON.stringify(r.posts[0])}`);
  ok(/^You’re on the list\./.test(first) && /^You’re already on the list\./.test(second), `${tag}: "${first}" then "${second}"`);
  ok(!r.errs.length, `${tag}: no JS errors ${r.errs.join(' | ')}`);
  if (SHOTS && (variant === 'mix' || scheme === 'light')) {
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(400);
    await p.screenshot({ path: `${SHOTS}/${variant}-${W}-${scheme}-hero.png` });
    if (variant === 'mix') {
      await p.locator('#price').scrollIntoViewIfNeeded(); await p.waitForTimeout(300); await p.locator('#price').screenshot({ path: `${SHOTS}/mix-${W}-${scheme}-price.png` });
      await p.evaluate(() => { const f = document.querySelector('#signup .su-msg'); f.textContent = ''; }); await p.locator('#signup').screenshot({ path: `${SHOTS}/mix-${W}-${scheme}-signup.png` });
    }
  }
  await r.ctx.close();
}
// a published config that says open: the create links come back with their own words; the form block hides
{ const r = await open({ W: 1440, scheme: 'light', config: { signup: 'open' } }), s = await state(r.p);
  ok(s.createLinks > 0 && s.ctas.some((c) => /screen=create/.test(c.href || '')) && !s.ctas.some((c) => c.text === 'Join the waitlist') && !s.soon.length, `open config: the create links are back (${s.createLinks}), no coming-soon line`);
  ok(!r.errs.length, 'open config: no JS errors'); await r.ctx.close(); }
// the leave page posts the address and says done
{ const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(), got = [], errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/api/landing-waitlist-leave', async (r) => { got.push(JSON.parse(r.request().postData())); await r.fulfill({ status: 200, contentType: 'application/json', body: '{"status":"removed"}' }); });
  await p.goto(`${BASE}/site/leave/`, { waitUntil: 'load' });
  await p.click('button[type=submit]'); const bad = await p.textContent('#leave-msg');
  await p.fill('#leave-email', 'someone@example.test'); await p.click('button[type=submit]'); await p.waitForTimeout(300);
  const done = await p.textContent('#leave-msg');
  ok(/doesn’t look complete/.test(bad) && got.length === 1 && got[0].email === 'someone@example.test' && Object.keys(got[0]).length === 1 && /^Done\./.test(done) && !errs.length, `leave page: "${done}" ${JSON.stringify(got)}`);
  if (SHOTS) { await p.screenshot({ path: `${SHOTS}/leave-390.png` }); await p.setViewportSize({ width: 1440, height: 900 }); await p.screenshot({ path: `${SHOTS}/leave-1440.png` }); }
  await ctx.close(); }
await b.close();
console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
