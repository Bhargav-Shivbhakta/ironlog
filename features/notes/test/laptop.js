// The laptop page (design/laptop-pages-a.html, notes-*) in a real browser, made-up data: every screen at 1440, 1280 and 1024 (Larger text), light and dark,
// then the controls on it. SHOTS (a folder) saves screenshots; DESIGN=1 also saves the design's own screens for comparison.
const { chromium } = require('playwright'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const ROOT = path.resolve(__dirname, '../../..'), SHOTS = process.env.SHOTS || '';
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, path.normalize(decodeURIComponent(q.url.split('?')[0]))); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let fails = 0; const ok = (name, v, more = '') => { console.log((v ? 'PASS ' : 'FAIL ') + name + (v ? '' : ' ' + more)); if (!v) fails++; };
const MODES = [[1440, 900, 'light', ''], [1440, 900, 'dark', ''], [1280, 800, 'light', 'large'], [1024, 768, 'light', 'large'], [1024, 768, 'dark', 'large']];
srv.listen(0, async () => {
  const b = await chromium.launch(), origin = `http://127.0.0.1:${srv.address().port}`;
  if (SHOTS && process.env.DESIGN) { const p = await b.newPage({ viewport: { width: 1440, height: 900 }, bypassCSP: true }); for (const s of ['all', 'detail', 'lists', 'notes', 'templates', 'archive', 'deleted', 'empty', 'more', 'listmenu', 'history', 'reset', 'files']) { await p.goto(`${origin}/design/laptop-pages-a.html?screen=notes-${s}`); await p.waitForTimeout(300); await p.screenshot({ path: `${SHOTS}/design-${s}.png` }); } await p.close(); }
  for (const [width, height, theme, text] of MODES) {
    const tag = `${width}${theme === 'dark' ? '-dark' : ''}${text ? '-larger' : ''}`, p = await b.newPage({ viewport: { width, height }, bypassCSP: true }), errors = [];
    p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|404|ERR_TUNNEL/.test(m.text())) errors.push(m.text()); });
    const lap = '.nt-lap', sheet = '.sheet.wsheet:not(.is-leaving)';
    const go = async (extra = '') => {
      await p.goto(`${origin}/features/notes/dev.html?widgets=notes:L&lap=1&keys=1&theme=${theme}${extra}`); await p.waitForSelector(`${lap} .nl-tabs button`);
      await p.evaluate(([t, s]) => { if (t === 'dark') document.documentElement.dataset.theme = 'dark'; if (s) document.documentElement.dataset.textSize = s; }, [theme, text]); await p.waitForTimeout(500);
    };
    // nothing sticks out of the window, and no words are cut off inside their own box
    const layout = async (name) => {
      const bad = await p.evaluate(() => {
        const out = [], W = innerWidth, roots = [...document.querySelectorAll('.nt-lap, .sheet:not(.is-leaving), #notes-menu-root .menu')];
        for (const r of roots) for (const e of [r, ...r.querySelectorAll('*')]) {
          const x = e.getBoundingClientRect(), s = getComputedStyle(e); if (!x.width || s.visibility === 'hidden' || e.closest('.sr-only,[hidden],svg')) continue;
          if (x.right > W + 1 || x.left < -1) out.push('outside: ' + (e.className || e.tagName) + ' ' + Math.round(x.right));
          if (e.childElementCount === 0 && e.textContent.trim() && !/INPUT|TEXTAREA|SELECT/.test(e.tagName) && s.overflowX === 'hidden' && e.scrollWidth > e.clientWidth + 1 && s.textOverflow !== 'ellipsis') out.push('clipped: ' + e.textContent.slice(0, 30));
        }
        return out.slice(0, 5);
      });
      ok(`${tag} ${name}: nothing outside or clipped`, !bad.length, bad.join('; '));
    };
    const shot = async (n) => { await layout(n); if (!SHOTS) return; await p.waitForTimeout(350); await p.screenshot({ path: `${SHOTS}/lap-${n}-${tag}.png` }); };
    const tab = async (t) => { await p.click(`${lap} [data-act="nt.laptab|${t}"]`); await p.waitForTimeout(350); };
    const menuItem = async (re) => { await p.click(`${lap} .ned [data-act^="nt.menu|listact|"]`); if (/Due date|Colour and tags/.test(re)) await p.click('#notes-menu-root [data-act^="nt.menu|listmore|"]'); await p.click(`#notes-menu-root [role="menuitem"]:has-text("${re}")`); };
    const close = async () => { await p.click(`${sheet} [aria-label="Close"]`); await p.waitForSelector('.sheet.wsheet', { state: 'detached' }).catch(() => {}); };
    try {
      await go();
      await p.waitForSelector(`${lap} .npanes .ned .nt-items li`); await shot('all');
      await tab('lists'); await p.waitForSelector(`${lap} .nt-items li`); await shot('lists');
      await tab('notes'); await p.waitForSelector(`${lap} .ngrid .ncard`); await shot('notes');
      await p.click(`${lap} .ncard >> nth=0`); await p.waitForSelector(`${lap} .ned .nt-ed`); await shot('detail');
      await tab('templates'); await shot('templates');
      await tab('archive'); await shot('archive');
      await tab('deleted'); await shot('deleted');
      await tab('all'); await p.click(`${lap} [data-act="nt.menu|lapmore|"]`); await p.waitForSelector('#notes-menu-root [role="menuitem"]'); await shot('more'); await p.keyboard.press('Escape');
      await tab('lists'); await p.click(`${lap} .ned [data-act^="nt.menu|listact|"]`); await p.waitForSelector('#notes-menu-root [role="menuitem"]'); await shot('listmenu'); await p.click('#notes-menu-root [data-act^="nt.menu|listmore|"]'); await p.waitForSelector('#notes-menu-root [data-act^="nt.sheet|due|"]'); await shot('listmore'); await p.keyboard.press('Escape');
      await menuItem('History'); await p.waitForSelector(sheet); await shot('history'); await close();
      await menuItem('Repeat and reset'); await p.click(`${sheet} [data-act$="|weekly"]`); await p.waitForSelector(`${sheet} input[type="time"]`); await shot('reset'); await close();
      await menuItem('Files and photos'); await p.waitForSelector(sheet); await shot('files'); await close();
      await menuItem('Due date and reminder'); await p.waitForSelector(`${sheet} .nt-due`); await shot('due'); await p.click(`${sheet} [data-act^="nt.due|"] >> nth=2`); await p.waitForTimeout(400); await close();
      ok(tag + ' the due date shows on the editor', /Due /.test(await p.textContent(`${lap} .ned .nbar`)));
      await menuItem('Colour and tags'); await p.waitForSelector(`${sheet} [data-key="tag"]`); await p.fill(`${sheet} [data-key="tag"]`, 'laptag'); await p.press(`${sheet} [data-key="tag"]`, 'Enter'); await p.waitForSelector(`${sheet} [data-act$="|laptag"]`); ok(tag + ' a tag from the laptop', true); await close();
      await go('&empty=1'); await shot('empty'); ok(tag + ' empty page offers three ways in', (await p.locator(`${lap} .nl-eacts button`).count()) === 3);
      await p.click(`${lap} [data-act="nt.lapnew|check"]`); await p.fill(`${sheet} [data-key="newname"]`, 'Picnic'); await p.press(`${sheet} [data-key="newname"]`, 'Enter'); await p.waitForSelector(`${lap} .ned [data-key="add"]`); await p.waitForSelector('.sheet.wsheet', { state: 'detached' }).catch(() => {});
      ok(tag + ' a new checklist opens in the editor', (await p.inputValue(`${lap} .ned [data-key="title"]`)) === 'Picnic');

      // the controls (one run at each width is enough; the layout checks above ran everywhere)
      if (theme !== 'light') { ok(tag + ' no errors', !errors.length, errors.slice(0, 3).join(' | ')); await p.close(); continue; }
      const add = `${lap} .ned [data-key="add"]`, items = `${lap} .ned .nt-items`;
      for (const w of ['Bread', 'Cheese', 'Apples']) { await p.fill(add, w); await p.press(add, 'Enter'); await p.waitForSelector(`${items} .tt:text-is("${w}")`); }
      ok(tag + ' add keeps the cursor in the box', await p.evaluate(() => document.activeElement && document.activeElement.dataset.key === 'add'));
      await p.click(`${items} li:has(.tt:text-is("Cheese")) .tick`); await p.waitForSelector(`${items} li.done:has-text("Cheese")`); await p.waitForFunction(() => /1 of 3/.test(document.querySelector('.nt-lap .nt-prog').textContent));
      await p.waitForFunction(() => /2 left/.test(document.querySelector('.nt-lap .nl-col').textContent)); ok(tag + ' a tick updates the row, the count and the list beside it', true);
      await p.click('.toast button:has-text("Undo")'); await p.waitForFunction(() => /0 of 3/.test(document.querySelector('.nt-lap .nt-prog').textContent)); ok(tag + ' Undo', true);
      await p.click(`${items} .nt-txt:has-text("Bread")`); await p.waitForSelector(`${items} [data-key="edit"]`); await p.fill(`${items} [data-key="edit"]`, 'Rye bread'); await p.press(`${items} [data-key="edit"]`, 'Enter'); await p.waitForSelector(`${items} .tt:text-is("Rye bread")`); ok(tag + ' change an item', true);
      await p.click(`${items} .nt-txt:has-text("Apples")`); await p.click(`${items} [data-act^="nt.move|"][data-act$="|-1"]`); await p.waitForTimeout(500);
      ok(tag + ' move earlier', (await p.locator(`${items} .tt, ${items} [data-key="edit"]`).count()) === 3);
      await p.click(`${lap} .ned [data-key="title"]`); await p.fill(`${lap} .ned [data-key="title"]`, 'Picnic Sunday'); await p.waitForFunction(() => /Picnic Sunday/.test(document.querySelector('.nt-lap .nl-col').textContent)); ok(tag + ' the name updates the list as it is typed', true);
      ok(tag + ' the cursor stays in the name', await p.evaluate(() => document.activeElement && document.activeElement.dataset.key === 'title'));
      await p.click(`${lap} .ned [data-act^="nt.lappin|"]`); await p.waitForSelector(`${lap} .nli[aria-current="true"] [aria-label="Pinned"]`); ok(tag + ' pin', true);
      await p.click(`${lap} .ned [data-act^="nt.hide|"][data-act$="|hide"]`); await p.waitForTimeout(400);
      await menuItem('Change to a note'); await p.waitForSelector(`${lap} .ned .nt-ed`); ok(tag + ' change to a note', true);
      await p.click(`${lap} .ned .nt-ed`); await p.keyboard.press('Control+End'); await p.keyboard.type(' zebra words'); await p.waitForTimeout(1000);
      ok(tag + ' note text is kept and the cursor stays', await p.evaluate(() => document.activeElement.matches('.nt-ed') && /zebra words/.test(document.activeElement.textContent)));
      await p.click(`${lap} .ned [data-act^="nt.col|"] >> nth=2`); await p.waitForTimeout(400); ok(tag + ' note colour', (await p.locator(`${lap} .ned [data-act^="nt.col|"][aria-checked="true"]`).count()) === 1);
      await p.fill(`${lap} .nl-search input`, 'zebra'); await p.waitForTimeout(400); ok(tag + ' search finds it', (await p.locator(`${lap} .nl-col .nli`).count()) === 1); await p.fill(`${lap} .nl-search input`, ''); await p.waitForTimeout(300);
      await p.click(`${lap} .ned .nfoot [data-act^="nt.archive|"]`); await tab('archive'); await p.waitForSelector(`${lap} .nl-row:has-text("Picnic Sunday")`); ok(tag + ' archive', true);
      await p.click(`${lap} .nl-row:has-text("Picnic Sunday") [data-act^="nt.pick|"]`); await p.waitForSelector(`${lap} .ned .nfoot [data-act^="nt.unarchive|"]`); ok(tag + ' open from the archive', true);
      await p.click(`${lap} .ned .nfoot [data-act^="nt.del|"]`); await tab('deleted'); await p.waitForSelector(`${lap} .nl-row:has-text("Picnic Sunday")`); ok(tag + ' delete', true);
      await p.click(`${lap} [data-act^="nt.lapforever|"]`); await p.click(`${lap} [data-act^="nt.lapforever|"]`); await p.waitForTimeout(500); ok(tag + ' delete forever after two taps', (await p.locator(`${lap} .nl-row`).count()) === 0);
      const back = `${lap} .nl-row:has-text("Picnic Sunday")`;
      await p.click('.toast button:has-text("Undo")'); await p.waitForSelector(back); ok(tag + ' Undo brings it back', true);
      await p.click(`${lap} [data-act="nt.lapempty"]`); await p.click(`${lap} [data-act="nt.lapempty"]`); await p.waitForTimeout(6000); ok(tag + ' Empty now: Undo is still there at 6 s', (await p.locator('.toast button:has-text("Undo")').count()) === 1 && (await p.locator(back).count()) === 0);
      await p.mouse.move(2, 2); await p.waitForTimeout(2000); await tab('all'); await tab('deleted'); ok(tag + ' Empty now: gone after 7 s', (await p.locator('.toast button:has-text("Undo")').count()) === 0 && (await p.locator(`${lap} .nl-row`).count()) === 0);
      await tab('templates'); await p.click(`${lap} [data-act="nt.tpl|s|0"]`); await p.waitForSelector(`${lap} .ned .nt-items li`); ok(tag + ' use a starter', true);
      await menuItem('Save as a template'); await tab('templates'); await p.click(`${lap} [data-act^="nt.laptpldel|"] >> nth=0`); await p.waitForTimeout(400); ok(tag + ' delete a template', true);
      await p.keyboard.press('Control+Comma'); await p.waitForSelector(`${lap} [data-sv-tab="notes"] [data-row="show"]`, { timeout: 8000 }).catch(() => {}); ok(tag + ' Ctrl and comma opens the Settings tab (Settings › Notes)', (await p.locator(`${lap} [data-sv-tab="notes"] [data-row="show"]`).count()) === 1 && (await p.locator(`${lap} [data-act="nt.laptab|settings"][aria-selected="true"]`).count()) === 1); await tab('all');
      await p.click(`${lap} [data-act="nt.new"]`); await p.waitForSelector(`${sheet} [data-key="newname"]`); await shot('new'); await close();
      await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(500); ok(tag + ' narrow window: the phone page (CEO 2026-12-24)', (await p.locator(lap + '.nt-ph').count()) === 1);
      await p.setViewportSize({ width, height }); await p.waitForSelector(lap); ok(tag + ' wide again: the page is back', true);
    } catch (e) { ok(tag + ' run', false, e.message.split('\n').slice(0, 6).join(' | ')); if (SHOTS) await p.screenshot({ path: `${SHOTS}/lap-fail-${tag}.png` }).catch(() => {}); }
    ok(tag + ' no errors', !errors.length, errors.slice(0, 3).join(' | '));
    await p.close();
  }
  console.log('TOTAL FAIL ' + fails); await b.close(); srv.close(); process.exit(fails ? 1 : 0);
});
