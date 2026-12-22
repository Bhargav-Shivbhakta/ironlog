#!/usr/bin/env node
/* A cold load WITH the service worker, as a real phone gets it: profile.js answers requests inside the browser on a plain-http name, so no worker ever
   installs and its offline download never competes with the page. Here a real server on 127.0.0.1 (gzip, max-age 600 like GitHub Pages, 150 ms RTT,
   1.6 Mbps shared by everything) lets app/sw.js install. HTTP/2 over TLS, as the real host: on HTTP/1.1 six connections queue the app's files and every time is wrong. CPU 4x.
     NODE_PATH=$(npm root -g) node tools/perf/swcold.js [--root dist] [--only today,notes,training] [--runs 3] [--vp phone]
   Per door, cold: app frame (first contentful paint), ready, every widget or screen in view drawn, KB fetched by then, and the KB fetched in the first 25 s
   (the worker's download included). Warm: the second visit, ready and drawn. */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), zlib = require('zlib'), http2 = require('http2'), os = require('os'), { execFileSync } = require('child_process');
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const ROOT = path.resolve(arg('root', path.resolve(__dirname, '../..'))), RUNS = +arg('runs', 3), ONLY = arg('only', 'today,notes,training').split(','), VPS = arg('vp', 'phone').split(',');
const STUB = fs.readFileSync(path.resolve(__dirname, '../test/fbstub.js'), 'utf8'), MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const ROUTE = ['notes', 'calendar'], url = (d) => (d === 'today' || ROUTE.includes(d) ? 'app/index.html' : `app/${d}/index.html`) + '?seed=0' + (ROUTE.includes(d) ? '#' + d : '');
let free = 0, log = [], cache = new Map();
const pem = fs.mkdtempSync(path.join(os.tmpdir(), 'sw-pem-'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=localhost', '-keyout', pem + '/k', '-out', pem + '/c'], { stdio: 'ignore' });
const server = http2.createSecureServer({ key: fs.readFileSync(pem + '/k'), cert: fs.readFileSync(pem + '/c'), allowHTTP1: true }, async (q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const file = path.join(ROOT, path.normalize(p)), isFile = file.startsWith(ROOT + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile();
  if (!cache.has(file) && isFile) { const raw = fs.readFileSync(file), type = MIME[path.extname(file)] || 'application/octet-stream', zip = !/png|woff2|octet/.test(type); cache.set(file, { type, zip, body: zip ? zlib.gzipSync(raw, { level: 6 }) : raw }); }
  const f = isFile ? cache.get(file) : null, size = f ? f.body.length : 0, now = Date.now(); free = Math.max(now, free) + size / 200; log.push({ at: now, size });
  await new Promise((ok) => setTimeout(ok, 150 + free - now));
  if (!f) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': f.type, 'cache-control': 'max-age=600', ...(f.zip ? { 'content-encoding': 'gzip' } : {}) }); r.end(f.body);
});
const INIT = () => { window.__m = {}; const t = () => Math.round(performance.now());
  new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.name === 'first-contentful-paint') window.__m.frame = Math.round(e.startTime); })).observe({ type: 'paint', buffered: true });
  let v; Object.defineProperty(window, '__today', { configurable: true, get: () => v, set: (x) => { v = x; window.__m.ready = t(); } });
  const drawn = () => { const root = document.getElementById('app-root'); if (window.__m.ready && root && root.hasAttribute('data-ready') && ![...root.querySelectorAll('.widget[data-state="loading"]')].some((w) => { const r = w.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width > 0; }) && (!document.documentElement.dataset.appDoor || root.querySelector('.door-screen :not(:empty), .widget'))) window.__m.drawn = t(); else setTimeout(drawn, 100); }; setTimeout(drawn, 100); };
const sec = (n) => (n == null ? '-' : (n / 1000).toFixed(2)), med = (a) => { a = a.filter((x) => x != null).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; };
(async () => {
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); const base = 'https://localhost:' + server.address().port + '/', b = await chromium.launch({ args: ['--ignore-certificate-errors'] }), rows = [];
  for (const vp of VPS) for (const door of ONLY) {
    const got = [];
    for (let i = 0; i < RUNS; i++) {
      const ctx = await b.newContext(vp === 'phone' ? { ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { ignoreHTTPSErrors: true, viewport: { width: 1440, height: 900 } });
      await ctx.addInitScript(INIT); await ctx.route(/^https:\/\/(?!localhost)/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: /app-compat/.test(r.request().url()) ? STUB : '' }));
      const visit = async (wait) => { const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); const t0 = Date.now(); log = []; free = 0;
        await p.goto(base + url(door), { timeout: 90000 }).catch(() => {}); for (let k = 0; k < 600 && !(await p.evaluate(() => window.__m.drawn).catch(() => 0)); k++) await p.waitForTimeout(100);
        const m = await p.evaluate(() => window.__m); const kbBy = (ms) => Math.round(log.filter((x) => x.at - t0 <= ms).reduce((s, x) => s + x.size, 0) / 1024); m.kbDrawn = m.drawn ? kbBy(m.drawn) : null;
        if (wait) { await p.waitForTimeout(Math.max(0, wait - (Date.now() - t0))); m.kb25 = kbBy(wait); m.sw = await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return r ? (r.active ? 'active' : 'installing') : 'none'; }).catch(() => '?'); }
        await p.close(); return m; };
      const cold = await visit(25000), warm = await visit(0); got.push({ cold, warm }); await ctx.close();
    }
    const c = (k) => med(got.map((x) => x.cold[k])), w = (k) => med(got.map((x) => x.warm[k]));
    rows.push(`| ${door} | ${vp} | ${sec(c('frame'))} | ${sec(c('ready'))} | ${sec(c('drawn'))} | ${c('kbDrawn')} | ${c('kb25')} | ${got[0].cold.sw} | ${sec(w('ready'))} | ${sec(w('drawn'))} |`); console.log(rows[rows.length - 1]);
  }
  await b.close(); server.close();
  console.log(`\nWith the service worker, slow 4G, 4x CPU, median of ${RUNS}\n| Door | View | Frame s | Ready s | Drawn s | KB gz by drawn | KB gz in 25 s | Worker | Warm ready s | Warm drawn s |\n|---|---|--:|--:|--:|--:|--:|---|--:|--:|\n${rows.join('\n')}`);
})().catch((e) => { console.error(e); process.exit(1); });
