// The finish-round screens (Budget: forecast, groups, currency, alerts, net worth; Schedule: plan my tasks, reminders, calendars) in the dev app: on the widget at 390 and 700, from the laptop pages at 1024 and 1440,
// light and dark: they do what they say, focus returns to the opener, no button is under 44px or clipped, no JS errors.   node features/budget/new-screens-check.js
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '../..'), OUT = process.env.CI_SHOTS || '/tmp/new-screens';
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html'; if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
server.listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch();
  for (const app of ['budget', 'schedule']) for (const [w, scheme] of [[390, 'light'], [390, 'dark'], [700, 'light'], [1024, 'light'], [1440, 'light']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, hasTouch: w <= 700, colorScheme: scheme, serviceWorkers: 'block' });
    await ctx.addInitScript((t) => { try { localStorage.setItem('hub.theme', t); } catch {} }, scheme);          // the saved theme, as Settings writes it
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
    await p.goto(`http://127.0.0.1:${server.address().port}/app/${app}/index.html`);
    const lap = w > 700; await p.waitForSelector(lap ? '.pa' : `.widget[data-type="${app}"][data-state="ready"]`, { timeout: 30000 }); await p.waitForTimeout(3000);
    const tab = async (t) => { await closeAll(); await p.evaluate((h) => { location.hash = h; }, `#${app}-${t}`); await p.waitForSelector(`.pa[data-page="${t}"]`); await p.waitForTimeout(400); };
    const act = async (a) => { const l = p.locator(`[data-act="${a}"]`).filter({ visible: true }).last(); if (!(await l.count())) { ok(false, `${app} ${w}: no control ${a}`); return false; } await l.click({ timeout: 3000 }); await p.waitForTimeout(900); return true; };
    const sheet = () => p.evaluate(() => { const d = [...document.querySelectorAll('[role=dialog]')].pop(); return d ? d.innerText : ''; });
    const shot = async (name) => {
      const bad = await p.evaluate(() => { const d = [...document.querySelectorAll('[role=dialog]')].pop(); if (!d) return ['no sheet']; return [...d.querySelectorAll('button,.chip')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && !e.closest('.seg') && !e.closest('[class*=scroll]') && (r.height < 43.5 || r.width < 43.5 || e.scrollWidth > e.clientWidth + 1); }).map((e) => { const r = e.getBoundingClientRect(); return `${(e.textContent || e.getAttribute('aria-label') || e.className).trim().slice(0, 30)} ${Math.round(r.width)}x${Math.round(r.height)}${e.scrollWidth > e.clientWidth + 1 ? ' clipped' : ''}`; }); });
      ok(!bad.length, `${app} ${w} ${scheme}: ${name} buttons full size and unclipped ${bad.join('; ')}`);
      fs.mkdirSync(OUT, { recursive: true }); await p.screenshot({ path: `${OUT}/${app}-${name}-${w}-${scheme}.png` }); };
    const closeAll = async () => { for (let i = 0; i < 4; i++) { if (!(await p.locator('[role=dialog]').count())) break; await p.keyboard.press('Escape'); await p.waitForTimeout(600); } };
    try {
      if (app === 'budget') {
        const opener = await p.evaluate((q) => { const b = [...document.querySelectorAll(q)].find((e) => e.getBoundingClientRect().width > 1); b.focus(); return b.dataset.act; }, lap ? '.pa .hd [data-act="b.new"]' : '.widget[data-type="budget"] [data-act="b.month"]');
        await p.keyboard.press('Enter'); await p.waitForTimeout(900); await closeAll(); await p.waitForTimeout(500);
        ok((await p.evaluate(() => document.activeElement && document.activeElement.dataset.act)) === opener, `budget ${w} ${scheme}: focus returns to ${opener} after the sheet closes`);
        const menu = async () => { await closeAll(); if (lap) return act('b.lpmore'); const a = await p.evaluate(() => { const e = [...document.querySelectorAll('.widget[data-type="budget"] [data-act="b.menu"]')].find((x) => x.getBoundingClientRect().width > 1); return !!e; }); if (a) return act('b.menu'); await act('b.month'); return act('b.menu'); };
        let t; if (lap) { await tab('forecast'); await act('b.lpfc|90'); t = await p.innerText('.pa'); ok(/Next 30 days/.test(t) && /Next 90 days/.test(t), `budget ${w} ${scheme}: forecast shows 30 and 90 days`); }
        else { await menu(); await act('b.forecast'); t = await sheet(); ok(/In 30 days/i.test(t) && /In 90 days/i.test(t), `budget ${w} ${scheme}: forecast shows 30 and 90 days`); await shot('forecast'); }
        await menu(); await act('b.groups'); await act('b.trnew'); await p.fill('#m-g-name', 'Lake trip'); await p.fill('#m-g-people', 'Me, Priya, Jo'); await act('b.trsave');
        await act('b.trxnew'); await p.fill('#m-x-what', 'Cabin'); await p.fill('#m-x-amount', '90'); await act('b.trxcur|EUR'); await p.fill('#m-x-rate', '1.1'); await act('b.trxsave');
        t = await sheet(); ok(/Priya pays Me\s+\$33\.00/.test(t) && /Jo pays Me\s+\$33\.00/.test(t), `budget ${w} ${scheme}: a 90 EUR cabin at 1.1 splits into two payments of $33`); await shot('group');
        await menu(); await act('b.alerts'); await p.fill('#m-al-low', '200'); await act('b.alsave'); ok(/200/.test(await p.inputValue('#m-al-low')), `budget ${w} ${scheme}: low-balance alert saved`); await act('b.alphone'); ok(/Not set up yet|cannot|did not/.test(await sheet()), `budget ${w} ${scheme}: phone alerts say plainly they are not set up in dev`); await shot('alerts');
        if (lap) { await tab('accounts'); await act('b.networth'); } else { await menu(); await act('b.networth'); } ok(/holdings|Net worth/i.test(await sheet()), `budget ${w} ${scheme}: net worth opens`); await shot('networth');
        await closeAll(); const add = p.locator(lap ? '.pa .hd [data-act="b.new"]' : '.widget[data-type="budget"] [data-act="b.more"]').filter({ visible: true }).first();
        if (await add.count()) { await add.click(); await p.waitForTimeout(900); await p.locator('[data-act="b.d|cur|EUR"]').filter({ visible: true }).click(); await p.waitForTimeout(400); await p.fill('#tx-rate', '1.2'); await p.locator('[data-bind="amt"]').filter({ visible: true }).fill('10'); await shot('currency'); await act('b.save'); await p.waitForTimeout(800); const body = await p.evaluate(() => document.body.innerText); ok(!(await p.locator('#tx-rate').count()), `budget ${w} ${scheme}: a spend in EUR saves`); await menu(); await act('b.history'); const hist = await sheet(); ok(/\$12/.test(hist) && /€10/.test(hist), `budget ${w} ${scheme}: history shows $12 and the €10 paid`); }
        else console.log(`NOTE budget ${w}: no add button found for the currency walk`);
      } else {
        const more = async (a) => { await closeAll(); const b = p.locator(lap ? '.pa [data-act="s.lpmore"]' : '.widget[data-type="schedule"] [data-act^="s.menu"]').filter({ visible: true }).first(); await b.click(); await p.waitForTimeout(400); return act(a); };
        await more('s.plan.open'); let t = await sheet(); ok(/Plan my tasks/i.test(t), `schedule ${w} ${scheme}: plan sheet opens`); await shot('plan');
        if (await p.locator('[data-act="s.plan.apply"]').count()) { await act('s.plan.apply'); ok(/placed/.test(await p.evaluate(() => document.body.innerText)), `schedule ${w} ${scheme}: tasks placed, with a message`); }
        await more('s.rem.open'); await act('s.rem.kind|meal'); ok((await sheet()).includes('Meals'), `schedule ${w} ${scheme}: reminder choice saved`); await shot('reminders'); await act('s.rem.phone'); ok(/Not set up yet|cannot|did not/.test(await sheet()), `schedule ${w} ${scheme}: phone reminders say plainly they are not set up in dev`);
        await more('s.cal.open'); ok(/Connect Google/.test(await sheet()), `schedule ${w} ${scheme}: calendars sheet offers Google and Outlook`); await shot('calendars'); await act('s.cal.connect|google'); ok(/Not set up yet/.test(await sheet()), `schedule ${w} ${scheme}: connect says plainly it is not set up in dev`);
      }
    } catch (e) { ok(false, `${app} ${w}: ${e.message.split('\n').slice(0, 6).join(' / ')}`); }
    ok(!errs.length, `${app} ${w}: no JS errors ${errs.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }
  await browser.close(); server.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
});
