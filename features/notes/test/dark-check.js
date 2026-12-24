// Dark mode on the gap screens (2026-12-23): History with earlier text, the reminder time field, folders, a note with headings, a checklist and a table.
// Real pixels: tools/test/lib/contrast.js (4.5:1, 3:1 for large text) at 390 and 1440, light and dark. Run: bash tools/ci/lock.sh node features/notes/test/dark-check.js
const srv = require('../../../tools/test/srv'), contrast = require('../../../tools/test/lib/contrast');
let fails = 0; const ok = (n, v, m = '') => { console.log((v ? 'PASS ' : 'FAIL ') + n + (v ? '' : ' ' + m)); if (!v) fails++; };
const SH = '.sheet.wsheet:not(.is-leaving) ';
(async () => {
  for (const theme of ['light', 'dark']) for (const W of [390, 1440]) {
    const { b, p, errs } = await srv({ page: 'features/notes/dev.html?widgets=notes:L' + (theme === 'dark' ? '&theme=dark' : ''), viewport: { width: W, height: 900 } });
    try {
      ok(`${theme} ${W}: the page is in ${theme}`, (await p.evaluate(() => document.documentElement.dataset.theme)) === theme);
      await p.evaluate(require('../../../tools/test/lib/inpage'));
      const check = async (what, sel) => { await p.locator(sel).first().scrollIntoViewIfNeeded(); await p.waitForTimeout(250); const r = await contrast(p); ok(`${theme} ${W}: ${what} readable (${r.total} texts)`, !r.fails.length && r.total > 0, r.fails.slice(0, 4).join('; '));
        if (process.env.CI_SHOTS) await p.screenshot({ path: `${process.env.CI_SHOTS}/notes-${what.replace(/\W+/g, '-')}-${theme}-${W}.png` }); };
      await p.waitForFunction(() => window.__notes, null, { timeout: 20000 }); const E = (f, a) => p.evaluate(f, a), T = () => p.waitForTimeout(600);
      const nid = await E(async () => { const e = window.__notes.engine, r = await e.newList({ title: 'Speech', type: 'note', html: '<h2>Opening</h2><div>first draft</div><ul class="chk"><li class="done">thank the hosts</li><li>jokes</li></ul><table><tbody><tr><th>Part</th><th>Minutes</th></tr><tr><td>Intro</td><td>2</td></tr></tbody></table>' }), i = r.ids.find((x) => e.headOf(x)); await e.setHtml(i, '<h2>Opening</h2><div>second draft</div><ul class="chk"><li class="done">thank the hosts</li><li>jokes</li></ul><table><tbody><tr><th>Part</th><th>Minutes</th></tr><tr><td>Intro</td><td>2</td></tr></tbody></table>'); await e.moveToFolder(i, 'Work/Talks'); return i; });
      await E((x) => window.__notes.widget.show('note', { id: x }), nid); await T(); await check('note with heading, checklist and table', SH + '.nt-ed');
      await E((x) => window.__notes.widget.show('history', { id: x }), nid); await T(); await check('History earlier text', SH + '[data-act^="nt.verback|"]');
      const lid = await E(async () => { const e = window.__notes.engine, r = await e.newList({ title: 'Bills', due: '2030-01-10', remind: 'day' }); return r.ids.find((x) => e.headOf(x)); });
      await E((x) => window.__notes.widget.show('due', { id: x }), lid); await T(); await check('reminder time field', SH + '[data-chg^="nt.remat|"]');
      await E(() => window.__notes.widget.show('folders', {})); await T(); await check('Folders sheet', SH + '[data-act^="nt.fold.open|"]');
      await E(() => window.__notes.widget.show('smart', {})); await T(); await check('smart folder form', SH + '[data-act="nt.smart.save"]');
      ok(`${theme} ${W}: no JS errors`, !errs.length, errs.join(' | '));
    } catch (e) { ok(`${theme} ${W}: ran`, false, e.message.split('\n')[0]); }
    await b.close();
  }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
