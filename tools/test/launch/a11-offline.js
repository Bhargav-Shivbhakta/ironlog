#!/usr/bin/env node
// A11 "Offline", the opening part: the release build (DIST, default: built to /tmp/lc-dist with --lenient) served over real HTTP so the
// service worker installs; after one online visit the browser goes offline, the door reloads and draws, the app's main control works,
// no request fails and there are no JS errors. Sync after reconnecting needs the Firestore emulator: MANUAL row A11b in the report.
// The taps are the app's OWN controls (apps.js roots(), never the shell's side nav, bar, search or weather). --shell instead taps the shell's
// controls on Today (weather, search, profile, the nav rows, Ctrl ,): the separate "shell offline" row.
//   node tools/test/launch/a11-offline.js <app> [--shell]          exit 1 on any FAIL
const http = require('http'), fs = require('fs'), path = require('path'), { spawnSync } = require('child_process'), { chromium } = require('playwright'), A = require('./apps');
const app = process.argv[2], SH = process.argv.includes('--shell'); if (!A.APPS.includes(app)) { console.log('usage: a11-offline.js <app>'); process.exit(2); }
let bad = 0, down = false; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.mjs': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
(async () => {
  let dist = process.env.DIST;
  if (!dist) { dist = '/tmp/lc-dist'; if (!fs.existsSync(dist + '/app/index.html')) { const r = spawnSync('node', ['tools/release/build.js', '--lenient', '--out', dist], { cwd: A.ROOT, encoding: 'utf8', maxBuffer: 64 << 20 }); console.log('build: ' + ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-2).join(' | ')); } }
  dist = path.resolve(A.ROOT, dist);
  say(fs.existsSync(dist + '/app/index.html'), `${app}: the release build has app/index.html`);
  const s = http.createServer((q, r) => { if (down) return q.socket.destroy(); let f = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html'; if (!f.startsWith(dist) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); r.end(fs.readFileSync(f)); });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok)); const base = `http://127.0.0.1:${s.address().port}/`;
  const b = await chromium.launch();
  for (const w of [390, 1440]) {
    const tag = ` (${app}, ${w})`, ctx = await b.newContext({ viewport: { width: w, height: 900 }, serviceWorkers: 'allow', hasTouch: w <= 700 });
    const p = await ctx.newPage(), errs = [], failed = [];
    p.on('pageerror', (e) => errs.push(e.message.slice(0, 140))); p.on('requestfailed', (q) => { if (down && !/sw\.js/.test(q.url())) failed.push(new URL(q.url()).pathname); });
    try {
      down = false; await p.goto(base + (SH ? 'app/index.html' : A.door(app))); await p.waitForTimeout(6000);
      const sw = await p.evaluate(async () => { if (!navigator.serviceWorker) return 'none'; const r = await Promise.race([navigator.serviceWorker.ready.then(() => 'ready'), new Promise((ok) => setTimeout(() => ok('timeout'), 15000))]); return r; });
      await p.reload(); await p.waitForTimeout(4000);
      say(sw === 'ready' && await p.evaluate(() => !!navigator.serviceWorker.controller), `the service worker controls the page after one visit${tag}` + (sw !== 'ready' ? ' | ' + sw : ''));
      await ctx.setOffline(true); down = true; await p.reload().catch((e) => failed.push('reload: ' + e.message.split('\n')[0])); await p.waitForTimeout(6000);
      const drawn = await p.evaluate(() => ({ text: (document.body && document.body.innerText || '').trim().length, acts: document.querySelectorAll('[data-act]').length }));
      say(drawn.text > 40 && drawn.acts > 2, `the door draws offline${tag}`, drawn); if (!(drawn.text > 40 && drawn.acts > 2)) console.log('  ' + JSON.stringify(drawn));
      // up to 4 different controls: the app's own (inside its roots, outside the shell), or with --shell the shell's own
      const pick = () => p.evaluate(([roots, shell, shellAct, sh, done]) => { const re = new RegExp(shellAct);
        return [...document.querySelectorAll('[data-act]')].filter((x) => x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden' && !done.includes(x.dataset.act))
          .filter((x) => (sh ? x.closest(shell) || /^(weather\.|hn\.)/.test(x.dataset.act) : x.closest(roots) && !x.closest(shell) && !re.test(x.dataset.act))).map((x) => x.dataset.act)[0] || ''; },
        [A.roots(app), A.SHELL, A.SHELL_ACT.source, SH, tapped]);
      const tapped = [];
      for (let n = 0; n < 4; n++) {
        const act = await pick(); if (!act) break; tapped.push(act); const before = failed.length;
        await p.evaluate((a) => { const e = [...document.querySelectorAll('[data-act]')].find((x) => x.dataset.act === a); e && e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); }, act); await p.waitForTimeout(1500);
        if (failed.length > before) console.log(`  after ${act}: ` + [...new Set(failed.slice(before))].slice(0, 4).join(' '));
        await p.keyboard.press('Escape'); await p.waitForTimeout(500);
      }
      if (SH && w > 700) { const before = failed.length; await p.keyboard.press('Control+Comma'); await p.waitForTimeout(1500); tapped.push('Ctrl ,'); if (failed.length > before) console.log('  after Ctrl ,: ' + [...new Set(failed.slice(before))].join(' ')); await p.keyboard.press('Escape'); await p.waitForTimeout(500); }
      say(tapped.length > 0, `${SH ? 'shell' : app + "'s own"} controls found to tap offline: ${tapped.join(', ') || 'none'}${tag}`);
      say(!failed.length, `every file came from the device offline${tapped.length ? ', after taps on ' + tapped.join(', ') : ''}${tag}` + (failed.length ? ' | ' + [...new Set(failed)].slice(0, 4).join(' ') : ''));
      say(!errs.length, `no JS errors offline${tag}` + (errs.length ? ' | ' + errs.slice(0, 2).join(' | ') : ''));
      if (process.env.CI_SHOTS) await p.screenshot({ path: path.join(process.env.CI_SHOTS, `${SH ? 'shell' : app}-offline-${w}.png`) });
    } catch (e) { say(false, 'harness: ' + e.message.split('\n')[0] + tag); }
    await ctx.close();
  }
  await b.close(); s.close();
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
