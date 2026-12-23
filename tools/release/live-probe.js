#!/usr/bin/env node
'use strict';
// After a release (or a rollback): does the LIVE old Hub site serve what main says? (release workflow step 9; docs/RELEASE-BROWSER.md)
//   node tools/release/live-probe.js --site https://<owner>.github.io/<repo>/ [--minutes 15] [--browser]
//   node tools/release/live-probe.js --site https://<the Hosting site>/ --hosting [--minutes 5]   (the release build: deploy.yml; compareHosting)
// 1. waits until the live app/config.js has the same RELEASED list as this checkout (GitHub Pages takes a minute or two; its cache 10 min)
// 2. the live sw.js has this checkout's CACHE_NAME, the Hub page loads app/config.js and app/old-routing.js with this checkout's ?v=
// 3. every door page answers (app/<door>/ with its data-door)
// 4. --browser (Playwright): every released app's old page lands in its door, the door starts on Firebase (not the demo) with its own
//    sign-in screen and no script errors; every unreleased app's old page stays the old page. Nobody signs in: no data is read.
// Prints PASS/FAIL lines with page names only.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const { releasedOf, DOORS } = require('./release-ops');
// door -> the old page that a released door replaces (app/old-routing.js PAGES; water has no old page of its own)
const OLD_PAGE = { todo: 'apps/todo.html', diet: 'apps/diet.html', schedule: 'apps/schedule.html', grocery: 'apps/grocery.html', chores: 'apps/chores.html',
  skin: 'apps/skin.html', budget: 'apps/budget.html', pledge: 'apps/pledge.html', training: 'gym/index.html', today: 'apps/calendar.html', clock: 'apps/clock.html' };
const DOOR_PATH = (d) => (d === 'today' ? 'app/' : 'app/' + d + '/');

function expected(root = ROOT) {
  const cfg = fs.readFileSync(path.join(root, 'app/config.js'), 'utf8'), sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), hub = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const v = (/app\/config\.js\?v=([0-9A-Za-z._-]+)/.exec(hub) || [])[1] || null;
  return { released: releasedOf(cfg).sort(), cache: (/const CACHE_NAME = '([^']+)'/.exec(sw) || [])[1], configV: v, routed: /app\/old-routing\.js/.test(hub) };
}
// the HTTP checks on texts already fetched (pure: tested in release-ops.test.js)
function compare(exp, live) {
  const rows = [];
  const got = (() => { try { return releasedOf(live.config || '').sort(); } catch (e) { return null; } })();
  rows.push([JSON.stringify(got) === JSON.stringify(exp.released), 'live app/config.js RELEASED = ' + (exp.released.join(', ') || 'none')]);
  rows.push([(/const CACHE_NAME = '([^']+)'/.exec(live.sw || '') || [])[1] === exp.cache, 'live sw.js CACHE_NAME is ' + exp.cache]);
  if (exp.configV) rows.push([String(live.hub || '').includes('app/config.js?v=' + exp.configV), 'live Hub loads app/config.js?v=' + exp.configV]);
  rows.push([/app\/old-routing\.js/.test(live.hub || '') === exp.routed, exp.routed ? 'live Hub loads app/old-routing.js' : 'live Hub does not load app/old-routing.js (routing not applied)']);
  for (const d of DOORS) if (live.doors && d in live.doors) rows.push([live.doors[d].status === 200 && live.doors[d].text.includes('data-door="' + d + '"'), DOOR_PATH(d) + ' answers']);
  return rows;
}

// --hosting: the release build on Firebase Hosting (deploy.yml): no old Hub there, so its own checks instead of 1-2 (pure: tools/release/door-live.test.js)
function compareHosting(exp, live) {
  const rows = [];
  const got = (() => { try { return releasedOf(live.config || '').sort(); } catch (e) { return null; } })();
  rows.push([JSON.stringify(got) === JSON.stringify(exp.released), 'live app/config.js RELEASED = ' + (exp.released.join(', ') || 'none')]);
  rows.push([live.landing && live.landing.status === 200 && /data-lp-brand=/.test(live.landing.text), 'the landing page answers at /']);
  const h = live.appHeaders || {};
  rows.push([/frame-ancestors 'none'/.test(h['content-security-policy'] || ''), '/app/ sends CSP frame-ancestors']);
  rows.push([/max-age=\d+/.test(h['strict-transport-security'] || ''), '/app/ sends HSTS']);
  rows.push([/noindex/.test(h['x-robots-tag'] || ''), '/app/ is not indexed (X-Robots-Tag)']);
  rows.push([live.robots && /^Sitemap: https:\/\/\S+\/sitemap\.xml$/m.test(live.robots.text) && live.robots.status === 200, 'robots.txt names the sitemap']);
  rows.push([live.sitemap && live.sitemap.status === 200 && /<urlset/.test(live.sitemap.text), 'sitemap.xml answers']);
  rows.push([live.sw && live.sw.status === 200 && /const PRECACHE = \[/.test(live.sw.text), 'app/sw.js is the built worker (PRECACHE list)']);
  return rows;
}
async function hostingMain(site, minutes, ok) {
  const exp = expected();
  const get = async (u) => { try { const r = await fetch(site + u + (u.includes('?') ? '&' : '?') + 'probe=' + Date.now(), { cache: 'no-store' }); return { status: r.status, text: await r.text(), headers: Object.fromEntries(r.headers) }; } catch (_) { return { status: 0, text: '', headers: {} }; } };
  const until = Date.now() + minutes * 60000; let rows;
  for (;;) {
    const app = await get('app/');
    const live = { config: (await get('app/config.js')).text, landing: await get(''), appHeaders: app.headers, robots: await get('robots.txt'), sitemap: await get('sitemap.xml'), sw: await get('app/sw.js') };
    rows = compareHosting(exp, live); if (rows.every((r) => r[0]) || Date.now() > until) break;
    console.log('waiting for Hosting to serve this build …'); await new Promise((r) => setTimeout(r, 20000));
  }
  for (const [c, m] of rows) ok(c, m);
}
async function main(argv) {
  const get = (k, dflt) => { const i = argv.indexOf(k); return i > -1 ? argv[i + 1] : dflt; };
  let site = get('--site'); if (!site || !/^https:\/\/[^/]+\//.test(site + '/')) throw new Error('--site https://<the live Hub>/ is required');
  if (!site.endsWith('/')) site += '/';
  const minutes = Number(get('--minutes', '15')), exp = expected(), fails = [];
  const ok = (c, m) => { if (!c) fails.push(m); console.log((c ? 'PASS ' : 'FAIL ') + m); };
  if (argv.includes('--hosting')) { await hostingMain(site, minutes, ok); console.log(fails.length ? `\n${fails.length} FAILED` : '\nLIVE PROBE PASS'); return fails.length ? 1 : 0; }
  const fetchText = async (u) => { const r = await fetch(u, { cache: 'no-store', headers: { 'cache-control': 'no-cache' } }); return { status: r.status, text: r.status === 200 ? await r.text() : '' }; };
  const bust = () => '?probe=' + Date.now();
  // 1. wait for Pages
  const until = Date.now() + minutes * 60000; let live = null;
  for (;;) {
    live = { config: (await fetchText(site + 'app/config.js' + bust())).text, sw: (await fetchText(site + 'sw.js' + bust())).text, hub: (await fetchText(site + 'index.html' + bust())).text };
    const rows = compare(exp, live); if (rows.every((r) => r[0]) || Date.now() > until) break;
    console.log('waiting for GitHub Pages to serve this commit …'); await new Promise((r) => setTimeout(r, 30000));
  }
  live.doors = {}; for (const d of DOORS) live.doors[d] = await fetchText(site + DOOR_PATH(d) + bust());
  for (const [c, m] of compare(exp, live)) ok(c, m);
  // 4. in a browser
  if (argv.includes('--browser')) {
    const { chromium } = require('playwright'), browser = await chromium.launch();
    try {
      for (const width of [390, 1440]) for (const [door, page0] of Object.entries(OLD_PAGE)) {
        const ctx = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 900 }, serviceWorkers: 'block' }), page = await ctx.newPage(), errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        try {
          await page.goto(site + page0, { waitUntil: 'domcontentloaded', timeout: 30000 }); await page.waitForTimeout(2500);
          const at = page.url().replace(site, '').split(/[?#]/)[0], released = exp.released.includes(door);
          if (!released) { ok(at === page0, `${width}: ${page0} (not released) stays the old page`); continue; }
          ok(at === DOOR_PATH(door), `${width}: ${page0} lands in ${DOOR_PATH(door)}`);
          const mode = await page.waitForFunction(() => window.HUB_CONFIG && !window.HUB_CONFIG.pending && window.HUB_CONFIG.mode, null, { timeout: 20000 }).then((h) => h.jsonValue()).catch(() => '?');
          ok(mode === 'firebase', `${width}: ${DOOR_PATH(door)} starts on Firebase (mode ${mode})`);
          const signIn = await page.waitForSelector('input[type="email"], input[name="password"], .wgrid-wrap, .door-screen', { timeout: 20000 }).then(() => true).catch(() => false);
          ok(signIn, `${width}: ${DOOR_PATH(door)} shows its sign-in (or a kept screen)`);
          const bad = errors.filter((e) => !/favicon|ResizeObserver/.test(e)); ok(!bad.length, `${width}: ${DOOR_PATH(door)} has no script errors` + (bad.length ? ' (' + bad.length + ')' : ''));
        } catch (e) { ok(false, `${width}: ${page0}: ${String(e.message).split('\n')[0].slice(0, 160)}`); } finally { await ctx.close(); }
      }
    } finally { await browser.close(); }
  }
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nLIVE PROBE PASS'); return fails.length ? 1 : 0;
}
if (require.main === module) main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error('error: ' + e.message); process.exit(2); });
module.exports = { expected, compare, compareHosting, OLD_PAGE, DOOR_PATH };
