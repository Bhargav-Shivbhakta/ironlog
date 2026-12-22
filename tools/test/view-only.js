#!/usr/bin/env node
// Switch person onto a partner who only lets me look (?partneredit=0): To-Do and Notes offer no add and no change, on Today, in their sheets and in Add; with edit they do.
//   node tools/test/view-only.js
const srv = require('./srv');
let bad = 0; const check = (ok, what, d) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + what + (ok || !d ? '' : ' | ' + JSON.stringify(d))); };
const PARTS = '.widget[data-type="todo"],.widget[data-type="notes"]';
const CHANGES = '[data-act^="td.add"],[data-act^="td.new"],[data-act^="td.tick"],[data-act^="td.rowmenu"],[data-act^="nt.tick"],[data-act^="nt.new"],[data-act^="nt.add"],form[data-form^="td.add"],form[data-form^="nt.additem"],input[data-in^="td.add"]';
const count = (p) => p.evaluate(([parts, ch]) => ({ parts: document.querySelectorAll(parts).length, changes: [...document.querySelectorAll(parts)].reduce((n, w) => n + w.querySelectorAll(ch).length, 0), notes: document.querySelectorAll('[data-view-only]').length, add: document.querySelectorAll('[data-act="quick.open"]').length, bar: (document.querySelector('.view-bar') || {}).textContent || '' }), [PARTS, CHANGES]);
(async () => {
  // the laptop's Today holds both widgets at once; a phone deals them over pages, so it is checked on the two apps' own doors
  const PAGES = [[1440, 'app/index.html?widgets=todo:L,notes:L', 2], [390, 'app/todo/index.html?w=1', 1], [390, 'app/notes/index.html?w=1', 1]];
  for (const [width, page, want] of PAGES) for (const level of ['view', 'edit']) {
    if (page.startsWith('app/notes') && !require('fs').existsSync(require('path').join(__dirname, '../../app/notes/index.html'))) continue;
    const q = page + (level === 'view' ? '&partneredit=0' : '');
    const { b, p, errs } = await srv({ page: q, viewport: { width, height: 900 }, touch: width <= 700, wait: 2500 });
    await p.evaluate(() => { localStorage.setItem('hub.switchPerson', '1'); localStorage.setItem('hub.viewAs', 'sam'); });
    await p.reload(); await p.waitForSelector('#app-root[data-ready]', { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(4000);
    const c = await count(p), tag = ` (${level}, ${width}, ${page.split('?')[0]})`;
    check(c.parts >= want && /Showing Sam/.test(c.bar), 'their day shows' + tag, c);
    if (level === 'view') {
      check(c.changes === 0, 'no add or change control in To-Do or Notes' + tag, c); check(c.notes >= want && /only view/.test(c.bar), 'says it can only be viewed' + tag, c); check(c.add === 0, 'no Add button' + tag, c);
      const open = p.locator('.widget[data-type="notes"] [data-act^="nt.search"],.widget[data-type="notes"] [data-act^="nt.pick"],.widget[data-type="notes"] [data-act^="nt.sheet"]').first();
      if (await open.count()) { await open.click(); await p.waitForTimeout(1500);
        const s = await p.evaluate((ch) => { const el = document.querySelector('.sheet'); return el && { changes: el.querySelectorAll(ch + ',form,[data-act^="nt.del"]').length, fields: [...el.querySelectorAll('input:not([type="search"]),textarea')].filter((i) => !i.readOnly && !i.disabled).length }; }, CHANGES);
        check(!!s && s.changes === 0 && s.fields === 0, 'the Notes sheet offers no change' + tag, s);
      }
    } else check(c.changes > 0 && c.notes === 0, 'with edit, the controls are there' + tag, c);
    check(!errs.length, 'no JS errors' + tag, errs.slice(0, 3));
    await b.close();
  }
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
