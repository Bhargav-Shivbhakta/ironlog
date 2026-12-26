#!/usr/bin/env node
// Every landing section on its own, and all of them in shuffled orders, on the live page (site/index.html) through the config:
// each page shows exactly the sections asked for, every section with a script starts, no JS error, nothing wider than the screen,
// and the announcement's end date and the admin preview draft work. Exit 1 on any failure.
//   NODE_PATH=$(npm root -g) node tools/landing/sections-check.mjs --base http://127.0.0.1:8941 [--widths 390,1440] [--seed 7]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const BASE = arg('base', 'http://127.0.0.1:8941'), URL_ = BASE + '/site/index.html';
const widths = arg('widths', '390,1440').split(',').map(Number);
let seed = +arg('seed', 7);
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const reg = (await import('../../site/landing/registry.js')).default;
const enc = (v) => v === null ? { nullValue: null } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } }
  : typeof v === 'number' ? { integerValue: String(v) } : typeof v === 'boolean' ? { booleanValue: v } : { stringValue: String(v) };
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const b = await chromium.launch();

async function open(config, { W = 1440, query = '', init = null } = {}) {
  const ctx = await b.newContext({ viewport: { width: W, height: W > 700 ? 900 : 844 } });
  if (init) await ctx.addInitScript(init);
  const p = await ctx.newPage(); const errs = [], beacons = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.route('https://firestore.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ name: 'x', fields: enc(config).mapValue.fields }) }));
  await p.route('**/api/landing-*', async (r) => { beacons.push(r.request().postData()); await r.fulfill({ status: 204 }); });
  await p.goto(URL_ + query, { waitUntil: 'load' });
  for (let t = 0; t < 150 && !(await p.evaluate(() => document.documentElement.dataset.lpMounted !== undefined)); t++) await p.waitForTimeout(100);   // a poll, not waitForFunction: the page's CSP forbids eval
  await p.waitForTimeout(300);
  // scroll through once, so scroll-driven sections run
  await p.evaluate(async () => { const H = document.documentElement.scrollHeight; for (let y = 0; y < H; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); } scrollTo(0, 0); });
  await p.waitForTimeout(200);
  const st = await p.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const wide = [...document.querySelectorAll('[data-ls]:not([hidden]) *')].filter((e) => { const r = e.getBoundingClientRect(); if (!r.width) return false; if (r.right <= vw + 1) return false;
      for (let a = e.parentElement; a; a = a.parentElement) { const s = getComputedStyle(a); if (/(hidden|clip|auto|scroll)/.test(s.overflowX)) return false; } return true; });
    return { variant: document.documentElement.dataset.lpVariant, sections: [...document.querySelectorAll('[data-ls]')].filter((e) => !e.hidden).map((e) => e.dataset.ls),
      mounted: (document.documentElement.dataset.lpMounted || '').split(' ').filter(Boolean), scrollW: document.documentElement.scrollWidth, vw,
      wide: wide.slice(0, 3).map((e) => e.closest('[data-ls]').dataset.ls + ' ' + e.tagName.toLowerCase() + '.' + [...e.classList].join('.')) };
  });
  return { p, ctx, errs, beacons, st };
}
// the default sign-up mode is the waitlist (coming soon, 2026-12-25): a page with no email form gets the shared sign-up (config.js sectionsOf)
const { sectionsOf } = await import('../../site/landing/config.js');
const expectSections = (ids) => sectionsOf({ signup: 'waitlist', sections: ids }, reg, 'custom').filter((id) => reg.sections[id]);
const jsOf = (ids) => ids.filter((id) => reg.sections[id].js);
const filler = 'faq';                               // a main section with no script, so nav/footer/banner can stand "alone" (a page needs one main section)

for (const W of widths) {
  for (const id of Object.keys(reg.sections)) {
    if (id === 'announcement') continue;            // the banner is on every page already; checked below
    const ids = reg.sections[id].role === 'main' ? [id] : [id, filler];
    const r = await open({ variant: 'custom', sections: ids }, { W });
    const want = expectSections(ids), roleOrder = (x) => ['nav', 'main', 'footer'].indexOf(reg.sections[x].role);
    const shown = r.st.sections.filter((s) => s !== 'announcement');
    ok(shown.join(' ') === [...want].sort((a, c) => roleOrder(a) - roleOrder(c)).join(' ') && jsOf(want).every((s) => r.st.mounted.includes(s)) && !r.errs.length && r.st.scrollW <= r.st.vw,
      `${W} alone: ${id}${r.errs.length ? ' errors ' + r.errs.slice(0, 2).join(' | ') : ''}${r.st.scrollW > r.st.vw ? ` wider than the screen (${r.st.scrollW}: ${r.st.wide.join(', ')})` : ''}${jsOf(want).filter((s) => !r.st.mounted.includes(s)).map((s) => ' not started: ' + s).join('')}`);
    await r.ctx.close();
  }
  // every section on one page (at most 20 per config), in three shuffled orders
  const all = Object.keys(reg.sections).filter((s) => s !== 'announcement');
  for (let k = 0; k < 3; k++) {
    const ids = shuffle(all).slice(0, 20);
    if (!ids.some((s) => reg.sections[s].role === 'main')) ids[0] = 'faq';
    const r = await open({ variant: 'custom', sections: ids }, { W });
    const missing = jsOf(ids).filter((s) => !r.st.mounted.includes(s));
    const dupIds = await r.p.evaluate(() => { const c = {}; document.querySelectorAll('[id]').forEach((e) => { c[e.id] = (c[e.id] || 0) + 1; }); return Object.keys(c).filter((k) => c[k] > 1); });
    ok(!missing.length && !r.errs.length && !dupIds.length && r.st.scrollW <= r.st.vw,
      `${W} shuffled ${k + 1} (${ids.length} sections)${missing.length ? ' not started: ' + missing : ''}${r.errs.length ? ' errors ' + r.errs.slice(0, 2).join(' | ') : ''}${dupIds.length ? ' repeated ids ' + dupIds.slice(0, 4) : ''}${r.st.scrollW > r.st.vw ? ` wider (${r.st.scrollW}: ${r.st.wide.join(', ')})` : ''}`);
    if (fails && k === 0) console.log('  order: ' + ids.join(' '));
    await r.ctx.close();
  }
}
// the banner's end date: past -> hidden, future -> shown
{ const past = await open({ variant: 'mix', announcement: { text: 'Old news', until: '2020-01-01T00:00:00Z' } });
  ok(await past.p.evaluate(() => document.querySelector('[data-ls="announcement"]').hidden), 'banner: an end date in the past hides it'); await past.ctx.close();
  const fut = await open({ variant: 'mix', announcement: { text: 'Doors open soon', link: { href: '#faq', label: 'Questions' }, until: '2999-01-01T00:00:00Z' } });
  const s = await fut.p.evaluate(() => { const a = document.querySelector('[data-ls="announcement"]'); const l = a.querySelector('[data-ann="link"]'); return { hidden: a.hidden, text: a.textContent.trim(), href: l.getAttribute('href'), lh: l.hidden }; });
  ok(!s.hidden && s.text.includes('Doors open soon') && s.href === '#faq' && !s.lh, 'banner: a future end date shows it, with its link'); await fut.ctx.close(); }
// the admin preview: ?preview=1 shows the draft in sessionStorage (even custom) and counts nothing
{ const draft = { variant: 'custom', sections: ['c3-nav', 'c3-hey-wren', 'faq', 'footer'], copy: { faq: { headline: 'Draft headline' } } };
  const r = await open({ variant: 'c1' }, { query: '?preview=1', init: `sessionStorage.setItem('wrenna.landing.preview', ${JSON.stringify(JSON.stringify(draft))})` });
  const h = await r.p.evaluate(() => (document.querySelector('[data-ls="faq"] h2') || {}).textContent);
  ok(r.st.sections.filter((s) => s !== 'announcement').join(' ') === 'c3-nav c3-hey-wren faq signup footer' && h === 'Draft headline' && r.beacons.length === 0, 'preview=1: the draft shows, nothing counted ' + r.st.sections.join(' '));
  await r.ctx.close(); }
// waitlist mode on a concept page that has its own sign-up card (c3 #join)
{ const r = await open({ variant: 'c3', signup: 'waitlist' });
  const cta = await r.p.evaluate(() => [...document.querySelectorAll('[data-cta="join"], [data-cta="create"]')].filter((a) => a.tagName === 'A' && !a.closest('[hidden]')).map((a) => a.getAttribute('href')));
  ok(cta.length > 0 && cta.every((h) => h === '#join'), 'c3 waitlist: the join buttons go to the sign-up card ' + JSON.stringify(cta.slice(0, 3)));
  await r.ctx.close(); }
await b.close();
console.log(fails ? `RESULT: FAIL (${fails})` : 'RESULT: PASS');
process.exit(fails ? 1 : 0);
