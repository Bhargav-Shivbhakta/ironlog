// The laptop page on the real door (design/laptop-pages-a.html, todo-*): made-up tasks are brought in by CSV, every screen of the mockup is opened and pictured
// at 1440 (light and dark), 1280 and 1024 with Larger text, and its controls are used.
//   node features/todo/lap-check.js      pictures go to $CI_SHOTS, else /home/claude/work/review/todo/lap
const fs = require('fs'), path = require('path'), srv = require('../../tools/test/srv');
const OUT = process.env.CI_SHOTS || '/home/claude/work/review/todo/lap'; fs.mkdirSync(OUT, { recursive: true });
let fails = 0; const check = (ok, what) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + what); };
const L = '.td-lap ', row = (n) => `${L}[data-tid]:has-text("${n}")`;
const iso = (o) => { const d = new Date(); d.setDate(d.getDate() + o); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
// title, list, day offset, time, priority, tags, done (day offset or null), steps
const TASKS = [['Renew car registration', 'Errands', -1, '', 3], ['Send the invoice', 'Work', 0, '11:00', 2], ['Call the plumber', 'Home', 0, '', 0, 'calls house'], ['Pick up the parcel', 'Errands', 0, '17:00', 0], ['Pay the Internet bill', 'Home', 6, '', 0],
  ['Water the plants', 'Home', 0, '', 0, '', 0], ['Reply to Jordan', 'Personal', 0, '', 0, '', 0], ['Order the cards', 'Gifts', -1, '', 0, '', -1], ['Wrap the last gifts', 'Gifts', 1, '17:00', 0], ['Return library books', 'Errands', 1, '', 0],
  ['Book dinner for Sam', 'Gifts', 6, '', 3, '', null, '[x] Ask for the date | [ ] Pick a place | [ ] Book a table for 4'], ['Buy sparklers', 'Errands', 9, '', 0], ['Book the boiler check', 'Home', 17, '', 2], ['File the tax papers', 'Personal', 24, '', 3],
  ['Learn to make sourdough', 'Personal', null, '', 0], ['Paint the hallway', 'Home', null, '', 0], ['Sort the photo albums', 'Personal', null, '', 0]];
const CSV = 'title,list,due,time,priority,repeat,tags,estimate min,done,done on,notes,link,steps\n' + TASKS.map(([t, l, o, time, pri, tags = '', done = null, steps = '']) => [t, l, o == null ? '' : iso(o), time, pri, '', tags, '', done == null ? '' : 'yes', done == null ? '' : iso(done), '', '', steps].join(',')).join('\n') + '\n';
(async () => {
  const { b, p, errs } = await srv({ page: 'app/todo/index.html', viewport: { width: 1440, height: 900 }, wait: 500 });
  const wait = (ms = 700) => p.waitForTimeout(ms), click = async (s) => { await p.locator(s).first().click({ timeout: 5000 }); await wait(); };
  const shot = async (n) => { await p.mouse.move(2, 2); await wait(250); await p.screenshot({ path: path.join(OUT, n + '.png') }); };
  const overflow = () => p.evaluate(() => { const e = document.querySelector('.td-lap'); return e ? e.scrollWidth - e.clientWidth : 99; });
  const tab = async (k) => click(`${L}[data-lap="tab|${k}"]`);
  const step = async (name, f) => { try { await f(); } catch (e) { check(false, `${name}: ${e.message.split('\n')[0]}`); await shot('failed-' + name.replace(/\W+/g, '-')).catch(() => {}); await p.keyboard.press('Escape'); } };
  try {
    await p.waitForSelector('.td-lap', { timeout: 20000 }); await wait(800);
    check(await p.locator('#app-root .hn-side').isVisible(), 'the page sits beside the sidebar');
    await step('first', async () => { check(await p.locator(L + '.qadd').count() === 1, 'a new person gets the add box'); });
    await step('import', async () => { await click(L + '[data-act^="td.menu|lapmore|"]'); await click('.tmenu [data-act="td.sheet|exchange"]');
      await p.locator('[data-chg="td.imp"]').setInputFiles({ name: 'tasks.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV) }); await wait(2000);
      await click('.t-page [data-act="td.sheet.close"]'); check(await p.locator(row('Send the invoice')).count() === 1, 'imported tasks are on the page'); });
    await step('today', async () => { check(await p.locator(L + '.tgh:has-text("Overdue")').count() === 1 && await p.locator(L + '.tgh:has-text("Done today")').count() === 0 && await p.locator('.td-lap .dsep').count() === 1 && await p.locator('.td-lap :text("Done today"):visible').count() === 1, 'Today has Overdue and Today; "Done today" is said once, by the ring'); check(await overflow() <= 0, 'Today: no sideways scroll'); await shot('todo-today'); });
    await step('add', async () => { await p.locator(L + '[data-in="td.add|P"]').fill('Lap check task today'); await p.keyboard.press('Enter'); await wait(1000); check(await p.locator(row('Lap check task')).count() === 1, 'quick add puts the task in the list');
      check(await p.evaluate(() => document.activeElement && document.activeElement.dataset.in) === 'td.add|P', 'quick add keeps the cursor');
      await click(row('Lap check task') + ' [data-act^="td.tick|"]'); check(await p.locator(row('Lap check task') + '.done').count() === 1, 'a tick moves it to Done today'); });
    await step('rowmenu', async () => { await p.locator(row('Call the plumber') + ' .tx').click({ button: 'right' }); await wait();
      const names = await p.locator('.tmenu [role="menuitem"]').allTextContents(); for (const n of ['Details…', 'Move to list…', 'In 1 hour', 'Tomorrow', 'Pick a day…', 'Move earlier', 'Move later', 'Can’t do it…', 'Delete']) check(names.some((x) => x.trim() === n), 'row menu has ' + n);
      await shot('todo-rowmenu'); await p.keyboard.press('Escape'); await wait(); check(await p.locator('.tmenu').count() === 0, 'row menu closes with Escape'); });
    await step('more', async () => { await click(L + '[data-act^="td.menu|lapmore|"]'); await shot('todo-more'); await p.keyboard.press('Escape'); await wait();
      check(await p.evaluate(() => (document.activeElement.dataset.act || '').startsWith('td.menu|lapmore')), 'More menu: focus goes back to its button'); });
    await step('upcoming', async () => { await tab('upcoming'); check(/tab=upcoming/.test(p.url()), 'the tab has its own address'); await shot('todo-upcoming');
      await click(row('Book dinner for Sam') + ' .tx'); check(await p.locator(L + '.insp').count() === 1, 'a task opens beside the list'); await shot('todo-detail');
      await click(L + '.insp .srw:has-text("Pick a place") .chk'); check(await p.locator(L + '.insp .srw.done:has-text("Pick a place")').count() === 1, 'a step ticks in the open task');
      await click(L + '.insp [data-act^="td.lapdo|pri|"][data-act$="|2"]'); check(await p.locator(L + '.insp [data-act$="|2"][aria-pressed="true"]').count() === 1, 'priority changes in the open task');
      await p.keyboard.press('Escape'); await wait(); check(await p.locator(L + '.insp').count() === 0, 'Escape closes the open task'); await p.goBack(); await wait(); check(await p.locator(L + '[data-lap="tab|today"][aria-current]').count() === 1, 'Back returns to Today'); });
    await step('fields', async () => { await p.locator(row('Call the plumber') + ' .tx').click({ button: 'right' }); await wait(); await click('.tmenu [data-act^="td.task|"]');
      for (const h of ['Tags', 'Waits on', 'Link', 'Notes']) check(await p.locator(`.sheet .sg-h:has-text("${h}")`).count() >= 1, 'the task panel has ' + h);
      const r = await p.locator('.sheet').last().boundingBox(); check(r.width >= 440 && r.width <= 470 && r.x + r.width > 1400, `the panel is 460 wide on the right (${Math.round(r.width)})`); await shot('todo-fields');
      await p.locator('.sheet [data-in="td.ts.link"]').fill('example.com/book'); await p.locator('.sheet [data-in="td.ts.link"]').blur(); await wait(); await click('.sheet [data-act="td.ts.cancel"]');
      await p.locator(row('Call the plumber') + ' .tx').click({ button: 'right' }); await wait(); await click('.tmenu [data-act^="td.task|"]'); check(await p.locator('.sheet [data-in="td.ts.link"]').inputValue() === '', 'Cancel puts the fields back'); await p.keyboard.press('Escape'); await wait(); });
    await step('new', async () => { await click(L + '.hd [data-act="td.new|P"]'); check(await p.locator('.sheet').count() === 1, 'New task opens'); await p.keyboard.press('Escape'); await wait(1000); check(await p.locator('.sheet').count() === 0, 'and closes');
      check(await p.evaluate(() => document.activeElement.dataset.act) === 'td.new|P', 'focus is back on New task'); });
    await step('search', async () => { await click(L + '[data-act="td.sheet|search"]'); const r = await p.locator('.t-page').boundingBox(); check(r && r.x > 200, 'Search opens beside the sidebar'); await shot('todo-search'); await click('.t-page [data-act="td.sheet.close"]'); check(await p.locator('.t-page').count() === 0, 'Search closes'); });
    for (const k of ['week', 'someday', 'all', 'done', 'board']) await step(k, async () => { await tab(k); check(await overflow() <= 0, k + ': no sideways scroll'); await shot('todo-' + k); });
    await step('week-add', async () => { await tab('week'); await click(L + '.wkc:nth-child(3) [data-act="td.lapdo|new|2"]'); check(await p.locator('.sheet').count() === 1, 'the + of a day opens a new task for it'); await p.keyboard.press('Escape'); await wait(); });
    await step('dark', async () => { await tab('today'); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await wait(); for (const k of ['today', 'upcoming', 'week', 'all', 'board']) { await tab(k); await shot(`todo-${k}-dark`); }
      await tab('upcoming'); await click(row('Book dinner for Sam') + ' .tx'); await shot('todo-detail-dark'); await p.keyboard.press('Escape'); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'light')); });
    for (const w of [1280, 1024]) await step('w' + w, async () => { await p.setViewportSize({ width: w, height: 900 }); await p.evaluate(() => document.documentElement.setAttribute('data-text-size', 'large')); await wait(1200);
      for (const k of ['today', 'upcoming', 'week', 'all', 'board']) { await tab(k); check(await overflow() <= 0, `${w} Larger ${k}: no sideways scroll`); await shot(`todo-${k}-${w}-larger`); }
      await tab('upcoming'); await click(row('Book dinner for Sam') + ' .tx'); check(await overflow() <= 0, `${w} Larger detail: no sideways scroll`); await shot(`todo-detail-${w}-larger`); await p.keyboard.press('Escape'); await wait(); });
    await step('empty', async () => { await p.setViewportSize({ width: 1440, height: 900 }); await p.evaluate(() => document.documentElement.removeAttribute('data-text-size')); await wait(); await tab('today');
      for (let i = 0; i < 20 && await p.locator(L + '.trw:not(.done) [data-act^="td.tick|"]').count(); i++) await click(L + '.trw:not(.done) [data-act^="td.tick|"]');
      check(await p.locator(L + '.empty').count() === 1, 'all done for today: the empty page with New task and See upcoming'); await shot('todo-empty'); });
    await step('phone', async () => { await p.setViewportSize({ width: 390, height: 844 }); await wait(1500); check(await p.locator('.td-lap').count() === 0 && await p.locator('.widget[data-type="todo"]').first().isVisible(), 'narrowed to a phone: the widget is back'); });
  } catch (e) { check(false, e.message.split('\n')[0]); await shot('failed').catch(() => {}); }
  check(!errs.length, `no JS errors ${errs.join(' | ')}`); await b.close();
  console.log(fails ? `${fails} FAILED` : 'laptop page: all passed'); process.exit(fails ? 1 : 0);
})();
