#!/usr/bin/env node
// Launch checks for Today's settings screens (the settings rows and sheets, Insights, the Photos widget), by real keys and clicks.
//   A4  #settings and #insights open from a fresh load; Back walks Insights -> Settings -> Today
//   A6  every control has a name; Enter opens a row, Escape closes it, focus stays on a control
//   A9  looking at a partner who only lets me view: none of these screens writes anything
//   A11 (with DIST=<release build>) they open offline after one visit
//   node tools/test/today-settings-launch.js [back keys view offline]        (offline needs DIST=dist)
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '../..'), WANT = process.argv.slice(2).length ? process.argv.slice(2) : ['back', 'keys', 'view'];
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
let down = false, bad = 0;
const check = (ok, what, d) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + what + (ok || d === undefined ? '' : ' | ' + JSON.stringify(d))); };
const serve = (root) => new Promise((ok) => { const s = http.createServer((q, r) => { if (down) return q.socket.destroy(); let f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : b); }); }); s.listen(0, '127.0.0.1', () => ok(s)); });
const ROWS = ['set.account', 'set.about', 'set.ai'];
async function open(browser, url, width, { sw = false, viewing = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: sw ? 'allow' : 'block' });
  if (viewing) await ctx.addInitScript(() => { try { localStorage.setItem('hub.switchPerson', '1'); localStorage.setItem('hub.viewAs', 'sam'); } catch { /* blocked */ } });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
  await p.goto(url); await p.waitForSelector('#shell', { timeout: 40000 }); await p.waitForTimeout(2500);
  return { ctx, p, errs };
}
const hash = async (p, h, wait) => { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForSelector(wait, { timeout: 20000 }); await p.waitForTimeout(700); };
const sheets = (p) => p.locator('[role=dialog]:visible').count();
const unnamed = (p) => p.evaluate(() => [...document.querySelectorAll('.shell button, .shell a[href], .shell input, .shell select, [role=dialog] button, [role=dialog] a[href], [role=dialog] input, [role=dialog] select')]
  .filter((e) => e.getClientRects().length && !e.disabled && !((e.getAttribute('aria-label') || e.getAttribute('title') || e.innerText || '').trim() || (e.labels && [...e.labels].some((l) => l.innerText.trim() || l.getAttribute('aria-label'))) || e.getAttribute('aria-labelledby')))
  .map((e) => e.outerHTML.slice(0, 90)));
const active = (p) => p.evaluate(() => { const e = document.activeElement; return e && e !== document.body ? (e.getAttribute('aria-label') || e.innerText || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 40) : ''; });
const here = (p) => p.evaluate(() => location.hash.slice(1));

async function back(browser, base) {
  for (const w of [390, 1440]) {
    for (const [h, sel] of [['insights', '.ins .list'], ['settings', '[data-act="set.about"]']]) {
      const { ctx, p, errs } = await open(browser, base + 'app/index.html#' + h, w);
      check(await p.locator(sel).first().waitFor({ timeout: 20000 }).then(() => true, () => false), `A4 ${w}: #${h} opens from a fresh load`);
      check(!errs.length, `A4 ${w}: #${h} no JS errors`, errs.slice(0, 2)); await ctx.close();
    }
    const { ctx, p } = await open(browser, base + 'app/index.html', w);
    await hash(p, 'settings', '[data-act="set.insights"]'); await p.locator('[data-act="set.insights"]').first().click(); await p.waitForSelector('.ins .list', { timeout: 20000 });
    await p.goBack(); await p.waitForTimeout(1500); check((await here(p)) === 'settings', `A4 ${w}: Back from Insights goes to Settings`, await here(p));
    await p.goBack(); await p.waitForTimeout(1500); check(['', 'today'].includes(await here(p)), `A4 ${w}: Back from Settings goes to Today`, await here(p));
    await hash(p, 'settings', '[data-act="set.about"]'); await p.locator('[data-act="set.about"]').first().click(); await p.waitForTimeout(900);
    await p.goBack(); await p.waitForTimeout(1200); check(!(await sheets(p)) && (await here(p)) === 'settings', `A4 ${w}: Back closes a settings sheet and stays on Settings`, { sheets: await sheets(p), at: await here(p) });
    await ctx.close();
  }
}
async function keys(browser, base) {
  for (const w of [390, 1440]) {
    const { ctx, p, errs } = await open(browser, base + 'app/index.html', w);
    await hash(p, 'settings', '[data-act="set.about"]');
    check(!(await unnamed(p)).length, `A6 ${w}: every control on Settings has a name`, (await unnamed(p)).slice(0, 3));
    for (const act of [...ROWS, 'set.insights']) {
      const row = p.locator(`[data-act="${act}"]`).locator('visible=true').first();
      if (!(await row.count())) { check(false, `A6 ${w}: ${act} is there`); continue; }
      await row.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(1200);
      if (act === 'set.insights') break;
      const opened = await sheets(p); check(opened > 0, `A6 ${w}: Enter opens ${act}`);
      const n = await unnamed(p); check(!n.length, `A6 ${w}: every control in ${act} has a name`, n.slice(0, 3));
      check(await p.evaluate(() => !!document.activeElement?.closest('[role=dialog]')), `A6 ${w}: focus moves into ${act}`, await active(p));
      await p.keyboard.press('Escape'); await p.waitForTimeout(900);
      check(!(await sheets(p)), `A6 ${w}: Escape closes ${act}`); check(!!(await active(p)), `A6 ${w}: focus is back on a control after ${act}`);
    }
    await p.waitForSelector('.ins .list', { timeout: 20000 }); await p.waitForTimeout(1000);
    const n = await unnamed(p); check(!n.length, `A6 ${w}: every control on Insights has a name`, n.slice(0, 3));
    for (const sel of ['input[data-act^="ins.mod|"]:not([disabled])', '.ins-d:not([disabled])', '[data-act="ins.refresh"]']) {
      const el = p.locator(sel).first(); await el.focus(); await p.keyboard.press(sel.startsWith('input') ? 'Space' : 'Enter'); await p.waitForTimeout(1500);
      check(!!(await active(p)), `A6 ${w}: focus stays on a control after ${sel.split(':')[0]}`);
    }
    check(!errs.length, `A6 ${w}: no JS errors`, errs.slice(0, 2)); await ctx.close();
  }
}
const spy = (p) => p.evaluate(() => { const s = window.__hub && window.__hub.store; if (!s) return false; window.__writes = []; for (const k of ['create', 'update', 'softDelete', 'hardDelete', 'restore', 'increment', 'batch']) { const f = s[k]; if (!f) continue; s[k] = async (...a) => { const r = await f(...a); window.__writes.push(k + ' ' + (k === 'create' ? a[0] : a[0]?.kind)); return r; }; } return true; });
async function view(browser, base) {
  for (const w of [390, 1440]) {
    const { ctx, p, errs } = await open(browser, base + 'app/index.html?partneredit=0&widgets=photos:L,insights:M', w, { viewing: true });
    check(await spy(p), `A9 ${w}: writes are counted`);
    check(!(await p.locator('[data-ph-add], [data-ph-act="remove"], [data-ph-act="edit"], [data-ph-act="fav"]').count()), `A9 ${w}: no photo add, change or remove on their Today`);
    await hash(p, 'insights', '.ins');
    await p.waitForTimeout(2500);
    const toggles = p.locator('input[data-act^="ins.mod|"]:not([disabled])'), n = await toggles.count();
    if (n) await toggles.first().click({ timeout: 3000 }).catch(() => {});
    await p.waitForTimeout(1200);
    const wrote = await p.evaluate(() => window.__writes || []);
    check(!wrote.length, `A9 ${w}: Insights writes nothing while looking at them (${n} switches offered)`, wrote);
    check(!errs.length, `A9 ${w}: no JS errors`, errs.slice(0, 2)); await ctx.close();
  }
}
async function offline(browser) {
  const server = await serve(path.resolve(ROOT, process.env.DIST || 'dist')), base = `http://127.0.0.1:${server.address().port}/`;
  for (const w of [390, 1440]) {
    down = false;
    const { ctx, p, errs } = await open(browser, base + 'app/index.html', w, { sw: true });
    await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(8000);
    await ctx.setOffline(true); down = true;
    const failed = []; p.on('console', (m) => { if (/Failed to fetch|dynamically imported/i.test(m.text())) failed.push(m.text().slice(0, 160)); });
    await p.reload().catch(() => {}); await p.waitForSelector('#shell', { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(2000);
    await hash(p, 'settings', '[data-act="set.about"]').then(() => check(true, `A11 ${w}: Settings opens offline`), () => check(false, `A11 ${w}: Settings opens offline`));
    for (const act of ROWS) {
      await p.locator(`[data-act="${act}"]`).locator('visible=true').first().click({ timeout: 8000 }).catch(() => {}); await p.waitForTimeout(1800);
      check((await sheets(p)) > 0, `A11 ${w}: ${act} opens offline`); await p.keyboard.press('Escape'); await p.waitForTimeout(700);
    }
    await hash(p, 'insights', '.ins .list').then(() => check(true, `A11 ${w}: Insights opens offline`), () => check(false, `A11 ${w}: Insights opens offline`));
    check(!failed.length, `A11 ${w}: every file came from the device`, failed.slice(0, 3)); check(!errs.length, `A11 ${w}: no JS errors`, errs.slice(0, 2));
    await ctx.setOffline(false); await ctx.close();
  }
  server.close();
}
(async () => {
  const server = await serve(ROOT), base = `http://127.0.0.1:${server.address().port}/`, browser = await chromium.launch();
  for (const [name, run] of [['back', back], ['keys', keys], ['view', view], ['offline', offline]]) if (WANT.includes(name)) await run(browser, base).catch((e) => check(false, name + ' did not finish', e.message.split('\n')[0]));
  await browser.close(); server.close(); console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
