#!/usr/bin/env node
// The release build, offline after one visit: Today's later stylesheets are on the device and a tap on the weather asks the network for no file.
//   DIST=dist node tools/test/offline-today.js          exit 1 on any FAIL (default DIST: dist, as tools/release/build.js writes it)
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const root = path.resolve(__dirname, '../..'), dist = path.resolve(root, process.env.DIST || 'dist');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
let bad = 0, down = false; const say = (ok, m, d) => { if (!ok) bad++; console.log((ok ? 'PASS  ' : 'FAIL  ') + m + (ok || !d ? '' : ' | ' + JSON.stringify(d))); };
(async () => {
  const kept = fs.readFileSync(path.join(dist, 'app/sw.js'), 'utf8'), css = fs.readdirSync(path.join(root, 'features/today')).filter((f) => f.endsWith('.css')).map((f) => 'assets/' + f);
  say(css.every((f) => kept.includes(`"${f}"`)), 'every Today stylesheet is in the precache list', css.filter((f) => !kept.includes(`"${f}"`)));
  const s = http.createServer((q, r) => { if (down) return q.socket.destroy(); let f = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html';
    if (!f.startsWith(dist) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  const b = await chromium.launch();
  for (const width of [390, 1440]) {
    const ctx = await b.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'allow' }), p = await ctx.newPage(), errs = [], failed = [];
    p.on('pageerror', (e) => errs.push(e.message.slice(0, 140))); p.on('requestfailed', (q) => { if (down && q.url().includes('127.0.0.1') && !/sw\.js/.test(q.url())) failed.push(new URL(q.url()).pathname); });
    down = false; await p.goto(`http://127.0.0.1:${s.address().port}/app/index.html`); await p.waitForTimeout(5000);
    await p.evaluate(() => Promise.race([navigator.serviceWorker.ready, new Promise((ok) => setTimeout(ok, 60000))])); await p.reload(); await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60000 }); await p.waitForTimeout(4000);
    await ctx.setOffline(true); down = true; await p.reload(); await p.waitForTimeout(5000);
    const tapped = await p.evaluate(() => { const e = [...document.querySelectorAll('[data-act="weather.open"]')].find((x) => x.getClientRects().length); if (e) e.click(); return !!e; }); await p.waitForTimeout(3000);
    say(tapped, `the weather button is there offline (${width})`);
    say(!failed.length, `no file asked from the network offline, weather tap included (${width})`, [...new Set(failed)].slice(0, 5));
    say(!errs.length, `no JS errors offline (${width})`, errs.slice(0, 2));
    await ctx.close();
  }
  await b.close(); s.close(); process.exit(bad ? 1 : 0);
})();
