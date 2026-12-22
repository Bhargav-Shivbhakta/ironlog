// Launch checks for Training on the real door (LAUNCH A3, A6, A11), by real keys and clicks:
//   door      A3  the door opens the laptop page beside the sidebar at 1440, 1280 and 1024 (its tabs are routes: #training-progress, -history, -programme);
//                 a phone opens the widget. With DIST=<release build> the same on the built files.
//   keys      A6  Tab and Enter log a set and keep focus on a control; Enter opens the check-in, Escape closes it and focus goes back; the laptop tabs work by key
//   offline   A11 (DIST=<release build>) after one visit the door opens with the network off, a set logged offline is still there after a reload, and every
//                 file (the laptop page, its stylesheet, History, an exercise demo) came from the device
//   dark      A5  the phone widget (S, M, L at 390, and Wide at 1440) in the dark theme, in 3 looks: overlap, text size, targets, contrast
//   node tools/test/training-launch.js [door keys offline dark]          DIST=dist for offline (and for door on the built files)
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '../..'), WANT = process.argv.slice(2).length ? process.argv.slice(2) : ['door', 'keys'];
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
let down = false, bad = 0;
const check = (ok, what, d) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + what + (ok || d === undefined ? '' : ' | ' + JSON.stringify(d))); };
const serve = (root) => new Promise((ok) => { const s = http.createServer((q, r) => { if (down) return q.socket.destroy(); let f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html';
  if (!f.startsWith(root) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); r.end(fs.readFileSync(f)); }); s.listen(0, '127.0.0.1', () => ok(s)); });
const active = (p) => p.evaluate(() => { const e = document.activeElement; return e && e !== document.body ? (e.getAttribute('aria-label') || e.innerText || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 50) : ''; });
async function open(browser, base, url, width, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: opts.sw ? 'allow' : 'block' });
  await ctx.addInitScript(() => { try { localStorage.setItem('training.helpSeen', '1'); } catch {} });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
  await p.goto(base + url); await p.waitForTimeout(opts.wait || 4000);
  return { ctx, p, errs };
}
const LP = '.door-screen .lp[data-app="training"]';

async function door(browser, base, tag) {
  for (const w of [1440, 1280, 1024]) {
    const { ctx, p, errs } = await open(browser, base, 'app/training/index.html', w);
    const ok = await p.waitForSelector(LP + ' .cols', { timeout: 30000 }).then(() => true).catch(() => false);
    check(ok, `${tag} door ${w}: the laptop page is drawn`);
    if (ok) {
      const g = await p.evaluate((s) => { const lp = document.querySelector(s), r = lp.getBoundingClientRect(), side = document.querySelector('.side, .sidebar, nav[aria-label]'); const sr = side ? side.getBoundingClientRect() : { right: 0 };
        const top = document.elementFromPoint(r.left + r.width / 2, Math.min(innerHeight - 10, r.top + 60)); return { w: Math.round(r.width), left: Math.round(r.left), sideRight: Math.round(sr.right), onTop: !!(top && lp.contains(top)) }; }, LP);
      check(g.w > w * 0.55 && g.onTop, `${tag} door ${w}: full width beside the sidebar and on top`, g);
      for (const t of ['progress', 'history', 'programme', 'today']) {
        await p.evaluate((t) => { location.hash = 'training-' + t; }, t); await p.waitForTimeout(1500);
        const cur = await p.evaluate((s) => { const b = document.querySelector(s + ' [data-lp][aria-current="page"]'); return b ? b.dataset.lp : null; }, LP);
        check(cur === t, `${tag} door ${w}: #training-${t} opens that tab`, cur);
      }
      await p.locator(LP + ' [data-lp="history"]').click(); await p.waitForTimeout(1200); await p.locator(LP + ' [data-lp="programme"]').click(); await p.waitForTimeout(1200);
      await p.goBack(); await p.waitForTimeout(1800);
      const back = await p.evaluate((s) => ({ hash: location.hash, tab: (document.querySelector(s + ' [data-lp][aria-current="page"]') || {}).dataset?.lp }), LP);
      check(back.hash === '#training-history' && back.tab === 'history', `${tag} door ${w}: Back after two tabs goes to the tab before`, back);
    }
    check(!errs.length, `${tag} door ${w}: no JS errors`, errs.slice(0, 3)); await ctx.close();
  }
  const { ctx, p, errs } = await open(browser, base, 'app/training/index.html', 390);
  check(await p.waitForSelector('.widget[data-type="training"]', { timeout: 30000 }).then(() => true).catch(() => false) && !(await p.locator(LP).count()), `${tag} door 390: the phone keeps the widget`);
  check(!errs.length, `${tag} door 390: no JS errors`, errs.slice(0, 3)); await ctx.close();
}

async function keys(browser, base) {
  // laptop: the page by keys
  { const { ctx, p, errs } = await open(browser, base, 'app/training/index.html', 1440); await p.waitForSelector(LP + ' .cols', { timeout: 30000 });
    await p.focus(LP + ' [data-act="t.tick|0|0"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(1200);
    check(await p.evaluate((s) => document.querySelector(s + ' [data-act="t.tick|0|0"]').getAttribute('aria-pressed') === 'true', LP), 'keys 1440: Enter on a tick logs the set');
    let a = await active(p); check(!!a, 'keys 1440: after the redraw, focus is on a control', a);
    await p.focus(LP + ' [data-act="t.sheet|checkin"]'); await p.keyboard.press('Enter'); await p.waitForSelector('.sheet', { timeout: 6000 }).catch(() => {}); await p.waitForTimeout(600);
    check(await p.evaluate(() => !!document.activeElement.closest('.sheet')), 'keys 1440: Enter opens the check-in and focus is inside it');
    await p.keyboard.press('Escape'); await p.waitForTimeout(900); a = await active(p);
    check(/check|readiness/i.test(a), 'keys 1440: Escape closes it and focus is back on the button that opened it', a);
    await p.focus(LP + ' [data-lp="history"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(1500);
    check(await p.evaluate((s) => (document.querySelector(s + ' [data-lp][aria-current="page"]') || {}).dataset?.lp === 'history', LP), 'keys 1440: Enter on a tab opens it');
    a = await active(p); check(!!a, 'keys 1440: focus stays on the tab row', a);
    let tabs = 0, names = []; await p.focus(LP + ' [data-lp="history"]'); for (let i = 0; i < 12; i++) { await p.keyboard.press('Tab'); const n = await active(p); if (n) { tabs++; names.push(n); } }
    check(tabs === 12, 'keys 1440: Tab moves through named controls', names);
    check(!errs.length, 'keys 1440: no JS errors', errs.slice(0, 3)); await ctx.close(); }
  // phone: the widget by keys
  { const { ctx, p, errs } = await open(browser, base, 'app/training/index.html', 390); await p.waitForSelector('.widget[data-type="training"] .tick', { timeout: 40000 }).catch(() => {});
    await p.evaluate(async () => { const r = window.__today && window.__today.registry; if (r && r.upgrade) await r.upgrade('training'); }).catch(() => {}); await p.waitForTimeout(1500);
    const t = '.widget[data-type="training"] .tick[aria-pressed="false"]'; await p.locator(t).first().focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(1200);
    const a = await active(p); check(!!a, 'keys 390: Enter logs a set in the widget and focus stays on a control', a);
    check(!errs.length, 'keys 390: no JS errors', errs.slice(0, 3)); await ctx.close(); }
}

async function offline(browser) {
  const server = await serve(path.resolve(ROOT, process.env.DIST || 'dist')), base = `http://127.0.0.1:${server.address().port}/`;
  for (const w of [390, 1440]) {
    down = false;
    const { ctx, p, errs } = await open(browser, base, 'app/training/index.html', w, { sw: true });
    await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(6000);
    if (w > 700) { for (const t of ['history', 'progress', 'today']) { await p.evaluate((t) => { location.hash = 'training-' + t; }, t); await p.waitForTimeout(1500); } await p.locator(LP + ' [data-tl^="info|"]').first().click().catch(() => {}); await p.waitForTimeout(2000); await p.keyboard.press('Escape'); }
    // control: in the dev demo an ONLINE tick and reload loses the set too (memory store); the release store is tools/test/training-offline-real.js
    const tsel = w > 700 ? LP + ' [data-act="t.tick|0|0"]' : '.widget[data-type="training"] [data-act="t.tick|0|0"]';
    let ctl = 'not run';
    if (await p.locator(tsel).first().isVisible().catch(() => false)) {
      await p.locator(tsel).first().click(); await p.waitForTimeout(1200); await p.reload(); await p.waitForSelector(tsel, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(1500);
      ctl = 'online reload: ' + (await p.locator(tsel).first().getAttribute('aria-pressed').catch(() => null) === 'true' ? 'kept' : 'gone');
      if (await p.locator(tsel).first().getAttribute('aria-pressed').catch(() => null) === 'true') { await p.locator(tsel).first().click(); await p.waitForTimeout(800); }
    }
    await ctx.setOffline(true); down = true;
    const failed = []; p.on('console', (m) => { if (/Failed to fetch|dynamically imported|ERR_INTERNET|net::/i.test(m.text())) failed.push(m.text().slice(0, 160)); }); p.on('requestfailed', (q) => failed.push('request failed: ' + q.url().split('/').slice(-2).join('/')));
    await p.goto(base + 'app/training/index.html').catch(() => {}); await p.waitForTimeout(5000);
    const sel = w > 700 ? LP + ' [data-act="t.tick|0|0"]' : '.widget[data-type="training"] [data-act="t.tick|0|0"]';
    const drawn = await p.waitForSelector(sel, { timeout: 30000 }).then(() => true).catch(() => false);
    check(drawn, `offline ${w}: the door opens with the network off`);
    if (drawn) {
      await p.locator(sel).first().click(); await p.waitForTimeout(1500);
      await p.goto(base + 'app/training/index.html').catch(() => {}); await p.waitForTimeout(6000);
      const kept = await p.evaluate((w) => { const t = document.querySelector(w > 700 ? '.lp [data-act="t.tick|0|0"]' : '.widget[data-type="training"] [data-act="t.tick|0|0"]'); return t ? t.getAttribute('aria-pressed') : null; }, w);
      const mode = await p.evaluate(() => (window.HUB_CONFIG || {}).mode || 'firebase');
      // the door is the dev demo until it is released (app/config.js RELEASED): its records live in memory, so ANY reload clears them (the online
      // control above shows the same). That is not the release store: the release path is measured by tools/test/training-offline-real.js (emulator).
      if (mode === 'dev') console.log(`    INFO offline ${w}: dev demo (memory store): the set after the reload is ${kept === 'true' ? 'kept' : 'gone, as after an online reload (control: ' + ctl + ')'}; release path: training-offline-real.js`);
      else check(kept === 'true', `offline ${w}: a set logged offline is still there after a reload`, kept);
      if (w > 700) {
        await p.evaluate(() => { location.hash = 'training-history'; }); await p.waitForTimeout(2000);
        check(await p.locator(LP + ' .insp').count() > 0, 'offline 1440: History opens');
        const css = await p.evaluate(() => [...document.styleSheets].some((s) => { try { return /training-lap/.test(s.href || '') && s.cssRules.length > 0; } catch { return false; } }));
        check(css, 'offline 1440: the laptop page stylesheet is in');
        await p.evaluate(() => { location.hash = 'training-today'; }); await p.waitForTimeout(1500); await p.locator(LP + ' [data-tl^="info|"]').first().click().catch(() => {}); await p.waitForTimeout(2500);
        check(await p.locator('.sheet .trdemo').count() > 0, 'offline 1440: an exercise demo draws');
      }
    }
    check(!failed.length, `offline ${w}: every file came from the device`, failed.slice(0, 4));
    check(!errs.length, `offline ${w}: no JS errors`, errs.slice(0, 3));
    await ctx.setOffline(false); await ctx.close();
  }
  server.close();
}

async function dark() {
  const { open: openPage } = require('./lib/open'), R = require('./lib/rules'), contrast = require('./lib/contrast');
  for (const look of ['precision', 'almanac', 'daylight']) for (const [size, W] of [['S', 390], ['M', 390], ['L', 390], ['W', 1440]]) for (const larger of [false, true]) {
    const r = await openPage({ page: `app/index.html?widgets=training:${size}`, look, W, larger }), p = r.p, tag = `dark ${look} ${size} ${W}${larger ? ' +Larger' : ''}`;
    await p.waitForSelector('.widget[data-type="training"][data-state="ready"]', { timeout: 40000 }).catch(() => {});
    await p.evaluate(async () => { const g = window.__today && window.__today.registry; if (g && g.upgrade) await g.upgrade('training'); }).catch(() => {});
    await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await p.waitForTimeout(800);
    await p.locator('.widget[data-type="training"]').first().scrollIntoViewIfNeeded().catch(() => {});
    const own = (f) => f.filter((x) => !/sidebar|Weather|\[(nav|hn\.|open)\|?/i.test(x)), res = { overlap: await R.overlap(p), text13: await R.text13(p), targets: await R.targets(p), contrast: await contrast(p) };
    const f = Object.entries(res).flatMap(([k, v]) => own(v.fails || []).map((x) => k + ': ' + x)).filter((x) => !/^overlap: clipped (Today pages|Sidebar|Plan|Health|Home|TodaySearch)/.test(x));
    const bg = await p.evaluate(() => getComputedStyle(document.querySelector('.widget[data-type="training"]')).backgroundColor);
    check(!f.length, tag, f.slice(0, 6)); check(!/rgb\(2[3-5]\d, 2[3-5]\d, 2[3-5]\d\)/.test(bg), tag + ': the card is dark', bg);
    check(!r.errs.length, tag + ': no JS errors', r.errs.slice(0, 3)); await r.b.close();
  }
}

(async () => {
  if (WANT.includes('dark')) await dark();
  const server = await serve(ROOT), base = `http://127.0.0.1:${server.address().port}/`, browser = await chromium.launch();
  if (WANT.includes('door')) { await door(browser, base, 'source'); if (process.env.DIST) { const s2 = await serve(path.resolve(ROOT, process.env.DIST)); await door(browser, `http://127.0.0.1:${s2.address().port}/`, 'release'); s2.close(); } }
  if (WANT.includes('keys')) await keys(browser, base);
  if (WANT.includes('offline')) await offline(browser);
  await browser.close(); server.close(); console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
