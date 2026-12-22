// The Budget and Schedule laptop pages (design/laptop-pages-a.html): every tab at 1440, and at 1440 / 1280 / 1024 with Larger text, light and dark.
// Checks: the page is drawn, nothing wider than the screen, every control at least 24px (a pointer's target), the things that open do open, a view-only
// partner is offered no change, no JS errors. Screenshots go to $CI_SHOTS (or /tmp/laptop-a).   node features/budget/laptop-check.js
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '../..'), SHOTS = process.env.CI_SHOTS || '/tmp/laptop-a';
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const serve = () => new Promise((ok) => { const s = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }); s.listen(0, '127.0.0.1', () => ok(s)); });
const APPS = { budget: ['today', 'overview', 'tx', 'bills', 'accounts', 'invest', 'income', 'debt', 'shared', 'forecast', 'tax'], schedule: ['today', 'week', 'routine', 'insights'] };
const fails = [], bad = (m) => { fails.push(m); console.log('  FAIL ' + m); };

const measure = (p) => p.evaluate(() => {
  const shown = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  return { wide: document.documentElement.scrollWidth - innerWidth,
    cut: [...document.querySelectorAll('.pa *')].filter((e) => shown(e) && e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('.scroll')).map((e) => e.tagName + '.' + e.className).slice(0, 4),
    small: [...document.querySelectorAll('.pa button,.pa a[href],.pa input,.pa select')].filter((e) => shown(e) && (e.getBoundingClientRect().height < 24 || e.getBoundingClientRect().width < 24)).map((e) => e.dataset.act || e.textContent.slice(0, 20)).slice(0, 4),
    titles: [...document.querySelectorAll('h1')].filter(shown).length };
});
async function open(browser, base, app, { w, scheme, large, query = '' }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, colorScheme: scheme, serviceWorkers: 'block' });
  // the saved Appearance choices, as Settings writes them (doors/look-boot.js puts them on the page)
  await ctx.addInitScript(([t, l]) => { try { localStorage.setItem('hub.theme', t); if (l) localStorage.setItem('hub.textSize', 'large'); } catch {} }, [scheme, !!large]);
  if (query) await ctx.addInitScript(() => { try { localStorage.setItem('hub.switchPerson', '1'); localStorage.setItem('hub.viewAs', 'sam'); } catch {} });
  await ctx.route(/^https:\/\//, (r) => r.abort());
  const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await p.goto(`${base}/app/${app}/index.html${query}`); await p.waitForSelector('.pa', { timeout: 30000 });
  const go = async (tab) => { await p.evaluate((h) => { location.hash = h; }, `#${app}-${tab}`); await p.waitForSelector(`.pa[data-page="${tab}"]`, { timeout: 10000 }); await p.waitForTimeout(500); };
  return { ctx, p, errs, go };
}
(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const server = await serve(), browser = await chromium.launch(), base = `http://127.0.0.1:${server.address().port}`;
  for (const [app, tabs] of Object.entries(APPS)) for (const c of [{ w: 1440, scheme: 'light' }, { w: 1440, scheme: 'dark' }, { w: 1440, scheme: 'light', large: true }, { w: 1280, scheme: 'dark', large: true }, { w: 1280, scheme: 'light', large: true }, { w: 1024, scheme: 'light', large: true }, { w: 1024, scheme: 'dark', large: true }, { w: 820, scheme: 'light', large: true }]) {
    const tag = `${app} ${c.w} ${c.scheme}${c.large ? ' larger' : ''}`; console.log(tag);
    try {
      const { ctx, p, errs, go } = await open(browser, base, app, c);
      for (const tab of tabs) {
        await go(tab); const r = await measure(p);
        const look = await p.evaluate(() => ({ lum: getComputedStyle(document.querySelector('.pa')).color.match(/\d+/g).slice(0, 3).reduce((a, x) => a + +x, 0) / 3, large: document.documentElement.dataset.textSize === 'large' }));
        if ((look.lum > 128) !== (c.scheme === 'dark')) bad(`${tag} ${tab}: not drawn in ${c.scheme}`);
        if (look.large !== !!c.large) bad(`${tag} ${tab}: Larger text is not on as asked`);
        if (r.wide > 0 || r.cut.length) bad(`${tag} ${tab}: wider than the screen (${r.wide}) ${r.cut}`);
        if (r.small.length) bad(`${tag} ${tab}: small controls ${r.small}`);
        if (r.titles !== 1) bad(`${tag} ${tab}: ${r.titles} page titles`);
        await p.screenshot({ path: `${SHOTS}/${app}-${tab}-${c.w}-${c.scheme}${c.large ? '-larger' : ''}.png`, fullPage: true });
      }
      if (errs.length) bad(`${tag} JS errors: ${errs.slice(0, 3).join(' | ')}`);
      await ctx.close();
    } catch (e) { bad(`${tag}: ${e.message.slice(0, 200)}`); }
  }
  // the things that open
  const shot = async (p, n) => { await p.waitForTimeout(900); await p.screenshot({ path: `${SHOTS}/${n}.png` }); };
  const step = async (name, fn) => { try { await fn(); console.log('  ok ' + name); } catch (e) { bad(name + ': ' + e.message.slice(0, 200)); } };
  const esc = async (p) => { await p.keyboard.press('Escape'); await p.waitForTimeout(600); };
  {
    const { ctx, p, errs, go } = await open(browser, base, 'budget', { w: 1440, scheme: 'light' });
    const sheet = () => p.waitForSelector('.sheet', { timeout: 6000 });
    await step('budget: add expense opens and focus returns', async () => { await go('today'); await p.click('.pa .hd [data-act="b.new"]'); await sheet(); await shot(p, 'budget-add'); await esc(p); if (!(await p.evaluate(() => document.activeElement && document.activeElement.dataset.act === 'b.new'))) throw new Error('focus did not return'); });
    await step('budget: More menu', async () => { await p.click('[data-act="b.lpmore"]'); await p.waitForSelector('.pa .pop'); await shot(p, 'budget-more'); await esc(p); if (await p.$('.pa .pop')) throw new Error('did not close'); });
    await step('budget: a transaction opens beside the list', async () => { await go('tx'); await p.click('.pa [data-act^="b.lpopen|"]'); await p.waitForSelector('.pa .insp'); await shot(p, 'budget-detail'); });
    await step('budget: search keeps its focus', async () => { await p.fill('.pa [data-bind="lp.q"]', ''); await p.type('.pa [data-bind="lp.q"]', 'cof'); await p.waitForTimeout(400); const v = await p.evaluate(() => [document.activeElement.value, document.querySelectorAll('.pa tbody tr:not(.grp)').length]); if (v[0] !== 'cof' || v[1] < 1) throw new Error(JSON.stringify(v)); });
    await step('budget: 90 days', async () => { await go('forecast'); await p.click('[data-act="b.lpfc|90"]'); await p.waitForSelector('[data-act="b.lpfc|90"][aria-checked="true"]'); await p.fill('.pa [data-bind="lp.amt"]', '600'); await p.waitForTimeout(400); if (!/600|fits|takes/i.test(await p.textContent('[data-afford]'))) throw new Error('no answer'); await shot(p, 'budget-forecast-90'); });
    await step('budget: category and repeat forms open', async () => { await go('overview'); await p.click('.pa [data-act^="b.lprow|categories"]'); await sheet(); await shot(p, 'budget-category'); await esc(p); await go('bills'); await p.click('.pa [data-act^="b.lprow|recurring"]'); await sheet(); await shot(p, 'budget-repeat'); await esc(p); });
    await step('budget: bank and recap open', async () => { await go('accounts'); await p.click('.pa [data-act="b.sec|bank"]'); await sheet(); await shot(p, 'budget-bank'); await esc(p); await p.click('[data-act="b.lpmore"]'); await p.click('.pa .pop [data-act="b.sec|ai"]'); await sheet(); await shot(p, 'budget-recap'); await esc(p); });
    await step('budget: pay a bill and undo', async () => { await go('bills'); const before = await p.locator('.pa [data-act^="b.bill|"][data-act$="|un"]').count(); await p.click('.pa [data-act^="b.bill|"]:not([data-act$="|un"])'); await p.waitForTimeout(700); if (await p.locator('.pa [data-act^="b.bill|"][data-act$="|un"]').count() !== before + 1) throw new Error('not paid'); await p.getByRole('button', { name: 'Undo', exact: true }).click(); await p.waitForTimeout(900); if (await p.locator('.pa [data-act^="b.bill|"][data-act$="|un"]').count() !== before) throw new Error('not undone'); });
    if (errs.length) bad('budget open: JS errors ' + errs.slice(0, 3).join(' | '));
    await ctx.close();
  }
  {
    const { ctx, p, errs, go } = await open(browser, base, 'schedule', { w: 1440, scheme: 'light' });
    await step('schedule: a block opens beside the day', async () => { await go('today'); await p.click('.pa .tb [data-act^="s.lpsel|"]'); await p.waitForSelector('.pa .insp'); await shot(p, 'schedule-detail'); await p.click('.pa [data-act="s.lpclose"]'); });
    await step('schedule: tick and undo', async () => { const n = () => p.locator('.pa .tb.done').count(), before = await n(); await p.click('.pa .tb [role="checkbox"][aria-checked="false"]'); await p.waitForTimeout(800); if (await n() !== before + 1) throw new Error('not ticked'); await p.getByRole('button', { name: 'Undo', exact: true }).click(); await p.waitForTimeout(900); if (await n() !== before) throw new Error('not undone'); });
    await step('schedule: More menu', async () => { await p.click('[data-act="s.lpmore"]'); await p.waitForSelector('.pa .pop'); await shot(p, 'schedule-more'); await esc(p); });
    await step('schedule: edit a block', async () => { await go('routine'); await p.click('.pa [data-act^="s.lpedit|"][data-act*="|"] >> nth=1'); await p.waitForSelector('.sheet #rt-n', { timeout: 6000 }); await shot(p, 'schedule-block'); await esc(p); });
    await step('schedule: replan and task open', async () => { await go('today'); if (await p.$('.pa [data-act="s.rp.open"]')) { await p.click('.pa [data-act="s.rp.open"]'); await p.waitForSelector('.sheet'); await shot(p, 'schedule-replan'); await esc(p); } if (await p.$('.pa [data-act^="s.tk.open|"]')) { await p.click('.pa [data-act^="s.tk.open|"]'); await p.waitForSelector('.sheet'); await shot(p, 'schedule-task'); await esc(p); } });
    if (errs.length) bad('schedule open: JS errors ' + errs.slice(0, 3).join(' | '));
    await ctx.close();
  }
  // Mine / partner on the Schedule page (only with "Switch person" on)
  await step('schedule: Mine / partner switch', async () => {
    const { ctx, p, errs } = await open(browser, base, 'schedule', { w: 1440, scheme: 'light' });
    if (await p.$('.pa [data-act^="person.show|"]')) throw new Error('switch shown with Switch person off');
    await ctx.addInitScript(() => { try { localStorage.setItem('hub.switchPerson', '1'); } catch {} });
    await p.reload(); await p.waitForSelector('.pa [data-act="person.show|them"]', { timeout: 20000 });
    await p.click('.pa [data-act="person.show|them"]');
    await p.waitForSelector('.pa [data-act="person.show|them"][aria-checked="true"]', { timeout: 20000 }); await shot(p, 'schedule-partner');
    await p.click('.pa [data-act="person.show|me"]');
    await p.waitForSelector('.pa [data-act="person.show|me"][aria-checked="true"]', { timeout: 20000 });
    if (errs.length) throw new Error('JS errors ' + errs[0]);
    await ctx.close();
  });
  // a partner who only lets me look
  for (const [app, tabs] of Object.entries(APPS)) await step(`${app}: view-only pages offer no change`, async () => {
    const { ctx, p, errs, go } = await open(browser, base, app, { w: 1440, scheme: 'light', query: '?partneredit=0' });
    await p.waitForTimeout(2500);
    const CHANGE = /^(b\.(quick|new|more$|edit|save|del|again|bill|settle|import|impgo|export|svc|pause|inc|rfound|rno|unsettle|lprow|lpadd|lpgnew|lpgoal|lpgadd|lpmore|lptax(?!file))|s\.(b\.(tick|skip|focus)|add|tk\.|lk\.tick|t\.focus|rt\.|lpedit|lpcopy|lpalt|lpmore|plan|ft\.|bn\.))/;
    for (const tab of tabs) { await go(tab); await p.waitForTimeout(400); const found = await p.evaluate(([re]) => [...document.querySelectorAll('.pa [data-act]')].filter((e) => new RegExp(re).test(e.dataset.act)).map((e) => e.dataset.act).concat([...document.querySelectorAll('.pa input:not([type=search]),.pa select,.pa textarea')].filter((e) => !e.readOnly && !e.disabled && e.dataset.bind !== 'lp.q').map((e) => 'field ' + (e.dataset.bind || e.id))), [CHANGE.source]); if (found.length) throw new Error(tab + ': ' + found.slice(0, 5).join(', ')); await shot(p, `${app}-${tab}-view-only`); }
    if (errs.length) throw new Error('JS errors ' + errs[0]);
    await ctx.close();
  });
  await browser.close(); server.close();
  console.log(fails.length ? `FAIL ${fails.length}\n  ${fails.join('\n  ')}` : 'PASS laptop pages');
  process.exit(fails.length ? 1 : 0);
})();
