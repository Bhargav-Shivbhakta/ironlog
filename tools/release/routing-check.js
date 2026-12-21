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
const RELEASED = ['budget', 'training', 'today', 'schedule', 'todo', 'chores'];
const PATCH = (() => { const i = process.argv.indexOf('--patch'); return i > -1 ? path.resolve(process.argv[i + 1]) : null; })();

// The repo through symlinks, with app/config.js's RELEASED replaced and (--patch) the held live-file change applied to COPIES of exactly
// the files it touches (never to the working tree).
function overlayRoot(released) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'routing-root-'));
  const touched = PATCH ? [...fs.readFileSync(PATCH, 'utf8').matchAll(/^diff --git a\/(\S+) b\//gm)].map((m) => m[1]) : [];
  const realDirs = new Set(['app', ...touched.filter((f) => f.includes('/')).map((f) => f.split('/')[0])]);
  for (const f of fs.readdirSync(ROOT)) {
    if (['node_modules', '.git'].includes(f)) continue;
    if (realDirs.has(f)) { fs.mkdirSync(path.join(dir, f)); for (const g of fs.readdirSync(path.join(ROOT, f))) fs.symlinkSync(path.join(ROOT, f, g), path.join(dir, f, g)); continue; }
    if (touched.includes(f)) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f)); else fs.symlinkSync(path.join(ROOT, f), path.join(dir, f));
  }
  for (const f of touched) { const t = path.join(dir, f); if (fs.existsSync(path.join(ROOT, f))) { fs.rmSync(t, { force: true }); fs.copyFileSync(path.join(ROOT, f), t); } }
  if (PATCH) require('child_process').execFileSync('git', ['apply', PATCH], { cwd: dir });
  const cfg = path.join(dir, 'app/config.js'); fs.rmSync(cfg, { force: true });
  const src = fs.readFileSync(path.join(ROOT, 'app/config.js'), 'utf8'), out = src.replace(/var RELEASED = \[[^\]]*\];/, 'var RELEASED = ' + JSON.stringify(released) + ';');
  if (out === src && released.length) throw new Error('RELEASED line not found'); fs.writeFileSync(cfg, out); return dir;
}
// what each old page must become (mirrors app/old-routing.js PAGES; the check reads that table from the page itself and compares)
const DOORS = { todo: 'app/todo/', diet: 'app/diet/', schedule: 'app/schedule/', grocery: 'app/grocery/', chores: 'app/chores/', skin: 'app/skin/', budget: 'app/budget/', pledge: 'app/pledge/', training: 'app/training/', today: 'app/' };
const BASE = 'http://hub.test/';
const expect = (pages, rel, released) => { const t = pages[rel]; return released.includes(t[0]) ? BASE + DOORS[t[0]] + (t[1] ? '#/' + t[1] : '') : null; };
const settle = (p) => p.waitForTimeout(1200);

(async () => {
  const fails = [], ok = (c, m) => { if (!c) fails.push(m); console.log((c ? 'PASS ' : 'FAIL ') + m); };
  for (const width of [390, 1440]) {
    const vp = { width, height: width <= 700 ? 844 : 900 }, init = () => { try { localStorage.setItem('hub-active-profile', 'Bhargav'); } catch (e) {}
      // made-up new-app data for step 6: the signed-in stub user's household and one chore (the Hub's profile is matched by member name)
      window.__fsData = Object.assign(window.__fsData || {}, { 'users/u1': { householdId: 'h1' }, 'households/h1/members/u1': { uid: 'u1', displayName: 'Bhargav' }, 'households/h1/chores/c-test': { name: 'Test chore', freqType: 'daily', assignedTo: ['u1'], owner: null } }); };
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
    // 5. widgets: only the released apps' own widgets are hidden; every other widget and control stays exactly where it was
    const layout = () => p.evaluate(() => {
      const W = window.HUB_ROUTING.WIDGETS, R = window.HUB_RELEASE, hideT = new Set(), hideK = new Set();
      for (const id of Object.keys(W)) if (R.has(id)) { W[id][0].forEach((t) => hideT.add(t)); W[id][1].forEach((k) => hideK.add(k)); }
      const vis = (e) => getComputedStyle(e).visibility !== 'hidden' && e.getClientRects().length > 0;
      const widgets = [...document.querySelectorAll('.widget-card[data-widget-type], .w[data-wk]')].map((e) => ({ k: e.dataset.widgetType || e.dataset.wk, phone: !!e.dataset.wk, shown: vis(e), want: !(e.dataset.widgetType ? hideT.has(e.dataset.widgetType) : hideK.has(e.dataset.wk)) }));
      const boxes = {}; [...document.querySelectorAll('button, a[href], input, select, textarea, .widget-card, .w[data-wk]')].forEach((e, i) => { const r = e.getBoundingClientRect(); boxes[(e.id || e.dataset.widgetType || e.dataset.wk || e.tagName) + '#' + i] = [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(','); });
      return { widgets, boxes };
    });
    await hub(); const now = await layout();
    const shownWrong = now.widgets.filter((x) => x.shown !== x.want && (x.want === false || x.shown === false && x.want)).filter((x) => !(x.want && !x.shown && !x.phone && false));
    ok(now.widgets.filter((x) => !x.want).every((x) => !x.shown), `${width}: released apps' widgets are hidden (${now.widgets.filter((x) => !x.want).map((x) => x.k).join(',') || 'none drawn'})`);
    const r0b = await srv({ root: overlayRoot([]), page: 'index.html', viewport: vp, touch: width <= 700, wait: 3500, init }); await r0b.p.waitForTimeout(500);
    const base = await r0b.p.evaluate(() => { const vis = (e) => getComputedStyle(e).visibility !== 'hidden' && e.getClientRects().length > 0; const boxes = {}; [...document.querySelectorAll('button, a[href], input, select, textarea, .widget-card, .w[data-wk]')].forEach((e, i) => { const r = e.getBoundingClientRect(); boxes[(e.id || e.dataset.widgetType || e.dataset.wk || e.tagName) + '#' + i] = [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(','); }); return { boxes, shown: [...document.querySelectorAll('.widget-card[data-widget-type], .w[data-wk]')].filter(vis).map((e) => e.dataset.widgetType || e.dataset.wk) }; });
    await r0b.b.close();
    const moved = Object.keys(base.boxes).filter((k) => now.boxes[k] !== base.boxes[k]);
    ok(moved.length === 0, `${width}: nothing else moved (${Object.keys(base.boxes).length} controls and widgets compared${moved.length ? '; moved: ' + moved.slice(0, 4).join(' | ') : ''})`);
    const keptHidden = now.widgets.filter((x) => x.want && !x.shown && base.shown.includes(x.k));
    ok(keptHidden.length === 0, `${width}: every unreleased app's widget still shows (${now.widgets.filter((x) => x.want && x.shown).length} shown)`);
    void shownWrong;
    // 6. the Hub's quick ways of adding write into the NEW apps of released To-Do and Chores (app/old-writes.js), never the old documents
    const writes = async (fn) => { await hub(); await p.evaluate(() => { window.__fsLog.length = 0; }); await p.evaluate(fn); await p.waitForTimeout(1500); return p.evaluate(() => window.__fsLog.filter((x) => x.startsWith('W '))); };
    let wr = await writes(() => window.voiceAddTask('Routing check task'));
    ok(wr.some((x) => /^W users\/u1\/tasks\//.test(x)) && !wr.some((x) => /todo-profiles|todo-shared/.test(x)), `${width}: voice "add task" -> the new To-Do (${wr.length} writes)`);
    wr = await writes(() => { window.openQuickAdd(); document.getElementById('qa-title').value = 'Quick add check'; document.getElementById('quick-add-form').requestSubmit(); });
    ok(wr.some((x) => /^W users\/u1\/tasks\//.test(x)) && !wr.some((x) => /todo-profiles|todo-shared/.test(x)), `${width}: Quick add -> the new To-Do`);
    wr = await writes(() => window.voiceCompleteChore('Test chore'));
    ok(wr.some((x) => /^W households\/h1\/choreLog\//.test(x)) && wr.some((x) => /^W households\/h1\/chores\/c-test/.test(x)) && !wr.some((x) => /apps\/chores\/data/.test(x)), `${width}: voice "complete chore" -> the new Chores`);
    // 7. Ctrl / Cmd-click on a released app's link opens a new tab, which lands in the new door
    await hub(); const bh = await p.evaluate(() => { const a = [...document.querySelectorAll('a[href]')].find((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && b.top >= 0 && b.bottom <= innerHeight && getComputedStyle(e).visibility !== 'hidden' && window.HUB_ROUTING.target(e.getAttribute('href')); }); if (!a) return null; a.id = a.id || 'rc-released-link'; return '#' + a.id; });
    if (bh) { const [np] = await Promise.all([r.ctx.waitForEvent('page', { timeout: 8000 }).catch(() => null), p.click(bh, { modifiers: [process.platform === 'darwin' ? 'Meta' : 'Control'] }).catch(() => {})]);
      if (np) await np.waitForTimeout(2500); ok(!!np && np.url().startsWith(BASE + 'app/') && p.url().startsWith(BASE + 'index.html'), `${width}: Ctrl-click opens a new tab in the new door (${np ? np.url().replace(BASE, '') : 'no tab'}); the Hub stays`); if (np) await np.close(); } else ok(width <= 700, `${width}: a released app's link is on screen for the Ctrl-click check`);
    r.errs.length = 0; await hub(); await p.screenshot({ path: path.join(SHOTS, `routing-hub-${width}.png`) });
    ok(r.errs.length === 0, `${width}: no JS errors on the Hub (${r.errs.slice(0, 2).join(' | ')})`);
    await r.b.close();
  }
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL PASS', '\nshots:', SHOTS);
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
