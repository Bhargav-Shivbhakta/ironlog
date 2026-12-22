// A5, dark theme: real-pixel text contrast (tools/test/lib/contrast.js) on both apps in the three looks, phone, tablet and laptop.
// node features/budget/dark-contrast-check.js [theme=dark]
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '../..'), THEME = process.argv[2] || 'dark', inpage = require('../../tools/test/lib/inpage'), contrast = require('../../tools/test/lib/contrast');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html'; if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
let fails = 0;
server.listen(0, '127.0.0.1', async () => {
  const b = await chromium.launch();
  for (const app of ['budget', 'schedule']) for (const look of ['precision', 'almanac', 'daylight']) for (const W of [390, 820, 1440]) {
    const ctx = await b.newContext({ viewport: { width: W, height: 900 }, hasTouch: W <= 700, serviceWorkers: 'block', colorScheme: THEME });
    await ctx.addInitScript((t) => { try { localStorage.setItem('hub.theme', t); } catch {} }, THEME);
    const p = await ctx.newPage(), pages = W > 700 ? (app === 'budget' ? ['today', 'subs', 'accounts'] : ['today', 'week', 'routine']) : [''];
    for (const tab of pages) {
      await p.goto(`http://127.0.0.1:${server.address().port}/app/${app}/index.html${tab ? `#${app}-${tab}` : ''}`); await p.waitForTimeout(4000);
      await p.evaluate((l) => document.documentElement.setAttribute('data-look', l), look); await p.waitForTimeout(1500); await p.evaluate(inpage);
      const r = await contrast(p), label = `${app} ${look} ${THEME} ${W} ${tab}`;
      console.log(`${r.fails.length || !r.total ? 'FAIL' : 'PASS'} ${label} (${r.total} texts)${r.fails.length ? ' ' + r.fails.slice(0, 5).join('; ') : ''}`); if (r.fails.length || !r.total) fails++;
    }
    await ctx.close();
  }
  await b.close(); server.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
});
