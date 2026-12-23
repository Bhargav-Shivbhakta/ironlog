// Real browser, made-up data (gap 3, 2026-12-23): make a folder, file a note in it, open the folder, make a smart folder and open it, remove the
// folder; Undo on the toast after each change puts it back. Phone sheet (390) and laptop (1440).
// Run: bash tools/ci/lock.sh node features/notes/test/folders-ui.js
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
      await E(() => window.__notes.widget.show('folders', {})); await T();
      await p.fill(S + '[aria-label="Name a new folder"]', 'Home'); await p.click(S + '[data-form="nt.fold.new|"] button[type=submit]'); await T();
      ok(`${W}: a new folder is listed`, await p.locator(S + '[data-act="nt.fold.open|Home"]').count() === 1);
      await undo('Made the folder Home'); ok(`${W}: Undo takes the new folder away`, (await E(() => window.__notes.engine.folderTree().length)) === 0);
      const id = await E(() => window.__notes.engine.heads().find((h) => h.title === 'Ideas').id);
      await E((x) => window.__notes.widget.show('folderpick', { id: x }), id); await T();
      await p.fill(S + '[data-form^="nt.fold.newmove|"] input', 'Trips/Summer'); await p.click(S + '[data-form^="nt.fold.newmove|"] button[type=submit]'); await T();
      ok(`${W}: the note is filed in a new folder inside a folder`, (await E((x) => window.__notes.engine.folderOf(x), id)) === 'Trips/Summer');
      await E(() => window.__notes.widget.show('folders', {})); await T();
      ok(`${W}: the folder and the one inside it are both listed`, await p.locator(S + '[data-act="nt.fold.open|Trips"]').count() === 1 && await p.locator(S + '[data-act="nt.fold.open|Trips/Summer"]').count() === 1);
      await p.click(S + '[data-act="nt.fold.open|Trips"]'); await T();
      ok(`${W}: opening the folder lists the note in it`, await p.locator(S + `[data-act="nt.pick|${id}"]`).count() === 1);
      await p.click(S + '[data-act="nt.fold.del|Trips"]'); await T();
      ok(`${W}: removing the folder leaves the note in no folder`, (await E((x) => window.__notes.engine.folderOf(x), id)) === null);
      await undo('Removed the folder'); ok(`${W}: Undo puts the note back in its folder`, (await E((x) => window.__notes.engine.folderOf(x), id)) === 'Trips/Summer');
      await E(() => window.__notes.widget.show('smart', {})); await T();
      await p.fill(S + '[aria-label="Name of the smart folder"]', 'Left to buy'); await p.click(S + '[data-chg="nt.smart.f|left"]'); await T();
      const found = await p.locator(S + '.nt-foot:has-text("found now")').innerText();
      await p.click(S + '[data-act="nt.smart.save"]'); await T();
      const n = await E(() => { const e = window.__notes.engine, s = e.smartFolders()[0]; return s ? e.smartItems(s.id).length : -1; });
      ok(`${W}: the smart folder opens with what it finds (${found})`, n > 0 && found.startsWith(n + ' ') && await p.locator(S + '.row').count() >= n, n + ' / ' + found);
      await undo('Made the smart folder'); ok(`${W}: Undo removes the smart folder`, (await E(() => window.__notes.engine.smartFolders().length)) === 0);
      ok(`${W}: no JS errors`, !errs.length, errs.join(' | '));
    } catch (e) { ok(`${W}: ran`, false, e.message.split('\n')[0]); }
    await b.close();
  }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
