// Launch line A6 (and drag, A1): every control has a name, the keyboard alone does the daily jobs (Tab, Enter, Space, Escape), reduced motion stops movement, an item can be dragged by its grip.
// Run: NODE_PATH=$(npm root -g) node features/notes/test/a11y.js
const srv = require('../../../tools/test/srv');
let fails = 0; const ok = (c, name, extra = '') => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + name + (extra ? ' ' + extra : '')); };
const nameless = () => [...document.querySelectorAll('.widget[data-type="notes"], .sheet[data-app="notes"], #notes-menu-root')].flatMap((root) => [...root.querySelectorAll('button,a[href],input,select,textarea,summary,[role="textbox"],[tabindex]:not([tabindex="-1"])')]).filter((el) => {
  if (el.closest('[aria-hidden="true"]') || el.disabled || !el.getClientRects().length) return false;
  const by = el.getAttribute('aria-labelledby'), label = el.id && document.querySelector(`label[for="${el.id}"]`);
  return !(el.getAttribute('aria-label') || (by && document.getElementById(by)) || label || el.closest('label') || el.textContent.trim() || el.getAttribute('title'));
}).map((el) => el.outerHTML.slice(0, 90));
(async () => {
  for (const width of [390, 1440]) {
    const { b, p, errs } = await srv({ page: 'features/notes/dev.html?widgets=notes:L', viewport: { width, height: 900 }, wait: 0 });
    await p.waitForFunction(() => window.__notes && document.querySelector('.widget[data-state="ready"]') && window.__notes.engine.heads().length > 0, null, { timeout: 30000 }); await p.waitForTimeout(1600);
    let bad = await p.evaluate(nameless);
    const ids = await p.evaluate(() => { const e = window.__notes.engine; return { list: e.heads().find((h) => h.type === 'list' && e.itemsOf(h.id).length > 3).id, note: e.heads().find((h) => h.type === 'note').id }; });
    for (const [t, s] of [['note', { id: ids.list }], ['note', { id: ids.note }], ['all', { tab: 'lists', q: '' }], ['all', { tab: 'deleted', q: '' }], ['new', {}], ['settings', {}], ['more', { id: ids.list }], ['share', { id: ids.list }], ['history', { id: ids.list }], ['help', {}], ['lock', {}], ['io', {}], ['tags', {}]]) {
      await p.evaluate(([t, s]) => window.__notes.widget.show(t, s), [t, s]); await p.waitForTimeout(500); bad = bad.concat((await p.evaluate(nameless)).map((x) => t + ': ' + x));
    }
    ok(!bad.length, width + ': every control has a name for a screen reader', JSON.stringify(bad.slice(0, 6)));
    await p.keyboard.press('Escape'); await p.waitForTimeout(700); ok(!(await p.locator('.sheet').count()), width + ': Escape closes the sheet');
    // keyboard only: Tab to a tick in the widget and press it with Space, open the list with Enter, add an item, tick, close
    const tabTo = async (sel) => { for (let i = 0; i < 120; i++) { await p.keyboard.press('Tab'); if (await p.evaluate((sel) => !!document.activeElement && document.activeElement.matches(sel), sel)) return true; } return false; };
    const done = () => p.evaluate((id) => window.__notes.engine.itemsOf(id).filter((x) => x.done).length, ids.list);
    await p.evaluate((id) => { window.__notes.widget.ctx.UI.cur = id; return window.__notes.widget.refresh(); }, ids.list); await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(500);
    let n = await done(); ok(await tabTo('.widget[data-type="notes"] .wl:not(.done) .tick'), width + ': Tab reaches a tick in the widget'); await p.keyboard.press('Space'); await p.waitForTimeout(900); ok(await done() === n + 1, width + ': Space ticks it');
    await p.evaluate(() => document.activeElement.blur()); ok(await tabTo('.widget[data-type="notes"] [data-act^="nt.item|"]'), width + ': Tab reaches an item'); await p.keyboard.press('Enter'); await p.waitForSelector('.sheet [data-key="edit"], .sheet [data-key="add"]'); await p.waitForTimeout(700);
    await p.keyboard.press('Escape'); await p.waitForTimeout(700);
    ok(await tabTo('.sheet [data-key="add"]'), width + ': Tab reaches the add field in the sheet'); await p.keyboard.type('Keyboard item'); await p.keyboard.press('Enter'); await p.waitForTimeout(1200);
    ok(await p.evaluate((id) => window.__notes.engine.itemsOf(id).some((x) => x.t === 'Keyboard item'), ids.list), width + ': Enter adds the item');
    n = await done(); ok(await tabTo('.sheet .nt-it:not(.done) .tick'), width + ': Tab reaches a tick in the sheet'); const k = await p.evaluate(() => document.activeElement.closest('li').dataset.k); await p.keyboard.press('Enter'); await p.waitForTimeout(1200);
    ok(await done() === n + 1, width + ': Enter ticks it'); ok(await p.evaluate((k) => document.activeElement && document.activeElement.closest('li')?.dataset.k === k, k), width + ': focus stays on the ticked row');
    ok(await p.evaluate(() => !!document.activeElement.closest('.sheet')), width + ': focus stays in the sheet');
    // drag the first open item below the third
    const order = () => p.evaluate((id) => window.__notes.engine.itemsOf(id).filter((x) => !x.done && !x.parent).map((x) => x.id), ids.list);
    const before = await order(), box = async (id) => (await p.locator(`.sheet li[data-k="${id}"] .nt-grip`).boundingBox());
    await p.locator(`.sheet li[data-k="${before[0]}"]`).scrollIntoViewIfNeeded(); const a = await box(before[0]), c = await box(before[2]);
    await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down(); await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2 + 20, { steps: 4 }); await p.mouse.move(c.x + c.width / 2, c.y + c.height / 2, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(1500);
    const after = await order(); ok(after.indexOf(before[0]) === 2, width + ': dragging by the grip moves the item', `${after.indexOf(before[0])}`);
    ok(await p.locator('.sheet [data-key="edit"]').count() === 0, width + ': the drag is not also a tap'); ok(await p.locator('.toast-action').count() === 1, width + ': with Undo'); await p.locator('.toast-action').click(); await p.waitForTimeout(1200); ok(JSON.stringify(await order()) === JSON.stringify(before), width + ': Undo puts it back');
    await p.locator(`.sheet li[data-k="${before[0]}"] .nt-grip`).click(); await p.waitForTimeout(900); ok(await p.locator('.sheet [data-key="edit"]').count() === 1, width + ': a tap on the grip still opens the item tools');
    await p.emulateMedia({ reducedMotion: 'reduce' });
    ok(await p.evaluate(() => [...document.querySelectorAll('.sheet[data-app="notes"] *, .widget[data-type="notes"] *')].every((el) => { const s = getComputedStyle(el); return s.transitionDuration.split(',').every((x) => parseFloat(x) === 0) && s.animationName === 'none'; })), width + ': reduced motion stops all movement');
    ok(!errs.length, width + ': no JS errors', JSON.stringify(errs.slice(0, 3))); await b.close();
  }
  console.log('TOTAL', fails, 'FAIL'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
