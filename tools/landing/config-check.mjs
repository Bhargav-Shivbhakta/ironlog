#!/usr/bin/env node
// The live landing (site/index.html) against configs served in place of Firestore: fallback, variants, custom lists, A/B stickiness,
// copy/prices/banner as text only (an HTML attack stays text), waitlist mode, the counter's body. Exit 1 on any failure.
//   NODE_PATH=$(npm root -g) node tools/landing/config-check.mjs --base http://127.0.0.1:8941
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const BASE = arg('base', 'http://127.0.0.1:8941'), URL_ = BASE + '/site/index.html';
const b = await chromium.launch();
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// Firestore REST encoding of a plain object
const enc = (v) => v === null ? { nullValue: null } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } }
  : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : typeof v === 'boolean' ? { booleanValue: v } : { stringValue: String(v) };
async function open(config, { ctx, query = '', W = 1440 } = {}) {
  const own = !ctx; ctx = ctx || await b.newContext({ viewport: { width: W, height: 900 } });
  const p = await ctx.newPage(); const errs = [], beacons = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.route('https://firestore.googleapis.com/**', (r) => config === 'offline' ? r.abort() : config === 404 ? r.fulfill({ status: 404, body: '{}' }) : r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ name: 'x', fields: enc(config).mapValue.fields }) }));
  await p.route('**/api/landing-event', async (r) => { beacons.push(r.request().postData()); await r.fulfill({ status: 204 }); });
  await p.route('**/api/landing-waitlist', async (r) => { beacons.push('wait:' + r.request().postData()); await r.fulfill({ status: 204 }); });
  await p.goto(URL_ + query, { waitUntil: 'load' });
  for (let t = 0; t < 150 && !(await p.evaluate(() => document.documentElement.dataset.lpMounted !== undefined)); t++) await p.waitForTimeout(100);   // a poll, not waitForFunction: the page's CSP forbids eval
  await p.waitForTimeout(400);
  const st = await p.evaluate(() => ({ variant: document.documentElement.dataset.lpVariant, sections: [...document.querySelectorAll('[data-ls]')].filter((e) => !e.hidden).map((e) => e.dataset.ls), mounted: document.documentElement.dataset.lpMounted }));
  return { p, ctx, own, errs, beacons, st, close: () => (own ? ctx.close() : p.close()) };
}
const reg = (await import('../../site/landing/registry.js')).default;

{ const r = await open('offline');
  ok(r.st.variant === 'mix' && r.st.sections.join(' ') === reg.variants.mix.sections.join(' '), `offline: the built-in mix (${r.st.sections.length} sections)`);
  ok(r.st.mounted && r.st.mounted.includes('c2-hero-playground') && r.st.mounted.includes('c1-day-story-3h'), 'offline: the sections started: ' + r.st.mounted);
  ok(!r.errs.length, 'offline: no JS errors ' + r.errs.join(' | '));
  ok(r.beacons.length === 1 && JSON.parse(r.beacons[0]).variant === 'mix' && JSON.parse(r.beacons[0]).event === 'view' && Object.keys(JSON.parse(r.beacons[0])).length === 2, 'one view counted, variant and event only: ' + r.beacons[0]);
  await r.close(); }
{ const r = await open(404); ok(r.st.variant === 'mix' && !r.errs.length, 'no config document: the default'); await r.close(); }
// the default sign-up mode is the waitlist (coming soon, 2026-12-25): c1 and c2 get the shared sign-up before their footer (config.js sectionsOf)
const { sectionsOf } = await import('../../site/landing/config.js');
for (const v of ['c1', 'c2', 'c3']) {
  const r = await open({ variant: v }), want = sectionsOf({ signup: 'waitlist' }, reg, v);
  ok(r.st.variant === v && r.st.sections.join(' ') === want.join(' '), `variant ${v}: its sections (and the sign-up form in waitlist mode): ${r.st.sections.join(' ')}`);
  ok(!r.errs.length && r.st.mounted.split(' ').length === want.filter((s) => reg.sections[s].js).length, `variant ${v}: every section with a script started, no errors ${r.errs.slice(0, 2).join(' | ')}`);
  await r.close();
}
{ const r = await open({ variant: 'custom', sections: ['c3-nav', 'c2-vault', 'nonsense', 'c1-apps-table', 'faq', 'signup', 'footer'] });
  ok(r.st.variant === 'custom' && r.st.sections.join(' ') === 'c3-nav c2-vault c1-apps-table faq signup footer', 'custom: unknown section dropped, the rest in order: ' + r.st.sections.join(' '));
  ok(!r.errs.length, 'custom: no errors ' + r.errs.join(' | '));
  const hidden = await r.p.evaluate(() => [...document.querySelectorAll('[data-ls="footer"] nav a')].filter((a) => a.hidden).map((a) => a.textContent));
  ok(hidden.join() === 'Pricing', 'footer: the link to a section not on the page hides itself (' + hidden + ')');
  await r.close(); }
{ const evil = '<img src=x onerror="window.__xss=1">';
  const r = await open({ variant: 'mix', signup: 'waitlist', copy: { 'c2-hero-playground': { headline: evil, cta: 'Join us' }, faq: { headline: 'x'.repeat(200) } },
    prices: { all: { amount: '<b>$6.99</b>', note: 'a month, all in' } }, announcement: { text: '<script>window.__xss=2</script>Doors open soon', link: { href: 'javascript:window.__xss=3', label: 'Go' } } });
  const s = await r.p.evaluate(() => ({ h1: document.querySelector('[data-ls="c2-hero-playground"] h1').textContent, img: !!document.querySelector('[data-ls="c2-hero-playground"] h1 img'), xss: window.__xss,
    faq: document.querySelector('[data-ls="faq"] h2').textContent, price: [...document.querySelectorAll('[data-price="all"]')].map((e) => e.textContent), ann: document.querySelector('[data-ls="announcement"]'),
    cta: [...document.querySelectorAll('[data-cta="create"]')].filter((a) => !a.closest('[hidden]')).map((a) => [a.textContent, a.getAttribute('href')]), form: !document.querySelector('[data-ls="signup"] .su-wait').hidden, open: !document.querySelector('[data-ls="signup"] .su-open').hidden }));
  ok(s.h1 === evil && !s.img && s.xss === undefined, 'copy as text: the headline shows the HTML as text, no element made, nothing ran');
  ok(s.faq === 'What people ask first.', 'copy over the limit: the section keeps its own text');
  ok(s.price.every((t) => t === '<b>$6.99</b>'), 'prices as text: ' + s.price);
  const ann = await r.p.evaluate(() => { const a = document.querySelector('[data-ls="announcement"]'); return { hidden: a.hidden, text: a.querySelector('[data-ann="text"]').textContent, link: a.querySelector('[data-ann="link"]').hidden, scripts: a.querySelectorAll('script').length }; });
  ok(!ann.hidden && ann.text.startsWith('<script>') && ann.link && !ann.scripts, 'banner: shown, its text as text, the javascript: link dropped');
  ok(s.form && !s.open, 'waitlist: the email form instead of the create link');
  ok(s.cta.length > 0 && s.cta.every(([t, h]) => h === '#signup' && (t === 'Join the waitlist' || t === 'Join us')), 'waitlist: every create button goes to the form ' + JSON.stringify(s.cta.slice(0, 3)));
  await r.p.fill('#signup--email', 'nope'); await r.p.click('[data-ls="signup"] button[type="submit"]');
  ok((await r.p.textContent('#signup--msg')).includes('doesn’t look complete'), 'waitlist: a bad email is caught here, nothing sent');
  await r.p.fill('#signup--email', 'someone@example.test'); await r.p.click('[data-ls="signup"] button[type="submit"]'); await r.p.waitForTimeout(400);
  ok(r.beacons.some((x) => x === 'wait:' + JSON.stringify({ email: 'someone@example.test', variant: 'mix' })) && r.beacons.some((x) => x && x.includes('"signup"')), 'waitlist: the email posted once, a sign-up counted');
  await r.close(); }
{ const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const seen = [];
  for (let i = 0; i < 3; i++) { const r = await open({ abTest: { variants: ['c2', 'c3'], split: [50, 50], key: 'check-1' } }, { ctx }); seen.push(r.st.variant); if (i === 0) { const ls = await r.p.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => k.startsWith('wrenna.landing.ab')))); ok(/^\[\["wrenna\.landing\.ab\.check-1","c[23]"\]\]$/.test(ls), 'A/B: only the pick is kept: ' + ls); } await r.close(); }
  ok(seen.every((v) => v === seen[0]) && ['c2', 'c3'].includes(seen[0]), 'A/B: sticky across visits: ' + seen.join(','));
  await ctx.close(); }
{ const r = await open({ variant: 'c3' }, { query: '?variant=c1' }); ok(r.st.variant === 'c1' && r.beacons.length === 0, 'preview ?variant=c1: shown, not counted'); await r.close(); }
// every design in both sign-up modes: the buttons lead somewhere that takes a sign-up, and that sign-up is counted (variant and event only)
for (const v of ['c1', 'c2', 'c3', 'mix']) for (const mode of ['open', 'waitlist']) {
  const r = await open({ variant: v, signup: mode });
  await r.p.route('**/app/**', (x) => x.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>app</title>' }));
  const where = await r.p.evaluate((mode) => {
    const vis = (e) => e.offsetParent !== null && !e.closest('[hidden]');
    const btns = [...document.querySelectorAll('a[data-cta="create"], a[data-cta="join"]')].filter(vis).map((a) => a.getAttribute('href'));
    const form = [...document.querySelectorAll('#signup form, #join form')].find(vis);
    return { btns, form: !!form, target: mode === 'waitlist' ? (document.getElementById('signup') ? '#signup' : document.getElementById('join') ? '#join' : null) : null };
  }, mode);
  let counted = false;
  if (mode === 'waitlist') {
    const leads = where.btns.length > 0 && where.btns.every((h) => h === where.target) && where.form;
    ok(leads, `${v} waitlist: every button goes to an email form on the page (${where.target}, ${where.btns.length} buttons)`);
    const formSel = where.target + ' form';
    await r.p.fill(formSel + ' input[type="email"]', 'someone@example.test'); await r.p.click(formSel + ' button[type="submit"]'); await r.p.waitForTimeout(500);
  } else {
    // c3's card submits in open mode too; the others are create links
    if (v === 'c3') { await r.p.fill('#join form input[type="email"]', 'someone@example.test'); await r.p.click('#join form button[type="submit"]'); }
    else await r.p.click('a[data-cta="create"] >> visible=true');
    await r.p.waitForTimeout(500);
  }
  counted = r.beacons.some((x) => { try { const j = JSON.parse(x); return j.event === 'signup' && j.variant === v && Object.keys(j).length === 2; } catch (_) { return false; } });
  ok(counted, `${v} ${mode}: a sign-up is counted`);
  await r.close();
}
await b.close();
console.log(fails ? `RESULT: FAIL (${fails})` : 'RESULT: PASS');
process.exit(fails ? 1 : 0);
