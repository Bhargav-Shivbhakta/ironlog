// The real doors (app/todo and Today), which the dev page cannot stand in for: every To-Do sheet closes (Escape, ×, a tap outside, Cancel)
// and stays closed, menus close (Escape, a tap outside), focus goes back to what opened them, and a tap made before the app is in does one thing.
//   node features/todo/door-check.js [root]        (root: another checkout, to show the check fails on older code)
const fs = require('fs'), path = require('path'), srv = require('../../tools/test/srv');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../..'));
const PAGES = [['app/todo/index.html', 390], ['app/todo/index.html', 1440], ['app/index.html?widgets=todo:L', 390], ['app/index.html?widgets=todo:L', 1440]];
let W = '.widget[data-type="todo"] ';
const WIDGET = W;
let fails = 0;
const check = (ok, what) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + what); };
const state = (p) => p.evaluate(() => ({ sheets: document.querySelectorAll('.sheet').length, menu: !!document.querySelector('#todo-menu-root .menu'),
  focus: (document.activeElement && (document.activeElement.dataset.act || document.activeElement.dataset.in || document.activeElement.tagName)) || '' }));
// Today draws a widget when it is on screen: bring To-Do into view, then wait for its add box
const ready = async (p) => { for (let i = 0; i < 40; i++) { if (await p.$(W + '[data-act^="td.new|"]')) return; await p.locator(W.trim()).first().scrollIntoViewIfNeeded({ timeout: 1000 }).catch(() => {}); await p.waitForTimeout(500); } throw new Error('the To-Do add box never came: ' + W); };
(async () => {
  for (const [page, width] of PAGES) {
    // To-Do's own door on a laptop is its laptop page; a phone and the Today board show the widget
    const lap = width > 700 && page.startsWith('app/todo/') && fs.existsSync(path.join(root, 'features/todo/laptop.js'));
    W = lap ? '.td-lap ' : WIDGET;
    const MORE = lap ? '[data-act^="td.menu|lapmore|"]' : '[data-act^="td.menu|tmore|"]', ROW = lap ? '.trw' : '.wl';
    const { b, p, errs, ctx } = await srv({ root, page, viewport: { width, height: 844 }, touch: width < 700, wait: 500 }), at = `${page} ${width}:`;
    const click = async (s) => { await p.locator(s).first().click({ timeout: 4000 }); await p.waitForTimeout(600); };
    // Today is not reloaded between checks: after a reload its board can stay on the first-paint widgets (features/today, reported to its owner),
    // which would stop this check before it reaches To-Do's sheets and menus.
    const fresh = async () => { if (page.startsWith('app/todo/')) await p.reload(); else await p.evaluate(() => { if (location.hash && location.hash !== '#today') location.hash = 'today'; }); await ready(p); await p.waitForTimeout(400); };
    try {
      await ready(p); await p.waitForTimeout(400);
      for (const [name, open] of [['New task', W + '[data-act^="td.new|"]'], ['Search', W + '[data-act="td.sheet|search"]']]) {
        const ways = { Escape: () => p.keyboard.press('Escape'), '×': () => p.locator('.sheet [data-act="sheet.close"]').last().click({ timeout: 3000 }), 'a tap outside': () => p.mouse.click(12, 12), ...(name === 'New task' ? { Cancel: () => p.locator('.sheet [data-act="td.sheet.close"]').last().click({ timeout: 3000 }) } : {}) };
        for (const [way, close] of Object.entries(ways)) {
          await fresh(); await click(open);
          if (name === 'Search' && width > 700) { check(await p.locator('.t-page').count() > 0, `${at} Search opens as a page`); await click('.t-page [data-act="td.sheet.close"]'); break; }      // a laptop page, not a sheet
          const before = await state(p); await close().catch(() => {}); await p.waitForTimeout(1500); const s = await state(p);
          check(before.sheets === 1 && s.sheets === 0, `${at} ${name} closes with ${way} and stays closed (${before.sheets} -> ${s.sheets})`);
          check(open.includes(s.focus.split('|')[0]) && s.focus !== 'BODY', `${at} ${name}, ${way}: focus is back on the opener (${s.focus})`);
        }
      }
      await fresh();
      // Back: a bigger screen closes to where it was opened from (Today stays Today), by its own button and by the browser's Back
      if (width > 700) {
        const here = await p.evaluate(() => location.hash);
        for (const [way, back] of [['its Back button', () => click('.t-page [data-act="td.sheet.close"]')], ['browser Back', async () => { await p.goBack(); await p.waitForTimeout(700); }]]) {
          await click(W + '[data-act="td.sheet|search"]'); await back(); await p.waitForTimeout(700);
          const now = await p.evaluate(() => location.hash);
          check(await p.locator('.t-page').count() === 0 && now === here, `${at} Search closes with ${way} back to where it was opened ("${now}" = "${here}")`);
        }
        if (page.startsWith('app/todo/')) { await p.evaluate(() => { location.hash = 'todo-bin'; }); await p.waitForTimeout(900); await p.reload(); await p.waitForSelector('.t-page', { timeout: 20000 }); await click('.t-page [data-act="td.sheet.close"]'); check(await p.evaluate(() => location.hash) === '#todo', `${at} a deep link to a bigger screen closes to To-Do`); await ready(p); }
      }
      for (const [way, close] of [['Escape', () => p.keyboard.press('Escape')], ['a tap outside', () => p.mouse.click(width - 6, 838)]]) {
        await click(W + MORE); const before = await state(p);
        const roles = await p.evaluate(() => { const m = document.querySelector('#todo-menu-root .menu'); return !!m && m.getAttribute('role') === 'menu' && !!m.getAttribute('aria-label') && [...m.children].every((x) => /^menuitem/.test(x.getAttribute('role') || '') || x.tagName === 'HR' || x.getAttribute('role') === 'presentation'); });
        check(roles, `${at} the menu has a name and only menu roles`);
        await close(); await p.waitForTimeout(900); const s = await state(p);
        check(before.menu && !s.menu, `${at} the menu closes with ${way} and stays closed`); check(s.focus.startsWith('td.menu|'), `${at} menu, ${way}: focus is back on its button (${s.focus})`);
      }
      // a task, then a row menu action: focus stays in the widget, never on the page body
      await p.locator(W + '[data-in^="td.add|"]').first().fill('Door check task today'); await p.keyboard.press('Enter'); await p.waitForTimeout(900);
      check(await p.locator(W + ROW + ':has-text("Door check task")').count() === 1, `${at} a typed task shows in the list at once`);
      if (lap) {
        await click(W + '.trw:has-text("Door check task") .dhandle'); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
        check(await p.evaluate(() => !!document.activeElement.closest('.trw')), `${at} row menu, Escape: focus is back on the row`);
        await click(W + '.trw:has-text("Door check task") .tx'); await p.keyboard.press('Escape'); await p.waitForTimeout(900);
        check((await state(p)).focus === 'BUTTON' && await p.evaluate(() => !!document.activeElement.closest('.trw')), `${at} open task, Escape: focus is back on the task`);
      } else {
        await click(W + '.wl:has-text("Door check task") [data-act^="td.rowmenu|"]'); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
        check((await state(p)).focus.startsWith('td.rowmenu|'), `${at} row menu, Escape: focus is back on the row`);
        await click(W + '.wl:has-text("Door check task") .tb'); await p.keyboard.press('Escape'); await p.waitForTimeout(900);
        check((await state(p)).focus.startsWith('td.task|'), `${at} task sheet, Escape: focus is back on the task`);
      }
      // taps while the app is still on its way in (the first-paint peek): one tap, one sheet, and it closes
      await ctx.route('**/features/todo/register.js', async (r) => { await new Promise((ok) => setTimeout(ok, 2500)); await r.fallback(); });
      await p.reload(); await p.waitForSelector(W.trim(), { timeout: 20000 });
      if (await p.waitForSelector(W + '[data-pk] .tb', { timeout: 2000 }).then(() => true, () => false)) {      // only when this device has open tasks to peek at
        await p.locator(W + '[data-pk] .tb').first().click(); await p.waitForSelector('.sheet', { timeout: 10000 }).catch(() => {});
        await p.waitForTimeout(1200); await p.keyboard.press('Escape'); await p.waitForTimeout(1500); check((await state(p)).sheets === 0, `${at} a task tapped before the app was in opens once and closes`);
      }
    } catch (e) { check(false, `${at} ${e.message.split('\n')[0]}`); }
    check(!errs.length, `${at} no JS errors ${errs.join(' | ')}`);
    await b.close();
  }
  console.log(fails ? `${fails} FAILED` : 'door check: all passed'); process.exit(fails ? 1 : 0);
})();
