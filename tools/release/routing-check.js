#!/usr/bin/env node
'use strict';
// Browser check (390 and 1440, Firebase stubbed by tools/test/srv.js) of the CEO's rule "a released app directly replaces the old one in
// the current Home Hub" (app/old-routing.js). The repo is served with app/config.js swapped for a copy whose RELEASED list is set here
// (the shipped file is never edited). For EVERY old app page and every way the Hub opens it, a released app must land in its new door
// and an unreleased one in its old page:
//   1. deep links: each old page opened directly (also what a home-screen icon or "Open in new tab" does), with ?profile=
//   2. the Hub's app opener (openAppFrame: tiles, Apps list, widget taps, voice) for each old page
//   3. the phone home screen's openApp(k) for every app key it knows
//   4. every link on the Hub page that points at an old app page (clicked)
// plus ?old=1 opens the old page anyway, and with nothing released nothing changes. Screens to $CI_SHOTS.
//   node tools/release/routing-check.js [--patch file]     (--patch: apply a held index.html/sw.js change to copies, never to the tree)
const fs = require('fs'), path = require('path'), os = require('os');
const srv = require('../test/srv');
const ROOT = path.join(__dirname, '..', '..');
const SHOTS = process.env.CI_SHOTS || fs.mkdtempSync(path.join(os.tmpdir(), 'routing-'));
const RELEASED = ['budget', 'training', 'today', 'schedule'];
const PATCH = (() => { const i = process.argv.indexOf('--patch'); return i > -1 ? path.resolve(process.argv[i + 1]) : null; })();

function overlayRoot(released) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'routing-root-'));
  for (const f of fs.readdirSync(ROOT)) if (!['app', 'node_modules', '.git'].includes(f) && !(PATCH && ['index.html', 'sw.js'].includes(f))) fs.symlinkSync(path.join(ROOT, f), path.join(dir, f));
  if (PATCH) { for (const f of ['index.html', 'sw.js']) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f)); require('child_process').execFileSync('patch', ['-p1', '-s', '-d', dir, '-i', PATCH]); }
  fs.mkdirSync(path.join(dir, 'app'));
  for (const f of fs.readdirSync(path.join(ROOT, 'app'))) if (f !== 'config.js') fs.symlinkSync(path.join(ROOT, 'app', f), path.join(dir, 'app', f));
  const src = fs.readFileSync(path.join(ROOT, 'app/config.js'), 'utf8'), out = src.replace(/var RELEASED = \[[^\]]*\];/, 'var RELEASED = ' + JSON.stringify(released) + ';');
  if (out === src && released.length) throw new Error('RELEASED line not found'); fs.writeFileSync(path.join(dir, 'app/config.js'), out); return dir;
}
// what each old page must become (mirrors app/old-routing.js PAGES; the check reads that table from the page itself and compares)
const DOORS = { todo: 'app/todo/', diet: 'app/diet/', schedule: 'app/schedule/', grocery: 'app/grocery/', chores: 'app/chores/', skin: 'app/skin/', budget: 'app/budget/', pledge: 'app/pledge/', training: 'app/training/', today: 'app/' };
const BASE = 'http://hub.test/';
const expect = (pages, rel, released) => { const t = pages[rel]; return released.includes(t[0]) ? BASE + DOORS[t[0]] + (t[1] ? '#/' + t[1] : '') : null; };
const settle = (p) => p.waitForTimeout(1200);

(async () => {
  const fails = [], ok = (c, m) => { if (!c) fails.push(m); console.log((c ? 'PASS ' : 'FAIL ') + m); };
  for (const width of [390, 1440]) {
    const vp = { width, height: width <= 700 ? 844 : 900 }, init = () => { try { localStorage.setItem('hub-active-profile', 'Bhargav'); } catch (e) {} };
    // nothing released: nothing changes
    const r0 = await srv({ root: overlayRoot([]), page: 'apps/budget.html?profile=Bhargav', viewport: vp, touch: width <= 700, wait: 1500, init });
    ok(r0.p.url().startsWith(BASE + 'apps/budget.html'), `${width}: nothing released: the old Budget page opens`); await r0.b.close();

    const r = await srv({ root: overlayRoot(RELEASED), page: 'index.html', viewport: vp, touch: width <= 700, wait: 3500, init }), p = r.p;
    const PAGES = await p.evaluate(() => window.HUB_ROUTING && window.HUB_ROUTING.PAGES);
    ok(!!PAGES && Object.keys(PAGES).length >= 12, `${width}: the Hub loads the routing table (${PAGES ? Object.keys(PAGES).length : 0} old pages)`);
    const hub = async () => { await p.goto(BASE + 'index.html', { waitUntil: 'commit' }); await p.waitForTimeout(3000); };
    // 1. deep links
    // the old Firebase SDK (fbstub here) marks the page it RAN on: a released app's old page must run none of its scripts
    await p.route('**/firebase-app-compat.js', async (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: "try{sessionStorage.setItem('ran:'+location.pathname,'1')}catch(e){};" + fs.readFileSync(path.join(ROOT, 'tools/test/fbstub.js'), 'utf8') }));
    for (const rel of Object.keys(PAGES)) {
      if (rel.endsWith('/')) continue;                                   // a folder address: the test server has no index fallback (GitHub Pages serves gym/index.html, checked above as gym/index.html)
      await p.goto(BASE + rel + '?profile=Bhargav', { waitUntil: 'commit' }); await settle(p);
      const want = expect(PAGES, rel, RELEASED), url = p.url();
      ok(want ? url === want : url.startsWith(BASE + rel), `${width}: open ${rel} directly -> ${want ? 'new door ' + want.replace(BASE, '') : 'old page'} (${url.replace(BASE, '')})`);
      // a released app's old page runs nothing of its own on the way out: no old Firebase SDK, no old app script is even fetched
      if (want) { const ran = await p.evaluate((x) => { try { return sessionStorage.getItem('ran:' + new URL(x, location.href).pathname); } catch (e) { return 'unknown'; } }, BASE + rel); ok(!ran, `${width}: ${rel}: none of the old page's scripts ran`); }
    }
    await p.goto(BASE + 'apps/budget.html?old=1&profile=Bhargav', { waitUntil: 'commit' }); await settle(p); ok(p.url().startsWith(BASE + 'apps/budget.html'), `${width}: ?old=1 opens the old page anyway`);
    // 2. the Hub's opener, for each old page
    for (const rel of Object.keys(PAGES)) {
      await hub(); await p.evaluate((u) => window.openAppFrame(u, 'x'), rel + '?profile=Bhargav'); await settle(p);
      const want = expect(PAGES, rel, RELEASED), url = p.url(), frame = await p.evaluate(() => { const f = document.getElementById('app-frame-iframe'); return f ? f.getAttribute('src') || '' : ''; });
      ok(want ? url === want : url.startsWith(BASE + 'index.html') && frame.indexOf(rel) > -1, `${width}: Hub opens ${rel} -> ${want ? 'new door' : 'old page in the app viewer'}`);
    }
    // 3. phone home (the phone layout's own home screen): tap every app icon
    if (width <= 700) {
      await hub(); const keys = await p.evaluate(() => [...new Set([...document.querySelectorAll('#ph .app[data-k]')].map((e) => e.dataset.k))]);
      ok(keys.length >= 8, `${width}: phone home shows ${keys.length} app icons`);
      const doorOf = (k) => ({ gym: 'training', training: 'training', calendar: 'today', clock: 'today' })[k] || k;
      for (const k of keys) {
        await hub(); const el = await p.$(`#ph .app[data-k="${k}"]`); if (!el) continue; await el.click().catch(() => {}); await settle(p);
        const url = p.url(), frame = await p.evaluate(() => { const f = document.getElementById('app-frame-iframe'); return f ? f.getAttribute('src') || '' : ''; }).catch(() => '');
        const rel = Object.keys(PAGES).find((r) => frame.indexOf(r) > -1), released = RELEASED.includes(doorOf(k));
        if (released) ok(url.startsWith(BASE + 'app/'), `${width}: phone home "${k}" (released) -> new door (${url.replace(BASE, '')})`);
        else if (rel || url.startsWith(BASE + 'index.html')) ok(url.startsWith(BASE + 'index.html') && (!rel || !RELEASED.includes(PAGES[rel][0])), `${width}: phone home "${k}" -> old page${rel ? ' ' + rel : ' / Hub view'}`);
      }
    }
    // 4. every link on the Hub to an old app page
    await hub(); const links = await p.evaluate(() => [...new Set([...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')).filter((h) => window.HUB_ROUTING.pageOf(h)))]);
    ok(links.length >= 1, `${width}: ${links.length} Hub links point at old app pages`);
    for (const h of links) {
      await hub(); const rel = await p.evaluate((x) => window.HUB_ROUTING.pageOf(x), h);
      const clicked = await p.evaluate((x) => { const a = [...document.querySelectorAll('a[href]')].find((e) => e.getAttribute('href') === x); if (!a) return false; a.click(); return true; }, h); await settle(p);
      const want = rel ? expect(PAGES, rel, RELEASED) : null, url = p.url();
      ok(clicked && (want ? url === want : url.startsWith(BASE + 'index.html')), `${width}: Hub link ${h} -> ${want ? 'new door' : 'old page'}`);
    }
    r.errs.length = 0; await hub(); await p.screenshot({ path: path.join(SHOTS, `routing-hub-${width}.png`) });
    ok(r.errs.length === 0, `${width}: no JS errors on the Hub (${r.errs.slice(0, 2).join(' | ')})`);
    await r.b.close();
  }
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL PASS', '\nshots:', SHOTS);
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
