// A tick far down a 500-item list changes that row and the counts, nothing else, and makes no task over 50 ms at 4x CPU.
// Run: NODE_PATH=$(npm root -g) node features/notes/test/tick.js
const srv = require('../../../tools/test/srv');
let fails = 0; const ok = (c, name, extra = '') => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + name + (extra ? ' ' + extra : '')); };
(async () => {
  const { b, p, errs } = await srv({ page: 'features/notes/dev.html?widgets=notes:L&many=500', viewport: { width: 390, height: 844 }, touch: true, wait: 0 });
  const c = await p.context().newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.waitForFunction(() => window.__notes && document.querySelector('.widget[data-state="ready"]') && window.__notes.engine.heads().length > 0, null, { timeout: 60000 }); await p.waitForTimeout(2000);
  const id = await p.evaluate(() => window.__notes.engine.heads().find((h) => window.__notes.engine.itemsOf(h.id).length > 100).id);
  await p.evaluate((id) => window.__notes.widget.show('note', { id }), id);
  await p.waitForFunction(() => document.querySelectorAll('.sheet .nt-items > li.nt-it').length === 500 && !document.querySelector('.sheet').dataset.filling, null, { timeout: 120000 });
  await p.evaluate(() => { document.querySelector('.sheet-body').scrollTop = 6000; }); await p.waitForTimeout(2000);
  await p.evaluate(() => { window.__lt = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push(Math.round(e.duration)))).observe({ type: 'longtask' });
    window.__rows = new Set(); new MutationObserver((ms) => ms.forEach((m) => { for (const n of [m.target, ...m.addedNodes, ...m.removedNodes]) { const li = (n.nodeType === 1 ? n : n.parentElement)?.closest('li.nt-it'); if (li) window.__rows.add(li.dataset.k); } })).observe(document.querySelector('.sheet-body'), { subtree: true, childList: true, attributes: true, characterData: true }); });
  const state = () => p.evaluate((id) => { const e = window.__notes.engine, want = e.rowsOf(id).map((r) => (r.item || r.it).id), have = [...document.querySelectorAll('.sheet .nt-items > li.nt-it')].map((l) => l.dataset.k), done = e.itemsOf(id).filter((x) => x.done).length;
    return { order: JSON.stringify(want) === JSON.stringify(have), rows: have.length, done, shown: document.querySelectorAll('.sheet li.nt-it.done').length, count: document.querySelector('.sheet .nt-prog').lastElementChild.textContent, untick: !document.querySelector('.sheet [data-act^="nt.untick|"]').disabled, y: document.querySelector('.sheet-body').scrollTop }; }, id);
  const next = () => p.evaluate(() => { const b = document.querySelector('.sheet-body').getBoundingClientRect(); return [...document.querySelectorAll('.sheet .nt-items > li.nt-it')].find((li) => li.getBoundingClientRect().top > b.top + 80 && !li.classList.contains('done')).dataset.k; });
  // scrolling the whole list, top to bottom, makes no long task either
  await p.evaluate(() => { window.__lt.length = 0; });
  for (let y = 0; y <= 26000; y += 650) { await p.evaluate((y) => { document.querySelector('.sheet-body').scrollTop = y; }, y); await p.waitForTimeout(60); }
  await p.waitForTimeout(600); ok(!(await p.evaluate(() => window.__lt.length)), 'scrolling the 500 rows: no task over 50 ms', JSON.stringify(await p.evaluate(() => window.__lt)));
  await p.evaluate(() => { document.querySelector('.sheet-body').scrollTop = 6000; }); await p.waitForTimeout(1500);
  const all = [];
  for (let i = 0; i < 10; i++) {
    const k = await next(); await p.waitForTimeout(300);
    const y0 = await p.evaluate(() => { window.__lt.length = 0; window.__rows.clear(); return document.querySelector('.sheet-body').scrollTop; });
    await p.locator(`.sheet li[data-k="${k}"] .tick`).click(); await p.waitForTimeout(1500);
    const r = await p.evaluate(() => ({ lt: window.__lt.slice(), rows: [...window.__rows] })), s = await state(); all.push(...r.lt);
    ok(r.rows.length === 1 && r.rows[0] === k, `tick ${i + 1}: only the ticked row changed`, r.rows.length === 1 ? '' : JSON.stringify(r.rows.slice(0, 5)));
    ok(s.order && s.done === i + 1 && s.shown === i + 1 && s.count === `${i + 1} of 500 ticked` && s.untick && Math.abs(s.y - y0) < 2, `tick ${i + 1}: order, counts and place are right`, JSON.stringify(s));
    ok(!r.lt.length, `tick ${i + 1}: no task over 50 ms`, JSON.stringify(r.lt));
  }
  console.log('long tasks over 10 ticks', JSON.stringify(all));
  // Undo takes the last one back the same way
  await p.evaluate(() => { window.__rows.clear(); window.__lt.length = 0; }); await p.locator('.toast-action').click(); await p.waitForTimeout(1500);
  let s = await state(); ok(s.order && s.done === 9 && s.count === '9 of 500 ticked' && await p.evaluate(() => window.__rows.size) === 1, 'Undo puts that row back and only that row changes', JSON.stringify(s));
  ok(!(await p.evaluate(() => window.__lt.length)), 'Undo: no task over 50 ms', JSON.stringify(await p.evaluate(() => window.__lt)));
  // untick a ticked row (at the end of the list)
  const last = await p.evaluate(() => [...document.querySelectorAll('.sheet .nt-items > li.nt-it')].pop().dataset.k);
  await p.locator(`.sheet li[data-k="${last}"] .tick`).click(); await p.waitForTimeout(1500); s = await state(); ok(s.order && s.done === 8 && s.count === '8 of 500 ticked', 'an untick moves it back', JSON.stringify(s));
  // Hide: the ticked row leaves and the hidden line counts it
  await p.locator('.sheet [data-act="nt.hide|' + id + '|hide"], .sheet [data-act="nt.hide|hide"], .sheet [data-act$="|hide"]').first().click(); await p.waitForTimeout(2500); await p.waitForFunction(() => !document.querySelector('.sheet').dataset.filling, null, { timeout: 60000 });
  const k = await p.evaluate(() => document.querySelector('.sheet .nt-items > li.nt-it').dataset.k); await p.locator(`.sheet li[data-k="${k}"] .tick`).click(); await p.waitForTimeout(1500);
  s = await state(); const line = await p.evaluate(() => document.querySelector('.sheet .nt-hid span')?.textContent);
  ok(s.order && s.shown === 0 && line === '9 ticked hidden', 'Hide: the row goes and the hidden line counts it', JSON.stringify({ ...s, line }));
  ok(!errs.length, 'no JS errors', JSON.stringify(errs.slice(0, 3)));
  console.log('TOTAL', fails, 'FAIL'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
