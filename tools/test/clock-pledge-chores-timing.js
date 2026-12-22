// A10 on the release build, 4x CPU: time until the app's screen is ready (cold, then warm) and the longest task, at 390 and 1440.
//   node tools/release/build.js && node tools/test/clock-pledge-chores-timing.js          (prints numbers; the network is not slowed)
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '../../dist');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
(async () => {
  const server = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html'; if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
  await new Promise((k) => server.listen(0, '127.0.0.1', k)); const base = `http://127.0.0.1:${server.address().port}/`, browser = await chromium.launch();
  for (const app of ['clock', 'pledge', 'chores']) for (const width of [390, 1440]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } }), p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await p.addInitScript(() => { window.__long = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true }); });
    const ready = async () => { const t0 = Date.now(); await p.goto(base + `app/${app}/index.html`); await p.waitForSelector('.widget[data-state="ready"], .lp .lp-body, .pc-shell', { timeout: 60000 }).catch(() => {}); return Date.now() - t0; };
    const cold = await ready(); await p.waitForTimeout(3000); const openTasks = await p.evaluate(() => window.__long.splice(0));
    const warm = await ready(); await p.waitForTimeout(3000); await p.evaluate(() => window.__long.splice(0));
    const tab = p.locator(width > 700 ? '.lp [data-lp]' : '[data-app-tab], [role="tab"]').locator('visible=true').nth(1); let tapTasks = [];
    if (await tab.count()) { await tab.click().catch(() => {}); await p.waitForTimeout(1500); tapTasks = await p.evaluate(() => window.__long.splice(0)); }
    console.log(`${app} ${width}: cold ${cold} ms, warm ${warm} ms, longest task on open ${Math.max(0, ...openTasks)} ms, on a tab tap ${Math.max(0, ...tapTasks)} ms`);
    await ctx.close();
  }
  await browser.close(); server.close();
})();
