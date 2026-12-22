// Door ready and daily actions with five years of made-up data (600 lists and notes, 7,500 items), 4x slower CPU. Run: NODE_PATH=$(npm root -g) node features/notes/test/years.js
const srv = require('../../../tools/test/srv');
(async () => {
  for (const years of [0, 5]) {
    const { b, p } = await srv({ page: `features/notes/dev.html?widgets=notes:L${years ? '&years=' + years : ''}`, viewport: { width: 390, height: 844 }, touch: true, wait: 0 });
    const c = await p.context().newCDPSession(p); await p.waitForSelector('.widget[data-state="ready"]', { timeout: 120000 }); await c.send('Emulation.setCPUThrottlingRate', { rate: 4 }); await p.waitForTimeout(3000);
    const r = await p.evaluate(async () => {
      const N = window.__notes, E = N.engine, lt = [], frame = () => new Promise((s) => requestAnimationFrame(() => requestAnimationFrame(s)));
      new PerformanceObserver((l) => l.getEntries().forEach((e) => lt.push(Math.round(e.duration)))).observe({ type: 'longtask' });
      const time = async (f) => { lt.length = 0; const t = performance.now(); await f(); await frame(); const ms = Math.round(performance.now() - t); await new Promise((s) => setTimeout(s, 300)); return { ms, longest: Math.max(0, ...lt) }; };
      const load = await time(() => E.load()), widget = await time(() => N.widget.refresh()), all = await time(() => N.widget.show('all', { tab: 'lists', q: '' }));
      const search = await time(async () => { E.search('oranges'); }), id = E.ordered('edit').find((h) => h.type === 'list').id, open = await time(() => N.widget.show('note', { id }));
      return { records: E.ordered('edit').length, load, widgetRedraw: widget, openAll: all, search, openList: open };
    });
    console.log(JSON.stringify({ years, ...r })); await b.close();
  }
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
