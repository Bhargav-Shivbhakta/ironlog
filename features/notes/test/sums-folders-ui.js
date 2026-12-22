// Real browser, made-up data: a typed "=" gets the answer in the note text and in the add-item field; folders inside folders open one step at a time.
const srv = require('../../../tools/test/srv'), contrast = require('../../../tools/test/lib/contrast'), R = require('../../../tools/test/lib/rules');
let fails = 0; const ok = (n, v, m = '') => { console.log((v ? 'PASS ' : 'FAIL ') + n + (v ? '' : ' ' + m)); if (!v) fails++; };
const sheet = '.sheet.wsheet:not(.is-leaving)', SHOTS = process.env.CI_SHOTS || process.env.SHOTS || '';
(async () => {
  for (const [W, theme] of [[390, 'light'], [1440, 'dark']]) {
    const lap = W > 700, tag = `${W} ${theme}`;
    const { b, p, errs } = await srv({ page: `features/notes/dev.html?widgets=notes:L&keys=1&theme=${theme}${lap ? '&lap=1' : ''}`, viewport: { width: W, height: 900 }, touch: !lap, wait: 1500 });
    try {
      await p.waitForFunction(() => window.__notes, null, { timeout: 20000 });
      await p.evaluate((t) => { if (t === 'dark') document.documentElement.dataset.theme = 'dark'; }, theme);
      const make = (o) => p.evaluate(async (x) => (await window.__notes.engine.newList(x)).ids.find((i) => window.__notes.engine.headOf(i)), o);
      const note = await make({ title: 'Split the bill', type: 'note', html: '<div>Dinner</div>' }), lst = await make({ title: 'Costs', items: ['Taxi'] });
      // a laptop opens a note in its own page, the phone in a sheet
      const open = async (id, title) => { if (!lap) return p.evaluate((x) => window.__notes.widget.show('note', { id: x }), id); await p.fill('.nt-lap .nl-search input', title); await p.waitForTimeout(600); await p.locator(`.nt-lap :text-is("${title}")`).first().click(); await p.waitForTimeout(800); };
      const at = lap ? '.nt-lap' : sheet; await open(note, 'Split the bill');
      const ed = `${at} .nt-ed`; await p.click(ed); await p.keyboard.press('Control+End'); await p.keyboard.type(' 900/3=', { delay: 20 }); await p.waitForTimeout(1500);
      ok(`${tag}: note text gets the answer`, /900\/3=300/.test(await p.locator(ed).innerText()), await p.locator(ed).innerText());
      ok(`${tag}: and it is saved`, await p.evaluate((x) => /900\/3=300/.test(window.__notes.engine.headOf(x).html), note));
      await open(lst, 'Costs');
      const add = `${at} [data-key="add"]`; await p.click(add); await p.keyboard.type('Cab 450+300=', { delay: 20 });
      ok(`${tag}: add-item field gets the answer`, (await p.inputValue(add)) === 'Cab 450+300=750', await p.inputValue(add));
      await p.keyboard.press('Enter'); await p.waitForTimeout(900);
      ok(`${tag}: the item is added with it`, await p.evaluate((x) => window.__notes.engine.itemsOf(x).some((i) => i.t === 'Cab 450+300=750'), lst));
      await p.evaluate(async ([a, c]) => { await window.__notes.engine.addTag(a, 'home / garden'); await window.__notes.engine.addTag(c, 'home/car'); }, [note, lst]);
      await p.evaluate(() => window.__notes.widget.show('folders', {}));
      const rows = () => p.locator(`${sheet} .nt-fold > button .row-title`).allInnerTexts();
      await p.waitForSelector(`${sheet} .nt-fold`);
      const home = p.locator(`${sheet} [data-act="nt.folder|home"]`);                 // the first folder starts open
      if ((await home.getAttribute('aria-expanded')) === 'true') { await home.click(); await p.waitForTimeout(600); }
      else ok(`${tag}: Home starts closed`, !(await rows()).includes('garden'));
      await home.click(); await p.waitForTimeout(600);
      let r = await rows(); ok(`${tag}: opening Home shows Car and Garden`, r.includes('car') && r.includes('garden'), r.join());
      await p.click(`${sheet} [data-act="nt.folder|home/garden"]`); await p.waitForTimeout(600);
      ok(`${tag}: Garden holds its note`, (await p.locator(sheet).innerText()).includes('Split the bill'));
      if (SHOTS) await p.screenshot({ path: `${SHOTS}/notes-folders-${W}.png` });
      await p.evaluate(require('../../../tools/test/lib/inpage'));
      const bad = [...(await contrast(p)).fails, ...(await R.targets(p)).fails, ...(await R.scroll(p)).fails];
      ok(`${tag}: folders contrast, targets, no sideways scroll`, !bad.length, bad.slice(0, 4).join('; '));
      ok(`${tag}: no page errors`, !errs.length, errs.slice(0, 3).join('; '));
    } catch (e) { ok(`${tag}: run`, false, e.message.split('\n')[0]); }
    await b.close();
  }
  console.log('sums-folders-ui TOTAL FAIL ' + fails); process.exit(fails ? 1 : 0);
})();
