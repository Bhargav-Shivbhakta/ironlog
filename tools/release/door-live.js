#!/usr/bin/env node
'use strict';
// door-probe against a LIVE site (post-deploy and post-release smoke test; .github/workflows/deploy.yml and release.yml):
//   node tools/release/door-probe.js --live https://<site>/ [--browser] [--minutes 5] [--github-pages]
// Nobody signs in and no data is read. Checks, by page name only (the logs are public):
//   1. every door page answers 200 with its data-door (app/, app/<door>/), the help centre and a legal page answer
//   2. an address that does not exist answers 404 with our 404 page; the app's offline page is there (the service worker keeps it)
//   3. --browser (Playwright, 390 and 1440): every door starts (released doors on Firebase, others the demo) to its sign-in or its screen,
//      with no script errors
// Exit 1 on any failure (the workflow then opens an issue). The emulator mode of door-probe.js is unchanged.
const { DOORS } = require('./release-ops');
const PATH = (d) => (d === 'today' ? 'app/' : 'app/' + d + '/');
const MISSING = 'this-page-does-not-exist-' + 'probe/';

// the HTTP checks on what was fetched (pure: tools/release/door-live.test.js)
//   pagesHost: the old Hub on GitHub Pages, which answers a missing address with GitHub's own 404 page (only Hosting serves site/404.html)
function compare(pages, { pagesHost = false } = {}) {
  const rows = [];
  for (const d of DOORS) { const p = pages[PATH(d)] || {}; rows.push([p.status === 200 && String(p.text).includes(`data-door="${d}"`), `${PATH(d)} answers with its door`]); }
  for (const f of ['app/help/index.html', 'app/legal/privacy.html', 'app/offline.html']) { const p = pages[f] || {}; rows.push([p.status === 200 && /<html/.test(p.text || ''), `${f} answers`]); }
  const nf = pages[MISSING] || {}; rows.push([nf.status === 404 && (pagesHost || /data-error="404"/.test(nf.text || '')), pagesHost ? 'a missing address answers 404' : 'a missing address answers 404 with the 404 page']);
  return rows;
}

async function main(argv) {
  const get = (k, d) => { const i = argv.indexOf(k); return i > -1 ? argv[i + 1] : d; };
  let site = get('--live'); if (!site || !/^https?:\/\/[^/]+/.test(site)) throw new Error('--live https://<the site>/ is required'); if (!site.endsWith('/')) site += '/';
  const minutes = Number(get('--minutes', '5')), fails = [];
  const ok = (c, m) => { if (!c) fails.push(m); console.log((c ? 'PASS ' : 'FAIL ') + m); };
  const fetchText = async (u) => { try { const r = await fetch(u, { cache: 'no-store', redirect: 'follow' }); return { status: r.status, text: await r.text() }; } catch (e) { return { status: 0, text: '' }; } };
  const wanted = [...DOORS.map(PATH), 'app/help/index.html', 'app/legal/privacy.html', 'app/offline.html', MISSING];
  // a fresh deploy can take a minute to answer everywhere: retry the HTTP part until it passes or the time is up
  const until = Date.now() + minutes * 60000; let rows;
  for (;;) {
    const pages = {}; for (const p of wanted) pages[p] = await fetchText(site + p + '?probe=' + Date.now());
    rows = compare(pages, { pagesHost: argv.includes('--github-pages') }); if (rows.every((r) => r[0]) || Date.now() > until) break;
    console.log('waiting for the site to answer …'); await new Promise((r) => setTimeout(r, 20000));
  }
  for (const [c, m] of rows) ok(c, m);
  if (argv.includes('--browser')) {
    const { chromium } = require('playwright'), browser = await chromium.launch();
    try {
      for (const width of [390, 1440]) for (const d of DOORS) {
        const ctx = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 900 }, serviceWorkers: 'block' }), page = await ctx.newPage(), errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        try {
          await page.goto(site + PATH(d), { waitUntil: 'domcontentloaded', timeout: 30000 });
          const mode = await page.waitForFunction(() => window.HUB_CONFIG && !window.HUB_CONFIG.pending && window.HUB_CONFIG.mode, null, { timeout: 20000 }).then((h) => h.jsonValue()).catch(() => '?');
          ok(mode === 'firebase' || mode === 'dev', `${width}: ${PATH(d)} starts (${mode})`);
          const shown = await page.waitForSelector('input[type="email"], input[name="password"], .wgrid-wrap, .door-screen, .widget', { timeout: 20000 }).then(() => true).catch(() => false);
          ok(shown, `${width}: ${PATH(d)} shows its sign-in or its screen`);
          await page.waitForTimeout(800);
          const bad = errors.filter((e) => !/favicon|ResizeObserver/.test(e)); ok(!bad.length, `${width}: ${PATH(d)} has no script errors` + (bad.length ? ` (${bad.length})` : ''));
        } catch (e) { ok(false, `${width}: ${PATH(d)}: ${String(e.message).split('\n')[0].slice(0, 160)}`); } finally { await ctx.close(); }
      }
    } finally { await browser.close(); }
  }
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nDOOR PROBE (LIVE) PASS'); return fails.length ? 1 : 0;
}
module.exports = { compare, main, PATH, MISSING };
