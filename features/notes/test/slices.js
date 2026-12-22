// A 500-item list arrives in slices: the first screenful at once, scroll and find-in-page keep working meanwhile, every row ends up in the page,
// and a tick, an edit far down the list and Hide work during and after. Run: NODE_PATH=$(npm root -g) node features/notes/test/slices.js
const srv = require('../../../tools/test/srv');
let fails = 0; const ok = (c, name, extra = '') => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + name + (extra ? ' ' + extra : '')); };
(async () => {
  const { b, p, errs } = await srv({ page: 'features/notes/dev.html?widgets=notes:L&many=500', viewport: { width: 390, height: 844 }, touch: true, wait: 0 });
  const c = await p.context().newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.waitForFunction(() => window.__notes && document.querySelector('.widget[data-state="ready"]') && window.__notes.engine.heads().length > 0, null, { timeout: 60000 }); await p.waitForTimeout(2000);
  const id = await p.evaluate(() => window.__notes.engine.heads().find((h) => window.__notes.engine.itemsOf(h.id).length > 100).id);
  const n = await p.evaluate((id) => window.__notes.engine.itemsOf(id).length, id);
  const rows = () => p.locator('.sheet .nt-items > li.nt-it').count(), filling = () => p.evaluate(() => !!document.querySelector('.sheet').dataset.filling);
  const done = () => p.waitForFunction(() => !document.querySelector('.sheet').dataset.filling, null, { timeout: 120000 });
  await p.evaluate((id) => window.__notes.widget.show('note', { id }), id);
  const early = await rows(); ok(early >= 8 && early < n && await filling(), 'the first screenful is there while the rest arrives', `${early} of ${n}`);
  ok(await p.locator('.sheet [data-key="add"]').count() === 1, 'the add field is there too');
  await p.evaluate(() => { const b = document.querySelector('.sheet-body'); b.scrollTop = 200; });
  const top0 = await p.evaluate(() => document.querySelector('.sheet .nt-items').getBoundingClientRect().top);
  await p.waitForFunction((m) => document.querySelectorAll('.sheet .nt-items > li.nt-it').length > m, early + 40, { timeout: 60000 });
  const top1 = await p.evaluate(() => document.querySelector('.sheet .nt-items').getBoundingClientRect().top);
  ok(Math.abs(top1 - top0) < 2, 'the scroll position holds while rows arrive', `${top0} → ${top1}`);
  const early40 = await p.evaluate(() => { const t = [...document.querySelectorAll('.sheet .nt-items .tt')][30].textContent; getSelection().removeAllRanges(); return { t, found: window.find(t, false, false, true) }; });
  ok(early40.found && await filling(), 'find in page finds an arrived row during the fill', early40.t);
  await done(); ok(await rows() === n, 'every row ends up in the page', `${await rows()} of ${n}`);
  const last = await p.evaluate(() => { const t = [...document.querySelectorAll('.sheet .nt-items .tt')].pop().textContent; getSelection().removeAllRanges(); document.querySelector('.sheet-body').scrollTop = 0; return { t, found: window.find(t, false, false, true), y: document.querySelector('.sheet-body').scrollTop }; });
  ok(last.found && last.y > 1000, 'find in page finds the last row and scrolls to it', `${last.t} scrollTop ${last.y}`);
  // a tick far down keeps the place
  await p.evaluate(() => { document.querySelector('.sheet-body').scrollTop = 6000; window.__lt = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push(Math.round(e.duration)))).observe({ type: 'longtask' }); });
  await p.waitForTimeout(800);
  const k = await p.evaluate(() => { const b = document.querySelector('.sheet-body').getBoundingClientRect(); return [...document.querySelectorAll('.sheet .nt-items > li.nt-it')].find((li) => li.getBoundingClientRect().top > b.top + 80 && !li.classList.contains('done')).dataset.k; });
  const y0 = await p.evaluate(() => document.querySelector('.sheet-body').scrollTop);
  await p.locator(`.sheet li[data-k="${k}"] .tick`).click();
  await p.waitForFunction(([id, k]) => window.__notes.engine.itemsOf(id).find((x) => x.id === k).done, [id, k]); await p.waitForTimeout(1500); await done();
  const y1 = await p.evaluate(() => document.querySelector('.sheet-body').scrollTop);
  ok(await rows() === n && Math.abs(y1 - y0) < 80, 'a tick keeps every row and the place', `scrollTop ${y0} → ${y1}`);
  ok(await p.evaluate((k) => { const li = [...document.querySelectorAll('.sheet .nt-items > li.nt-it')]; const i = li.findIndex((x) => x.dataset.k === k); return i > li.length - 10 && li[i].classList.contains('done'); }, k), 'the ticked row sinks to the end');
  console.log('long tasks around that tick', JSON.stringify(await p.evaluate(() => window.__lt.slice())));
  // edit a row far down
  const far = await p.evaluate(() => [...document.querySelectorAll('.sheet .nt-items > li.nt-it')][400].dataset.k);
  await p.locator(`.sheet li[data-k="${far}"] .nt-txt`).click(); await p.waitForSelector('.sheet [data-key="edit"]'); await done();
  await p.locator('.sheet [data-key="edit"]').fill('Edited far down'); await p.keyboard.press('Enter'); await p.waitForTimeout(1500); await done();
  ok(await p.evaluate(([id, k]) => window.__notes.engine.itemsOf(id).find((x) => x.id === k).text === 'Edited far down' || window.__notes.engine.itemsOf(id).find((x) => x.id === k).t === 'Edited far down', [id, far]), 'an item far down can be edited');
  ok(await p.locator('.sheet .nt-items .tt', { hasText: 'Edited far down' }).count() === 1, 'and shows');
  // close and open again, tap while it is still arriving
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.querySelector('.sheet'));
  await p.evaluate((id) => window.__notes.widget.show('note', { id }), id);
  const first = await p.evaluate(() => document.querySelector('.sheet .nt-items > li.nt-it:not(.done)').dataset.k);
  await p.locator(`.sheet li[data-k="${first}"] .tick`).click(); await p.waitForTimeout(1500); await done();
  ok(await rows() === n && await p.locator('.sheet [data-key="add"]').count() === 1 && await p.evaluate(([id, k]) => window.__notes.engine.itemsOf(id).find((x) => x.id === k).done, [id, first]), 'a tick during the fill: saved, and the sheet is complete', `${await rows()} of ${n}`);
  // close while arriving: nothing breaks
  await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.querySelector('.sheet')); await p.evaluate((id) => window.__notes.widget.show('note', { id }), id); await p.keyboard.press('Escape'); await p.waitForTimeout(2000);
  ok(await p.locator('.sheet').count() === 0, 'closing during the fill is clean');
  ok(!errs.length, 'no JS errors', JSON.stringify(errs.slice(0, 3)));
  console.log('TOTAL', fails, 'FAIL'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
