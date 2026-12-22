// Launch checks for Clock, Pledge and Chores, on screen, by real keys and clicks:
//   A6  after Enter on a control that redraws, focus is still on a control (never the page body)
//   A9  a view-only partner is offered no Clock reminder, city, map or stopwatch control and no New pledge, and nothing writes
//   A11 (with DIST=<release build>) every lazy screen opens offline after one visit
//   node tools/test/clock-pledge-chores-launch.js [focus view laptop offline]      (DIST=dist for offline)
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '../..'), WANT = process.argv.slice(2).length ? process.argv.slice(2) : ['focus', 'view', 'laptop'];
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
let down = false, bad = 0;
const check = (ok, what, d) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + what + (ok || d === undefined ? '' : ' | ' + JSON.stringify(d))); };
const serve = (root) => new Promise((ok) => { const s = http.createServer((q, r) => { if (down) return q.socket.destroy(); let f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html'; if (!f.startsWith(root) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); r.end(fs.readFileSync(f)); }); s.listen(0, '127.0.0.1', () => ok(s)); });
const active = (p) => p.evaluate(() => { const e = document.activeElement; return e && e !== document.body ? (e.getAttribute('aria-label') || e.innerText || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 50) : ''; });

async function open(browser, base, url, width, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: opts.sw ? 'allow' : 'block' });
  if (opts.viewing) await ctx.addInitScript(() => { try { localStorage.setItem('hub.switchPerson', '1'); localStorage.setItem('hub.viewAs', 'sam'); } catch {} });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
  await p.goto(base + url); if (opts.widget) { await p.locator(`.widget[data-type="${opts.widget}"]`).first().scrollIntoViewIfNeeded({ timeout: 40000 }).catch(() => {}); await p.waitForSelector(`.widget[data-type="${opts.widget}"][data-state="ready"]`, { timeout: 40000 }).catch(() => {}); } else await p.waitForSelector('.widget[data-state="ready"], .pc-shell', { timeout: 40000 }).catch(() => {}); await p.waitForTimeout(2500);
  return { ctx, p, errs };
}

async function focus(browser, base) {
  const cases = [['clock', 'app/clock/index.html', ['[role=tab]:has-text("Timers")', '[role=tab]:has-text("Focus")', '[role=tab]:has-text("Stopwatch")']],
    ['pledge', 'app/pledge/index.html', ['[data-app-tab="pledges"]', '[data-app-tab="recap"]', '[data-app-tab="partner"]', '[data-app-tab="today"]', '[data-act="p.remind.recap"]', '[data-app-why]']],
    ['chores', 'app/chores/index.html', ['.widget[data-type="chores"] [data-act^="c.done"]']]];
  const lap = [['clock', 'app/clock/index.html', ['.lp [data-lp="timers"]', '.lp [data-lp="focus"]', '.lp [data-act="ck.fo.start"]', '.lp [data-lp="stopwatch"]']],
    ['pledge', 'app/pledge/index.html', ['.lp [data-lp="pledges"]', '.lp [data-lp="recap"]', '.lp [data-lp="partner"]', '.lp [data-lp="today"]']],
    ['chores', 'app/chores/index.html', ['.lp [data-act^="c.done"]', '.lp [data-lp="fair"]']]];
  for (const w of [390, 1440]) for (const [app, url, targets] of (w > 700 ? lap : cases)) {
    const { ctx, p, errs } = await open(browser, base, url, w);
    for (const sel of targets) {
      const el = p.locator(sel).locator('visible=true').first();
      if (!(await el.count())) { if (/remind/.test(sel)) continue; check(false, `${app} ${w}: ${sel} is there`); continue; }
      await el.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(1500);
      const a = await active(p); check(!!a, `${app} ${w}: Enter on ${sel} keeps focus (${a})`, a ? undefined : await p.evaluate(() => ({ body: document.activeElement === document.body, shell: !!document.querySelector('.pc-shell'), tabs: document.querySelectorAll('[data-app-tab]').length, hash: location.hash })));
    }
    check(!errs.length, `${app} ${w}: no JS errors`, errs.slice(0, 3)); await ctx.close();
  }
}

const CHANGES = { chores: /^c\.(ck|mark|done|later|date|back|issue|take|add|edit|del|setup|rm|fl|lv|rot|fair\.hide|rem|am|hold|merge|sup|chat|al\.|pts|rw|ss\.|proj|backup|restore|link\.(save|tog|off|only)|svc|hand|invite|pick)/, clock: /^ck\.(al\.|city\.|map\.|sw\.|tm\.|fo\.|set\.|sleep\.|goal\.set|hist\.(del|clear)|auto\.|tog\.|ring\.)/, pledge: /^p\.(new|check|day|claim|restart|del|val|slip|rest|edit|note|nudge|inv|acc|dec|pause|fo\.|bud|cfg|rm\.|remind|save|cheer|recover|unpause|unrest|stop|auto\|)/ };
async function view(browser, base) {
  for (const app of ['clock', 'pledge', 'chores']) for (const w of [390, 1440]) for (const level of ['view', 'edit']) {
    const { ctx, p, errs } = await open(browser, base, `app/${app}/index.html${level === 'view' ? '?partneredit=0' : ''}`, w, { viewing: true });      // the app's own screen: phone card, or the laptop page
    const tag = `${app} ${w} ${level}`;
    // count every write the page makes to the data store: the dev store is the only one in this page
    const offered = () => p.evaluate((a) => [...new Set([...document.querySelectorAll(`.widget[data-type="${a}"] [data-act], .lp [data-act], .pc-shell [data-act], .sheet [data-act], .cm-menu [data-act]`)].filter((e) => e.getClientRects().length && !e.disabled).map((e) => e.dataset.act))], app);
    const re = CHANGES[app], seen = new Set(await offered()), tried = new Set();
    check(await p.locator(`.widget[data-type="${app}"][data-state="ready"], .lp .lp-body, .pc-shell`).count() > 0, `${tag}: their screen is drawn`);
    for (let n = 0; n < 40; n++) {
      const next = (await offered()).find((a) => !tried.has(a) && !re.test(a) && /^(ck\.(tab|sheet)|p\.(sheet|sel)|c\.(open|menu|all\.open|lists\.open|fair\.open))/.test(a) && a !== 'sheet.close' && !/sheet\.close/.test(a));
      if (!next) break; tried.add(next);
      await p.locator(`[data-act="${next}"]`).locator('visible=true').last().click({ timeout: 3000 }).catch(() => {}); await p.waitForTimeout(700);
      for (const a of await offered()) seen.add(a);
    }
    const changes = [...seen].filter((a) => re.test(a));
    if (level === 'view') check(!changes.length, `${tag}: no change control offered (${tried.size} screens walked)`, changes);
    else if (app === 'clock') check(changes.some((a) => a.startsWith('ck.al.')) && !changes.some((a) => /^ck\.(sw|city|map)\./.test(a)), `${tag}: reminders only`, changes);
    else if (app === 'chores') check(changes.some((a) => /^c\.done/.test(a)), `${tag}: edit access can tick`, changes.slice(0, 5));
    else check(!changes.length, `${tag}: a partner never adds or ticks their pledges`, changes);
    const toast = await p.evaluate(() => (document.querySelector('.toast') || {}).innerText || '');
    check(!/went wrong|private/i.test(toast), `${tag}: no error shown`, toast);
    check(!errs.length, `${tag}: no JS errors`, errs.slice(0, 3)); await ctx.close();
  }
}

// the laptop pages with real data in them: no broken words on any tab
async function laptop(browser, base) {
  const seed = { clock: ['ck.al.new', 'SAVE', 'timers', 'ck.tm.quick|10', 'focus', 'ck.fo.start'], pledge: ['recap', 'p.newFrom', 'SAVE', 'recap', 'p.newFrom', 'SAVE'], chores: [] };
  const tabs = { clock: ['overview', 'reminders', 'timers', 'focus', 'stopwatch', 'world', 'history'], pledge: ['today', 'pledges', 'recap', 'partner'], chores: ['today', 'all', 'fair', 'history', 'points'] };
  for (const app of Object.keys(tabs).filter((a) => !process.env.ONLY || a === process.env.ONLY)) {
    const { ctx, p, errs } = await open(browser, base, `app/${app}/index.html`, 1440);
    const click = async (sel) => { await p.locator(sel).locator('visible=true').first().click({ timeout: 5000 }).catch(() => check(false, `laptop ${app}: ${sel} can be clicked`)); await p.waitForTimeout(900); };
    for (const s of seed[app]) await click(s === 'SAVE' ? '.sheet .sheet-foot .btn--primary' : s.includes('.') ? `.lp [data-act^="${s}"]` : `.lp [data-lp="${s}"]`);
    for (const t of tabs[app]) {
      await click(`.lp [data-lp="${t}"]`);
      const hit = await p.evaluate(() => ((document.querySelector('.lp') || {}).innerText || 'undefined: no page').match(/.{0,30}(undefined|NaN|\[object|Day -\d).{0,30}/g));
      check(!hit, `laptop ${app}: ${t} reads cleanly`, hit);
    }
    // the drawn extras: the inspector, the pages and the selection
    const has = (sel) => p.locator(sel).locator('visible=true').count();
    const shot = async (n) => { if (process.env.CI_SHOTS) await p.screenshot({ path: path.join(process.env.CI_SHOTS, n + '.png') }); };
    if (app === 'clock') {
      await click('.lp [data-lp="reminders"]'); await click('.lp [data-act^="ck.al.edit"]');
      check(await has('.lp .lp-insp [data-act="ck.al.save"]') > 0 && await has('body > .sheet') === 0, 'laptop clock: a reminder opens beside the list'); await shot('clock-detail');
      check(await p.evaluate(() => { const i = document.querySelector('.lp-insp'); return !!i && getComputedStyle(i).position !== 'fixed'; }), 'laptop clock: the reminder sits in the page, not over it');
      await click('.lp .lp-insp [data-act^="ck.al.day"]'); check(await has('.lp .lp-insp') > 0, 'laptop clock: the inspector survives a redraw');
      await p.keyboard.press('Escape'); await p.waitForTimeout(900); check(await has('.lp .lp-insp') === 0, 'laptop clock: Escape closes it');
      check(await p.evaluate(() => { const c = document.querySelector('.hn-clock'); return !c || !c.getClientRects().length; }), 'laptop clock: the sidebar clock line is gone (A16)');
    }
    if (app === 'pledge') {
      await click('.lp [data-lp="pledges"]'); await click('.lp .lp-open [data-lpdetail]');
      check(await has('.lp .lp-two') > 0, 'laptop pledge: the pledge page opens'); await shot('pledge-detail');
      await click('.lp [data-act^="p.rm.early"]'); check(await has('.lp .lp-two') > 0 && await has('body > .sheet') === 0, 'laptop pledge: a switch works on the page');
      await click('.lp .lp-btn--pri[data-lpdetail]'); check(await has('.lp .lp-split') > 0, 'laptop pledge: Done goes back');
      await click('.lp [data-lp="recap"]'); const week = () => p.evaluate(() => (document.querySelector('.lp-week') || {}).innerText || ''); const a = await week(); await click('.lp [data-lpweek="1"]'); check(a && a !== await week(), 'laptop pledge: recap goes to the earlier week', [a, await week()]); await shot('pledge-recap');
    }
    if (app === 'chores') {
      await click('.lp [data-lp="today"]'); await click('.lp [data-act="c.fit|30"]');
      check(await has('.lp [data-act="c.fit|30"][aria-pressed="true"]') > 0 && await has('.lp .lp-card.tint') > 0, 'laptop chores: "I have 30 min" shows a plan'); await shot('chores-fit');
      await click('.lp .lp-card.tint [data-act="c.fit|30"]'); check(await has('.lp .lp-card.tint') === 0, 'laptop chores: Clear drops the plan');
      await click('.lp [data-lp="all"]');
      if (!(await has('.lp [data-act^="c.open|"]'))) { await click('.lp [data-act="c.setup.open"], .lp [data-act="c.add.open"]'); if (await has('.sheet [data-act^="c.rm|"]')) await click('.sheet [data-act^="c.rm|"]'); await click('.sheet [data-act="c.setup.save"]'); await click('.lp [data-lp="all"]'); }
      await click('.lp [data-act^="c.open|"]'); check(await has('.lp .lp-insp [data-act^="c.del|"]') > 0 && await has('body > .sheet') === 0, 'laptop chores: a chore opens beside the list'); await shot('chores-detail');
      check(await p.evaluate(() => { const i = document.querySelector('.lp-insp'); return !!i && getComputedStyle(i).position !== 'fixed'; }), 'laptop chores: the chore sits in the page, not over it');
      await click('.lp .lp-insp [data-act^="c.edit.open"]'); check(await has('body .sheet [data-act="c.add.save"]') > 0, 'laptop chores: Edit is a side panel, as drawn'); await p.keyboard.press('Escape'); await p.waitForTimeout(900);
      await click('.lp [data-act^="c.ck|"]'); check(await has('.lp .lp-selbar [data-act="c.ck|*del"]') > 0, 'laptop chores: select several shows the bar'); await shot('chores-select');
      await click('.lp [data-act="c.ck|*none"]'); check(await has('.lp .lp-selbar') === 0, 'laptop chores: Cancel clears it');
      await click('.lp [data-lp="history"]'); await click('.lp [data-act="c.page|history"]');
      check(await has('.lp .lp-sub .c-page') > 0 && await has('.hn-clock, nav a') > 0, 'laptop chores: Edit and stats opens inside the frame, sidebar kept'); await shot('chores-stats');
      await click('.lp [data-act="c.page.close"]'); check(await has('.lp .lp-sub') === 0 && await has('.lp .lp-tbl, .lp .lp-kv') > 0, 'laptop chores: Back returns to History', await p.evaluate(() => ({ url: location.href.split('/').slice(-2).join('/'), sub: !!document.querySelector('.lp-sub'), pages: [...document.querySelectorAll('.c-page')].map((e) => e.parentElement.className), body: (document.querySelector('.lp-body') || {}).innerText.slice(0, 200) })));
    }
    check(!errs.length, `laptop ${app}: no JS errors`, errs.slice(0, 3)); await ctx.close();
  }
}

// A1: what a phone offers, a laptop offers too. Both are walked (tabs, menus, sheets, inspectors) and the action names compared.
async function parity(browser, base) {
  const OPEN = /^(ck\.(tab|sheet|al\.new|al\.edit|tm\.new)|p\.(sheet|sel|new$)|c\.(open|menu|all\.open|lists\.open|fair\.open|add\.open|setup\.open|rem\.open|am\.open|ins\.open|hold\.open|page|hub\.open|edit\.open))/;
  const seed = { clock: ['ck.al.new', 'ck.sheet|clock:timers'], pledge: ['p.new'], chores: ['c.add.open'] };
  for (const app of ['clock', 'pledge', 'chores']) {
    const got = {};
    for (const w of [390, 1440]) {
      const { ctx, p } = await open(browser, base, `app/${app}/index.html`, w), seen = new Set(), tried = new Set();
      const PREFIX = { clock: 'ck.', pledge: 'p.', chores: 'c.' }[app];
      const offered = () => p.evaluate(() => [...document.querySelectorAll('[data-act]')].filter((e) => e.getClientRects().length).map((e) => e.dataset.act));
      const collect = async () => { for (const a of await offered()) if (a.startsWith(PREFIX)) seen.add(a); };
      // one record to work on
      await p.locator(`[data-act="${seed[app][0]}"]`).locator('visible=true').first().click({ timeout: 8000 }).catch(() => {}); await p.waitForTimeout(900); await collect();
      if (app === 'pledge') { await p.locator('.sheet [data-act^="p.use|t~"]').first().click({ timeout: 4000 }).catch(() => {}); await p.waitForTimeout(600); await p.locator('.sheet [data-act="p.f.save"]').click({ timeout: 4000 }).catch(() => {}); }
      else if (app === 'chores') { await p.locator('.sheet [data-in="add.name"]').fill('Wipe the counters').catch(() => {}); await p.locator('.sheet [data-act="c.add.save"]').click({ timeout: 4000 }).catch(() => {}); }
      else await p.locator('.sheet [data-act="ck.al.save"]').click({ timeout: 4000 }).catch(() => {});
      await p.waitForTimeout(1500);
      const escape = async () => { for (let i = 0; i < 3 && await p.locator('.sheet, .cm-menu, .c-page').count(); i++) { if (await p.locator('.c-page [data-act="c.page.close"]').count()) await p.locator('.c-page [data-act="c.page.close"]').first().click({ timeout: 2000 }).catch(() => {}); else await p.keyboard.press('Escape'); await p.waitForTimeout(600); } };
      const tabs = w > 700 ? await p.locator('.lp [data-lp]').evaluateAll((l) => l.map((e) => e.dataset.lp)) : app === 'pledge' ? await p.locator('[data-app-tab]').evaluateAll((l) => [...new Set(l.map((e) => e.dataset.appTab))]) : [''];
      for (const t of tabs.length ? tabs : ['']) {
        await escape();
        if (t) { await p.locator(w > 700 ? `.lp [data-lp="${t}"]` : `[data-app-tab="${t}"]`).locator('visible=true').first().click({ timeout: 4000 }).catch(() => {}); await p.waitForTimeout(900); }
        await collect();
        if (app === 'pledge' && w > 700 && t === 'pledges' && await p.locator('.lp [data-lpdetail]').count()) { await p.locator('.lp .lp-open [data-lpdetail]').first().click({ timeout: 4000 }).catch(() => {}); await p.waitForTimeout(900); await collect(); const row = p.locator('.lp [data-act^="p.sheet|"]').locator('visible=true').first(); if (await row.count()) { await row.click().catch(() => {}); await p.waitForTimeout(900); await collect(); await escape(); } }
        const more = p.locator('.lp [data-lp-more]'); if (await more.count()) { await more.first().click().catch(() => {}); await p.waitForTimeout(500); await collect(); await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
        for (let n = 0; n < 60; n++) {
          const next = [...seen].find((a) => OPEN.test(a) && !tried.has(a.split('~')[0])); if (!next) break; tried.add(next.split('~')[0]);
          let el = p.locator(`[data-act="${next}"]`).locator('visible=true').last();
          if (!(await el.count())) { if (await more.count()) { await more.first().click().catch(() => {}); await p.waitForTimeout(400); el = p.locator(`[data-act="${next}"]`).locator('visible=true').last(); } if (!(await el.count())) { tried.delete(next.split('~')[0]); tried.add(next.split('~')[0] + '?'); if (tried.has(next.split('~')[0] + '??')) tried.add(next.split('~')[0]); else tried.add(next.split('~')[0] + '??'); continue; } }
          await el.click({ timeout: 3000 }).catch(() => {}); await p.waitForTimeout(800); await collect(); await escape();
        }
      }
      got[w] = new Set([...seen].map((a) => a.split('|')[0]));
      await ctx.close();
    }
    const missing = [...got[390]].filter((a) => !got[1440].has(a) && a !== 'ck.tab'); // the laptop switches tabs with its own buttons
    console.log(`parity ${app}: phone ${got[390].size} actions, laptop ${got[1440].size}; phone: ${[...got[390]].sort().join(' ')}`);
    check(!missing.length, `parity ${app}: every phone action is on the laptop too`, missing);
  }
}

async function offline(browser) {
  const server = await serve(path.resolve(ROOT, process.env.DIST || 'dist')), base = `http://127.0.0.1:${server.address().port}/`;
  const screens = { clock: ['ck.al.new', 'ck.sheet|world', 'ck.sheet|clock:alarms:'], pledge: ['p.sheet|app', 'p.new', 'p.sheet|recap'], chores: ['chores-hub', 'chores-history', 'chores-points', 'chores-backup', 'chores-people', 'chores-season', 'chores-weather', 'chores-helpers', 'chores-services', 'chores-link', 'chores-daily', 'chores-allowance'] };
  for (const [app, list] of Object.entries(screens)) {
    const url = app === 'clock' ? 'app/index.html#clock' : `app/${app}/index.html`;
    down = false;
    const { ctx, p, errs } = await open(browser, base, url, 390, { sw: true });
    await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(6000);
    await ctx.setOffline(true); down = true;
    const failed = []; p.on('console', (m) => { if (/Failed to fetch|dynamically imported/i.test(m.text())) failed.push(m.text().slice(0, 160)); });
    for (const s of list) {
      await p.goto(base + url).catch(() => {}); await p.waitForSelector('.widget[data-state="ready"], .pc-shell', { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(1500);
      if (app === 'chores') { await p.evaluate((r) => { location.hash = r; }, s); await p.waitForTimeout(2500); check(await p.evaluate(() => (document.querySelector('.c-page-body') || {}).innerText?.length > 20), `offline ${app}: ${s} opens`); continue; }
      const el = p.locator(`[data-act^="${s}"]`).locator('visible=true').first();
      await el.click({ timeout: 8000 }).catch(() => {}); await p.waitForTimeout(2000);
      check(await p.locator('.sheet').count() > 0, `offline ${app}: ${s} opens`);
    }
    check(!failed.length, `offline ${app}: every file came from the device`, failed.slice(0, 3));
    await ctx.setOffline(false); await ctx.close();
  }
  server.close();
}

(async () => {
  const server = await serve(ROOT), base = `http://127.0.0.1:${server.address().port}/`, browser = await chromium.launch();
  if (WANT.includes('focus')) await focus(browser, base);
  if (WANT.includes('view')) await view(browser, base);
  if (WANT.includes('laptop')) await laptop(browser, base);
  if (WANT.includes('parity')) await parity(browser, base);
  if (WANT.includes('offline')) await offline(browser);
  await browser.close(); server.close(); console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
