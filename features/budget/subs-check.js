// Subscriptions in the dev app, phone and laptop: import a made-up history, confirm what is found, Undo, add one, cancel it through the steps, the lower-bill script,
// old-style routes, no clipping or small buttons, no JS errors.   node features/budget/subs-check.js
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '../..'), OUT = process.env.CI_SHOTS || '/tmp/subs';
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html'; if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const ago = (months, day = 3) => { const d = new Date(); d.setUTCDate(day); d.setUTCMonth(d.getUTCMonth() - months); return d.toISOString().slice(0, 10); };
const csv = ['Date,Description,Amount', ...[3, 2, 1, 0].map((k) => `${ago(k)},NETFLIX.COM 88,-15.49`), ...[3, 2, 1, 0].map((k, i) => `${ago(k, 5)},Spotify,-${i === 3 ? '11.99' : '10.99'}`), ...[2, 1, 0].map((k) => `${ago(k, 7)},Apple Music,-10.99`)].join('\n');
server.listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch();
  for (const [w, scheme, large] of [[390, 'light'], [390, 'dark', true], [1024, 'light', true], [1440, 'light'], [1440, 'dark']]) {
    const lap = w > 700, tag = `${w} ${scheme}${large ? ' larger' : ''}`;
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, hasTouch: !lap, colorScheme: scheme, serviceWorkers: 'block' });
    await ctx.addInitScript(([t, l]) => { try { localStorage.setItem('hub.theme', t); if (l) localStorage.setItem('hub.textSize', 'large'); } catch {} }, [scheme, !!large]);
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
    const act = async (a) => { const l = p.locator(`[data-act="${a}"]`).filter({ visible: true }).last(); await l.click({ timeout: 4000 }); await p.waitForTimeout(900); };
    const box = () => p.evaluate((l) => { const e = l ? document.querySelector('.pa') : [...document.querySelectorAll('[role=dialog]')].pop(); return e ? e.innerText : ''; }, lap);
    const closeAll = async () => { for (let i = 0; i < 4; i++) { if (!(await p.locator('[role=dialog]').count())) break; await p.keyboard.press('Escape'); await p.waitForTimeout(500); } };
    const subs = async () => { await closeAll(); if (lap) { await p.evaluate(() => { location.hash = '#budget-subs'; }); await p.waitForSelector('.pa[data-page="subs"] [data-subs="total"]'); await p.waitForTimeout(500); if (await p.locator('.pa [data-act="b.suback"]').count()) await act('b.suback'); }
      else { await act('b.menu'); await act('b.sec|repeats'); await p.waitForSelector('[data-subs="total"]'); } };
    const shot = async (name) => {
      const bad = await p.evaluate(([l, min]) => { const d = l ? document.querySelector('.pa') : [...document.querySelectorAll('[role=dialog]')].pop(); if (!d) return ['nothing open'];
        const out = [...d.querySelectorAll('button,a.b,a.btn,input,select')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && !e.closest('.chips--scroll,.tabs,.scroll') && (r.height < min - 0.5 || r.right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 2 && e.tagName === 'BUTTON'); }).map((e) => (e.dataset.act || e.dataset.bind || e.textContent).slice(0, 30) + ' ' + Math.round(e.getBoundingClientRect().height));
        if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page scrolls sideways'); return out; }, [lap, lap ? 24 : 36]);
      ok(!bad.length, `${tag}: ${name} fits ${bad.slice(0, 5).join('; ')}`);
      fs.mkdirSync(OUT, { recursive: true }); await p.screenshot({ path: `${OUT}/subs-${name}-${w}-${scheme}.png`, fullPage: lap }); };
    try {
      await p.goto(`http://127.0.0.1:${server.address().port}/app/budget/index.html`);
      await p.waitForSelector(lap ? '.pa' : '.widget[data-type="budget"][data-state="ready"]', { timeout: 30000 }); await p.waitForTimeout(3000);
      if (lap) await act('b.lpmore'); else await act('b.menu');
      await act('b.import'); await p.fill('[data-bind="imptext"]', csv); await p.waitForTimeout(1200); await act('b.impgo'); await closeAll();
      await subs(); let t = await box(); ok(/Found \(/i.test(t) && /Netflix/.test(t) && /Apple Music/.test(t) && /price went up/i.test(t), `${tag}: the imported history is found, with the price rise`); await shot('found');
      for (const k of ['personal:netflix', 'personal:spotify', 'personal:apple-music']) await act(`b.suyes|${k}`);
      t = await box(); ok(/a year on \d+ subscription/.test(t), `${tag}: yearly total shown`); ok(/2 music services/.test(t), `${tag}: two music services are pointed out`);
      const count = () => box().then((x) => +((/on (\d+) subscription/.exec(x) || [])[1] || 0));
      const before = await count(); await act('b.susort|next'); 
      await act('b.suadd'); await p.fill(`[data-bind="${lap ? 'lp.' : ''}sub.name"]`, 'Fit Club'); await p.fill(`[data-bind="${lap ? 'lp.' : ''}sub.amount"]`, '29'); await act('b.sunew');
      ok((await count()) === before + 1, `${tag}: adding one raises the count`);
      await p.getByRole('button', { name: 'Undo' }).last().click(); await p.waitForTimeout(1200); ok((await count()) === before, `${tag}: Undo takes it off again`);
      await shot('list');
      await p.locator('[data-act^="b.suopen|"]').filter({ visible: true, hasText: 'Netflix' }).last().click(); await p.waitForTimeout(900); await shot('one');
      await p.locator('[data-act^="b.suused|"]').filter({ visible: true }).last().click(); await p.waitForTimeout(900); ok(/Marked as used/.test(await box()), `${tag}: "I use it" is kept`);
      await p.locator('[data-act^="b.suguide|"]').filter({ visible: true }).last().click(); await p.waitForTimeout(900); t = await box();
      ok(/Membership/.test(t) && /Please cancel my Netflix subscription/.test(t) && (await p.locator('a[href="https://netflix.com/cancelplan"]').count()) > 0, `${tag}: cancel steps, link and letter`); await shot('cancel');
      await p.locator('[data-act^="b.sucancelled|"]').filter({ visible: true }).last().click(); await p.waitForTimeout(1200); ok(/asks whether the cancel worked/.test(await box()), `${tag}: the check is set for the next date`);
      await act('b.suback'); await act('b.sulow'); await p.fill(`[data-bind="${lap ? 'lp.' : ''}sub.price"]`, '$70'); await p.waitForTimeout(500); ok(/I pay \$70/.test(await box()), `${tag}: the script uses what was typed`); await shot('lower');
    } catch (e) { ok(false, `${tag}: ${e.message.split('\n').slice(0, 6).join(' / ')}`); }
    ok(!errs.length, `${tag}: no JS errors ${errs.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }
  // a partner who lets me only look: the page offers no change and nothing fails
  { const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('hub.switchPerson', '1'); localStorage.setItem('hub.viewAs', 'sam'); } catch {} });
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
    await p.goto(`http://127.0.0.1:${server.address().port}/app/budget/index.html?partneredit=0#budget-subs`); await p.waitForSelector('.pa', { timeout: 30000 }); await p.waitForTimeout(3000);
    await p.evaluate(() => { location.hash = '#budget-subs'; }); await p.waitForTimeout(1500);
    const bad = await p.evaluate(() => [...document.querySelectorAll('.pa [data-act],.pa input,.pa textarea')].filter((e) => e.getBoundingClientRect().width > 1 && !e.readOnly && !e.disabled && (e.matches('input,textarea') || /^b\.(su(yes|no|used|cancelled|worked|still|start|del|save|new|add|phone)\b|rfound|rno|pause|new\b|import)/.test(e.dataset.act))).map((e) => e.dataset.act || e.tagName));
    ok((await p.locator('.pa[data-page="subs"]').count()) === 1 && !bad.length && !errs.length, `view-only: the subscriptions page offers no change ${bad.slice(0, 5).join(', ')} ${errs.slice(0, 2).join(' | ')}`);
    await ctx.close(); }
  await browser.close(); server.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
});
