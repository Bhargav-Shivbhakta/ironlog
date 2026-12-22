#!/usr/bin/env node
// A4: Back closes the open sheet first and stays on the page (core/ui/sheet.js), on Settings, Clock and Pledge, at 390 and 1440.
// Also: a sheet closed by its own Close leaves no dead Back press; a sheet left open while the page changes does not trap Back.
//   node tools/test/sheet-back.js
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '../..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
let bad = 0;
const check = (ok, what, d) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + what + (ok || d === undefined ? '' : ' | ' + JSON.stringify(d))); };
const serve = () => new Promise((ok) => { const s = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : b); }); }); s.listen(0, '127.0.0.1', () => ok(s)); });
const CASES = [['settings', '[data-act="set.about"]'], ['clock', '[data-act="ck.al.new"], [data-act="ck.sheet|world"]'], ['pledge', '[data-act="p.new"]']];
const at = (p) => p.evaluate(() => location.hash);
const sheets = (p) => p.locator('[role=dialog]:visible').count();
const settle = (p) => p.waitForTimeout(1000);

(async () => {
  const server = await serve(), base = `http://127.0.0.1:${server.address().port}/`, browser = await chromium.launch();
  for (const [app, opener] of CASES) for (const w of [390, 1440]) {
    const tag = `${app} ${w}`, ctx = await browser.newContext({ viewport: { width: w, height: 900 }, serviceWorkers: 'block' }), p = await ctx.newPage(), errs = [];
    p.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
    try {
      await p.goto(base + 'app/index.html'); await p.waitForSelector('#shell', { timeout: 40000 }); await p.waitForTimeout(2000);
      await p.evaluate((a) => { location.hash = a; }, app);
      const open = async () => { await p.locator(opener).locator('visible=true').first().click({ timeout: 30000 }); await p.locator('[role=dialog]:visible').first().waitFor(); await settle(p); };
      await open(); const here = await at(p);
      await p.goBack(); await settle(p); check(!(await sheets(p)) && (await at(p)) === here, `${tag}: Back closes the sheet and stays`, { sheets: await sheets(p), at: await at(p) });
      await p.goBack(); await settle(p); check((await at(p)) !== here, `${tag}: the next Back leaves the page`, await at(p));
      await p.goForward(); await settle(p);
      await p.evaluate((a) => { location.hash = a; }, app); await settle(p);
      await open(); await p.keyboard.press('Escape'); await settle(p); check(!(await sheets(p)) && (await at(p)) === here, `${tag}: Escape closes and stays`, await at(p));
      await open(); await p.locator('[role=dialog] [data-act="sheet.close"]').first().click(); await settle(p);
      await p.goBack(); await settle(p); check((await at(p)) !== here, `${tag}: after Close, one Back leaves the page`, await at(p));
      // the page changes under an open sheet: Back closes the sheet, and Back still gets home
      await p.evaluate((a) => { location.hash = a; }, app); await settle(p); await open();
      await p.evaluate(() => { location.hash = 'apps'; }); await settle(p);
      for (let i = 0; i < 3 && ((await sheets(p)) || (await at(p)) === '#apps'); i++) { await p.goBack(); await settle(p); }
      check(!(await sheets(p)) && (await at(p)) !== '#apps', `${tag}: a page change under a sheet does not trap Back`, { sheets: await sheets(p), at: await at(p) });
      if (app === 'settings') {          // one sheet replaced by another at once (AI help -> its consent screen): the new one stays, and Back closes it
        await p.evaluate((a) => { location.hash = a; }, app); await settle(p);
        await p.locator('[data-act="set.ai"]').locator('visible=true').first().click(); await p.locator('[role=dialog] [data-act="ai.switch"]').click(); await settle(p);
        check((await p.locator('[data-act="ai.yes"]:visible').count()) === 1, `${tag}: the sheet that replaces one stays open`);
        await p.goBack(); await settle(p); check(!(await sheets(p)) && (await at(p)) === here, `${tag}: Back closes the replacing sheet and stays`, { sheets: await sheets(p), at: await at(p) });
      }
      if (app === 'settings') {          // a page change right after a close is not undone by the close (same tick, and a moment later; other document and hash)
        for (const [name, wait] of [['at once', 0], ['30 ms later', 30]]) for (const kind of ['document', 'hash']) {
          await p.goto('about:blank'); await p.goto(base + 'app/index.html#settings'); await p.waitForSelector('#shell'); await p.waitForTimeout(1500); await open();
          await p.evaluate(([kind, wait]) => { document.querySelector('[role=dialog] [data-act="sheet.close"]').click();
            const go = () => { if (kind === 'hash') location.hash = 'apps'; else location.href = new URL('index.html?moved=1#apps', location.href).href; }; if (wait) setTimeout(go, wait); else go(); }, [kind, wait]);
          await p.waitForTimeout(3000); const u = p.url(); check(u.endsWith('#apps') && (kind === 'hash' || u.includes('moved=1')), `${tag}: ${kind} change ${name} after Close happens`, u);
          await p.goBack(); await settle(p); check(p.url().endsWith('#settings'), `${tag}: Back from there returns to Settings (${kind}, ${name})`, p.url());
        }
      }
      check(!errs.length, `${tag}: no JS errors`, errs.slice(0, 2));
    } catch (e) { check(false, `${tag}: did not finish`, e.message.split('\n')[0]); }
    await ctx.close();
  }
  // Chores' routed pages: their own Back button (router.back() from doors/door.js) goes back in history, or to Chores when opened by a deep link
  for (const w of [390, 1440]) {
    const tag = `chores page ${w}`, ctx = await browser.newContext({ viewport: { width: w, height: 900 }, serviceWorkers: 'block' }), p = await ctx.newPage(), errs = [];
    p.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
    const pages = () => p.locator('.c-page:visible').count(), tap = async () => { await p.locator('.c-page [data-act="c.page.close"]').click(); await settle(p); };
    try {
      await p.goto(base + 'app/index.html#chores-history'); await p.locator('.c-page').first().waitFor({ timeout: 40000 }); await settle(p);
      await tap(); check(!(await pages()) && (await at(p)) === '#chores', `${tag}: deep link, the page's Back goes to Chores`, { pages: await pages(), at: await at(p) });
      await p.evaluate(() => { location.hash = 'today'; }); await settle(p); await p.evaluate(() => { location.hash = 'chores-people'; }); await p.locator('.c-page').first().waitFor(); await settle(p);
      await tap(); check(!(await pages()) && (await at(p)) === '#today', `${tag}: the page's Back goes back in history`, { pages: await pages(), at: await at(p) });
      check(!errs.length, `${tag}: no JS errors`, errs.slice(0, 2));
    } catch (e) { check(false, `${tag}: did not finish`, e.message.split('\n')[0]); }
    await ctx.close();
  }
  await browser.close(); server.close(); console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
