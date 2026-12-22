#!/usr/bin/env node
/* app/index.html preloads Today-only code only when Today is the screen being opened. This proves the other routes never ask for it.
     NODE_PATH=$(npm root -g) node tools/perf/routecheck.js <dist>
   For #notes and #calendar at 390 and 1440: none of those files may be requested, at load or after a few seconds. For Today: all must be. Exit 1 otherwise. */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2] || 'dist'), STUB = fs.readFileSync(path.resolve(__dirname, '../test/fbstub.js'), 'utf8'), MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const m = /document\.write\((".*?")\)<\/script>/.exec(fs.readFileSync(path.join(ROOT, 'app/index.html'), 'utf8')); if (!m) { console.error('no conditional preload in app/index.html'); process.exit(2); }
const late = [...JSON.parse(m[1]).matchAll(/href="([^"]+)"/g)].map((x) => new URL(x[1], 'http://hub.test/app/index.html').pathname);
(async () => {
  const b = await chromium.launch(); let fails = 0;
  for (const width of [390, 1440]) for (const route of ['today', 'notes', 'calendar']) {
    const ctx = await b.newContext({ viewport: { width, height: width < 700 ? 844 : 900 }, hasTouch: width < 700, isMobile: width < 700, serviceWorkers: 'block' }), asked = [], errs = [];
    await ctx.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.host !== 'hub.test') return r.fulfill({ status: 200, contentType: 'text/css', body: /app-compat/.test(u.href) ? STUB : '' });
      asked.push(u.pathname); const f = path.join(ROOT, u.pathname); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, contentType: MIME[path.extname(f)] || 'text/plain', body: fs.readFileSync(f) }); });
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://hub.test/app/index.html?seed=0' + (route === 'today' ? '' : '#' + route)); await p.waitForSelector('#app-root[data-ready]', { timeout: 60000 }); await p.waitForTimeout(6000);
    const got = late.filter((f) => asked.includes(f)), ok = !errs.length && (route === 'today' ? got.length === late.length : !got.length); if (!ok) fails++;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${route} ${width}: ${got.length}/${late.length} Today-only files asked for ${got.join(' ')} ${errs.slice(0, 2).join(' | ')}`); await ctx.close();
  }
  await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
