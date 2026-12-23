// Real browser, made-up data: a reminder at a chosen time (gap 4) and earlier text brought back from History (gap 12), each with Undo; 390 and 1440.
// Run: bash tools/ci/lock.sh node features/notes/test/remind-versions.js
const srv = require('../../../tools/test/srv');
let fails = 0; const ok = (n, v, m = '') => { console.log((v ? 'PASS ' : 'FAIL ') + n + (v ? '' : ' ' + m)); if (!v) fails++; };
const S = '.sheet.wsheet:not(.is-leaving) ';
(async () => {
  for (const W of [390, 1440]) {
    const lap = W > 700;
    const { b, p, errs } = await srv({ page: `features/notes/dev.html?widgets=notes:L${lap ? '&lap=1' : ''}`, viewport: { width: W, height: 900 }, touch: !lap, wait: 1500 });
    try {
      await p.waitForFunction(() => window.__notes, null, { timeout: 20000 });
      const E = (f, a) => p.evaluate(f, a), T = () => p.waitForTimeout(600);
      const undo = async (text) => { const t = p.locator(`.toast:not(.is-leaving):has-text("${text}")`).last(); await t.waitFor({ timeout: 8000 }); await t.locator('button:has-text("Undo")').click(); await T(); };
      const id = await E(async () => { const e = window.__notes.engine, r = await e.newList({ title: 'Bills', due: '2030-01-10', remind: 'day' }); return r.ids.find((x) => e.headOf(x)); });
      await E((x) => window.__notes.widget.show('due', { id: x }), id); await T();
      const f = p.locator(S + '[data-chg^="nt.remat|"]'); ok(`${W}: the reminder time field shows with a reminder on`, await f.count() === 1);
      await f.fill('18:30'); await f.dispatchEvent('change'); await T();
      ok(`${W}: the reminder is at 18:30`, (await E((x) => window.__notes.engine.headOf(x).remindAt, id)) === '18:30');
      await undo('Reminder at 18:30'); ok(`${W}: Undo puts 9:00 back`, !(await E((x) => window.__notes.engine.headOf(x).remindAt, id)));
      const nid = await E(async () => { const e = window.__notes.engine, r = await e.newList({ title: 'Speech', type: 'note', html: '<div>first draft</div>' }), i = r.ids.find((x) => e.headOf(x)); await e.setHtml(i, '<div>second draft</div>'); return i; });
      await E((x) => window.__notes.widget.show('history', { id: x }), nid); await T();
      ok(`${W}: History lists the earlier text`, await p.locator(S + '.row:has-text("first draft")').count() === 1);
      await p.click(S + `[data-act^="nt.verback|${nid}|"]`); await T();
      ok(`${W}: Bring back puts the earlier text in the note`, (await E((x) => window.__notes.engine.headOf(x).html, nid)) === '<div>first draft</div>');
      await undo('Brought back the earlier text'); ok(`${W}: Undo goes back to the newer text`, (await E((x) => window.__notes.engine.headOf(x).html, nid)) === '<div>second draft</div>');
      if (process.env.CI_SHOTS) { await E((x) => window.__notes.widget.show('history', { id: x }), nid); await T(); await p.screenshot({ path: process.env.CI_SHOTS + `/notes-versions-${W}.png` }); await E((x) => window.__notes.widget.show('due', { id: x }), id); await T(); await p.screenshot({ path: process.env.CI_SHOTS + `/notes-remind-time-${W}.png` }); }
      ok(`${W}: no JS errors`, !errs.length, errs.join(' | '));
    } catch (e) { ok(`${W}: ran`, false, e.message.split('\n')[0]); }
    await b.close();
  }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
