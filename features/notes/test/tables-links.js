// Real browser, made-up data (gap 10, 2026-12-23): a table from the Table menu, Tab between cells, Tab adds a row, Tab on an empty last row
// leaves the table, add a column, a pasted Markdown table; a [[Note#Heading]] link opens the note at that heading. 390 and 1440.
// Run: bash tools/ci/lock.sh node features/notes/test/tables-links.js
const srv = require('../../../tools/test/srv');
let fails = 0; const ok = (n, v, m = '') => { console.log((v ? 'PASS ' : 'FAIL ') + n + (v ? '' : ' ' + m)); if (!v) fails++; };
(async () => {
  for (const W of [390, 1440]) {
    const lap = W > 700;
    const { b, p, errs } = await srv({ page: `features/notes/dev.html?widgets=notes:L${lap ? '&lap=1' : ''}`, viewport: { width: W, height: 900 }, touch: !lap, wait: 1500 });
    try {
      await p.waitForFunction(() => window.__notes, null, { timeout: 20000 });
      const E = (f, a) => p.evaluate(f, a), T = (ms = 900) => p.waitForTimeout(ms);
      const id = await E(async () => { const e = window.__notes.engine; return (await e.newList({ title: 'Budget talk', type: 'note', html: '<div>start</div>' })).ids.find((x) => e.headOf(x)); });
      const html = () => T().then(() => E((x) => window.__notes.engine.headOf(x).html, id));
      await E((x) => window.__notes.widget.show('note', { id: x }), id);
      const ed = p.locator('.nt-ed[contenteditable="true"]').first(); await ed.waitFor({ timeout: 8000 }); await ed.click(); await p.keyboard.press('Control+End');
      await p.selectOption(':is(.sheet,.nt-lap) select[data-chg="nt.table"]', 'insert'); await T(300);
      await p.keyboard.type('Item', { delay: 10 }); await p.keyboard.press('Tab'); await p.keyboard.type('Cost', { delay: 10 }); await p.keyboard.press('Tab'); await p.keyboard.type('Rent', { delay: 10 });
      let h = await html(); ok(`${W}: the Table menu inserts a table and Tab moves between cells`, /<table><tbody><tr><th>Item<\/th><th>Cost<\/th><\/tr><tr><td>Rent<\/td>/.test(h), h);
      await p.keyboard.press('Tab'); await p.keyboard.type('900', { delay: 10 }); await p.keyboard.press('Tab');
      h = await html(); ok(`${W}: Tab in the last cell adds a row`, (h.match(/<tr>/g) || []).length === 3, h);
      await p.keyboard.press('Tab'); await p.keyboard.type('after', { delay: 10 });
      h = await html(); ok(`${W}: Tab on an empty last row leaves the table`, (h.match(/<tr>/g) || []).length === 2 && /<\/table>(<div>)?after/.test(h), h);
      await p.locator('.nt-ed td:has-text("Rent")').click(); await p.selectOption(':is(.sheet,.nt-lap) select[data-chg="nt.table"]', 'col'); await T(300);
      h = await html(); ok(`${W}: Add a column adds a cell to every row`, (h.match(/<t[hd]>/g) || []).length === 6, h);
      await p.selectOption(':is(.sheet,.nt-lap) select[data-chg="nt.table"]', 'delcol'); h = await html(); ok(`${W}: Delete this column takes it away`, (h.match(/<t[hd]>/g) || []).length === 4, h);
      await ed.click(); await p.keyboard.press('Control+End');
      await E(() => { const el = document.querySelector('.nt-ed[contenteditable="true"]'), dt = new DataTransfer(); dt.setData('text/plain', '| Day | Miles |\n| --- | --- |\n| Sat | 12 |'); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
      h = await html(); ok(`${W}: a pasted Markdown table becomes a table`, /<tr><th>Day<\/th><th>Miles<\/th><\/tr><tr><td>Sat<\/td><td>12<\/td><\/tr>/.test(h), h);
      const tid = await E(async () => { const e = window.__notes.engine, long = Array.from({ length: 40 }, (_, i) => '<div>line ' + i + '</div>').join('');
        await e.newList({ title: 'Trip plan', type: 'note', html: '<h2>Day one</h2>' + long + '<h2>Day two</h2><div>Hike</div>' + long });
        return (await e.newList({ title: 'Trip index', type: 'note', html: '<div>[[Trip plan#Day two]]</div>' })).ids.find((x) => e.headOf(x)); });
      await E((x) => window.__notes.widget.show('links', { id: x }), tid); await T(600);
      await p.click('.sheet.wsheet:not(.is-leaving) [data-act^="nt.pickh|"]'); await T(1200);
      const at = await E(() => { const h = [...document.querySelectorAll('.nt-ed h2')].find((x) => x.textContent === 'Day two'); if (!h) return null; const r = h.getBoundingClientRect(), s = getSelection(); return { top: r.top, bottom: r.bottom, vh: innerHeight, inSel: !!(s.anchorNode && h.contains(s.anchorNode)) }; });
      ok(`${W}: the heading link opens the note at that heading`, at && at.top >= 0 && at.bottom <= at.vh && at.inSel, JSON.stringify(at));
      if (process.env.CI_SHOTS) await p.screenshot({ path: process.env.CI_SHOTS + `/notes-heading-link-${W}.png` });
      await E((x) => window.__notes.widget.show('note', { id: x }), id); await T(); if (process.env.CI_SHOTS) { await p.locator('.nt-ed table').first().scrollIntoViewIfNeeded(); await p.screenshot({ path: process.env.CI_SHOTS + `/notes-table-${W}.png` }); }
      ok(`${W}: no JS errors`, !errs.length, errs.join(' | '));
    } catch (e) { ok(`${W}: ran`, false, e.message.split('\n')[0]); }
    await b.close();
  }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
