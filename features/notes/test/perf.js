// Size and speed of Notes on the dev page. Own JS bytes are counted from the responses; the profile tool (tools/perf/profile.js) opens whole app doors and Notes has none yet, so this is the Notes-only equivalent.
// Run: NODE_PATH=$(npm root -g) node features/notes/test/perf.js        (4x CPU = a mid phone)
const srv = require('../../../tools/test/srv'); const fs = require('fs');
const run = async (rate, many) => {
  const { b, p } = await srv({ page: `features/notes/dev.html?widgets=notes:L&many=${many}`, viewport: { width: 390, height: 844 }, touch: true, wait: 0 });
  const c = await p.context().newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate });
  const seen = []; p.on('response', (r) => { const u = r.url(); if (/\/(features\/notes|engines\/notes)\/.*\.js/.test(u)) seen.push([u, Date.now()]); });
  await p.evaluate(() => { window.__lt = []; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true }); } catch (e) { /* no longtask */ } });
  await p.waitForFunction(() => window.__notes && document.querySelector('.widget[data-state="ready"]') && window.__notes.engine.heads().length > 0, null, { timeout: 60000 }); await p.waitForTimeout(400);
  const first = (await p.evaluate(() => performance.getEntriesByType('resource').map((x) => x.name))).filter((u) => /(features|engines)\/notes\//.test(u) && /\.js/.test(u)); const size = (urls) => urls.reduce((n, u) => { const f = require('path').join(__dirname, '../../..', new URL(u).pathname); return n + (fs.existsSync(f) ? fs.statSync(f).size : 0); }, 0);
  const widgetFiles = first.filter((u) => /features\/notes\/(register|widget|views|model|html|fit)\.js/.test(u)), engineFiles = first.filter((u) => /engines\/notes\//.test(u));
  const t0 = await p.evaluate(() => performance.now()); const r = { rate, many, widgetKB: +(size(widgetFiles) / 1024).toFixed(1), engineKB: +(size(engineFiles) / 1024).toFixed(1), featuresAtFirstPaintKB: +(size(first.filter((u) => /features\/notes\//.test(u))) / 1024).toFixed(1) }; void t0;
  // open the 500-item list: tap its title, time until the sheet shows its rows
  const id = await p.evaluate(() => window.__notes.engine.heads().find((h) => window.__notes.engine.itemsOf(h.id).length > 100).id);
  await p.evaluate(() => { window.__lt.length = 0; }); await p.waitForTimeout(1500); // let the interactive layer load first
  const ms = await p.evaluate(async (id) => { const t = performance.now(); await window.__notes.widget.show('note', { id }); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); const first = Math.round(performance.now() - t);
    while (document.querySelector('.sheet').dataset.filling) await new Promise((r) => setTimeout(r, 50)); await new Promise((r) => setTimeout(r, 500)); return { first, all: Math.round(performance.now() - t) - 500 }; }, id);
  r.openMs = ms.first; r.allRowsMs = ms.all; r.rowsDrawn = await p.locator('.sheet .nt-items > *').count(); r.longTasksOnOpen = await p.evaluate(() => window.__lt.slice());
  // one tick in the open list, to the next paint
  await p.evaluate(() => { window.__lt.length = 0; }); const tk = await p.evaluate(async (id) => { const e = window.__notes.engine, it = e.itemsOf(id).find((x) => !x.done), t = performance.now(); await e.tick(id, it.id); await window.__notes.widget.refresh(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return Math.round(performance.now() - t); }, id);
  r.tickMs = tk; r.longTasksOnTick = await p.evaluate(() => window.__lt.slice());
  // what the person sees: a real click on a tick (sheet, then widget) to the first painted frame with the tick in it, and the long tasks of all the work after it
  for (const [name, sel] of [['sheet', '.sheet .nt-it:not(.done) .tick'], ['widget', '.widget .wl:not(.done) .tick']]) {
    if (name === 'widget') { await p.keyboard.press('Escape'); await p.waitForTimeout(1200); }
    await p.evaluate((sel) => { window.__lt.length = 0; window.__tap = null; const el = document.querySelector(sel); el.addEventListener('pointerdown', () => { const t = performance.now(), seen = () => (el.getAttribute('aria-pressed') === 'true' ? requestAnimationFrame(() => setTimeout(() => { window.__tap = Math.round(performance.now() - t); }, 0)) : requestAnimationFrame(seen)); seen(); }, { once: true }); }, sel);
    await p.locator(sel).first().click(); await p.waitForFunction(() => window.__tap != null, null, { timeout: 10000 }); await p.waitForTimeout(1500);
    r[name + 'TapMs'] = await p.evaluate(() => window.__tap); r[name + 'TapLongTasks'] = await p.evaluate(() => window.__lt.slice()); }
  await b.close(); return r;
};
(async () => { for (const [rate, many] of [[1, 500], [4, 500], [4, 500], [4, 500]]) console.log(JSON.stringify(await run(rate, many))); })().catch((e) => { console.error('ERR', e.message); process.exit(1); });
