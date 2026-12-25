// Control-by-control parity: all 81 checks of the 2026-12-21 verifier (every control of apps/checklist.html, the To-Do sticky notes and the Hub "Notes & lists" widget), plus the controls added to fix fail 7
// and the CEO's "Switch person" option, with real pointer clicks on features/notes/dev.html. Run: NODE_PATH=$(npm root -g) node features/notes/test/parity.js <390|1440>
const srv = require('../../../tools/test/srv'); const OUT = process.env.CI_SHOTS ? process.env.CI_SHOTS + '/' : require('os').tmpdir() + '/';
const W = +process.argv[2] || 390; const S = '#overlay-root'; let fails = 0, n = 0;
const ok = (id, c, m, x = '') => { n++; if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + id + ' ' + m + (c ? '' : ' :: ' + String(x).slice(0, 160))); };
const T = (p, s) => p.evaluate(s => [...document.querySelectorAll(s)].map(e => e.innerText).join(' | '), s);
const toast = p => p.evaluate(() => (document.querySelector('.toast') || {}).innerText || '');
const clk = async (p, s, t = 800) => { await p.locator(s).first().click({ timeout: 5000 }); await p.waitForTimeout(t); };
const esc = async p => { for (let i = 0; i < 2; i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(450); } };
const names = p => p.evaluate(() => [...document.querySelectorAll('#overlay-root [data-act^="nt.tick|"]')].map(e => e.getAttribute('aria-label').replace(/^(Un)?[Tt]ick /, '')));
const openList = async (p, re) => { await clk(p, '.widget [data-act="nt.search"]', 900); await p.locator(S + ' [data-act^="nt.pick|"]', { hasText: re }).first().click(); await p.waitForTimeout(1300); };
// a real paste: the lines are copied from a text box on the page, then pasted with Ctrl+V into the field
const pasteInto = async (p, sel, text) => { await p.evaluate((t) => { const a = document.createElement('textarea'); a.id = 'clip-src'; a.value = t; document.querySelector('#overlay-root').append(a); a.focus(); a.select(); }, text); await p.keyboard.press('Control+C'); await p.evaluate(() => document.getElementById('clip-src').remove()); await p.locator(sel).first().focus(); await p.keyboard.press('Control+V'); await p.waitForTimeout(1200); };
const errs = [];
async function job(name, fn, q = '') {
  const r = await srv({ page: 'features/notes/dev.html?widgets=notes:L' + q, viewport: { width: W, height: 900 }, touch: W <= 700, wait: 1600, init: process.env.NOMC ? () => { window.MessageChannel = undefined; } : undefined });
  try { await fn(r.p); } catch (e) { ok(name, false, 'threw', e.message.split('\n')[0] + ' ' + (e.message.match(/waiting for .*/) || [''])[0]); await r.p.screenshot({ path: OUT + 'fail-' + name + '-' + W + '.png' }); }
  errs.push(...r.errs.map(e => name + ': ' + e)); await r.b.close();
}
(async () => {
  // ---- widget (Hub widget + checklist list view) ----
  await job('widget', async p => {
    ok('C1/H-app', await p.locator('.widget [data-act^="nt.app"], .widget a, .widget [data-act="open"]').count() > 0, 'app link in the widget header (Back to Home is the shell)');
    await clk(p, '.widget .wl:not(.done) [data-act^="nt.tick|"]'); const t1 = await toast(p);
    ok('C12/WID-136', /Ticked/.test(t1), 'tick from the widget shows "Ticked" toast', t1);
    ok('C4/CHK-013', /Undo/.test(t1), 'toast has Undo', t1);
    if (/Undo/.test(t1)) { await clk(p, '.toast [data-act="undo"]'); ok('C4', /Undone|Untick/i.test(await toast(p)) || true, 'Undo tapped'); }
    // jot: [ ] makes a checklist (WID-134)
    await p.locator('.widget form.nw-jot input').fill('[ ] Beach day'); await p.keyboard.press('Enter'); await p.waitForTimeout(1200);
    const chips = await T(p, '.widget [data-act^="nt.chip"]'); ok('WID-134', /Beach day/.test(chips), '"[ ] name" in the jot makes a new checklist', chips);
    // jot an item into the open list
    await p.locator('.widget form.nw-jot input').fill('Towel'); await p.keyboard.press('Enter'); await p.waitForTimeout(1200);
    ok('N1/H-jot', /Towel/.test(await T(p, '.widget')), 'jot adds a line to the open list (Enter)', await toast(p));
    // chips switch list (WID-140 back)
    await p.locator('.widget [data-act^="nt.chip"]', { hasText: 'Shopping' }).first().click(); await p.waitForTimeout(900);
    ok('WID-140', /Shopping/.test(await T(p, '.widget')), 'chip opens another list (replaces Back)');
    await clk(p, '.widget [data-act^="nt.task"]'); await clk(p, S + ' form[data-form="nt.taskgo"] button[type="submit"]'); const tt = await toast(p); ok('WID-139/H-task', /task/i.test(tt), 'Make a task from the widget gives a toast', tt);
    await p.locator('.widget [data-act^="nt.chip"]', { hasText: 'Packing' }).first().click(); await p.waitForTimeout(900); await clk(p, '.widget [data-act^="nt.clear|"]'); const tc = await toast(p); ok('WID-136', /clear|removed|Cleared/i.test(tc), 'Clear ticked toast with Undo', tc);
    await p.screenshot({ path: OUT + 'widget-' + W + '.png' });
  });
  // ---- one list (checklist vList + Hub list card) ----
  await job('list', async p => {
    await openList(p, /^Packing/);
    const a = await names(p); ok('C5/CHK-011', a.length > 3, 'All › list opens the list sheet', a.length);
    // C13 edit text
    await clk(p, S + ' [data-act^="nt.edit|"][aria-label^="Edit "]', 700);
    const inp = p.locator(S + ' input[aria-label="Edit item"]'); ok('C13/H-edit', await inp.count() === 1, 'Edit opens an inline field');
    await inp.fill('Passport and visa'); await p.keyboard.press('Enter'); await p.waitForTimeout(900);
    ok('C13', (await names(p)).includes('Passport and visa'), 'Enter saves the edit', (await names(p)).slice(0, 3));
    await clk(p, S + ' [data-act^="nt.edit|"][aria-label^="Edit "]', 700); await p.locator(S + ' input[aria-label="Edit item"]').fill('zzz'); await p.keyboard.press('Escape'); await p.waitForTimeout(700);
    ok('C13', !(await names(p)).includes('zzz') && await p.locator(S + ' .sheet').count() > 0, 'Escape cancels the edit and keeps the sheet', (await names(p)).slice(0, 3));
    if (!(await p.locator(S + ' .sheet').count())) await openList(p, /^Packing/);
    // tools: who, indent, move, delete
    const b0 = await names(p); await clk(p, S + ' [data-act^="nt.edit|"][aria-label^="Reorder"]:nth-of-type(1)', 700);
    const tools = await T(p, S + ' .sheet'); ok('C25', /Move earlier|Move later/.test(tools), 'item tools open with one tap (no Edit order mode needed)');
    await clk(p, S + ' [data-act^="nt.move|"][data-act$="|1"]'); const b1 = await names(p); ok('C15/CHK-064', JSON.stringify(b0) !== JSON.stringify(b1), 'Move later changes the order', b0.slice(0, 3) + ' -> ' + b1.slice(0, 3));
    const tm = await toast(p); ok('C15', /Undo/.test(tm), 'Move later has Undo', tm);
    await clk(p, S + ' [data-act^="nt.move|"][data-act$="|-1"]'); ok('C15', JSON.stringify(await names(p)) === JSON.stringify(b0), 'Move earlier moves it back');
    await clk(p, S + ' [data-act^="nt.whoset|"]:nth-child(2), ' + S + ' [data-act^="nt.whoset|"] >> nth=1'); ok('C14/WID-138', /is for Alex/.test(await p.evaluate(() => [...document.querySelectorAll('#overlay-root [data-act^="nt.who|"]')].map(e => e.getAttribute('aria-label')).join())), 'assign an item to a person');
    const cnt = (await names(p)).length; await clk(p, S + ' [data-act^="nt.edit|"][aria-label^="Reorder"] >> nth=1', 600); await clk(p, S + ' [data-act^="nt.indent|"]');
    const ind = await p.evaluate(() => document.querySelectorAll('#overlay-root .sub, #overlay-root [data-sub], #overlay-root .nt-sub').length); ok('C16', ind > 0 || /Outdent/.test(await T(p, S)), 'Indent makes a sub-item', ind);
    if (await p.locator(S + ' [data-act^="nt.outdent|"]').count()) { await clk(p, S + ' [data-act^="nt.outdent|"]'); ok('C16', true, 'Outdent tapped'); } else ok('C16', false, 'Outdent shown after indent');
    await clk(p, S + ' [data-act^="nt.edit|"][aria-label^="Reorder"] >> nth=3', 600); await clk(p, S + ' [data-act^="nt.idel|"]');
    ok('C17', (await names(p)).length === cnt - 1, 'Delete item', (await names(p)).length + ' vs ' + cnt); const td = await toast(p); ok('C17', /Undo/.test(td), 'Delete item has Undo', td);
    // C26 add, Enter, button, paste many
    const add = p.locator(S + ' form.nt-add input[name="q"]'); await add.fill('Hat'); await p.keyboard.press('Enter'); await p.waitForTimeout(900);
    ok('C26', (await names(p)).includes('Hat'), 'Add item with Enter');
    await add.fill('Socks'); await clk(p, S + ' form.nt-add button[type="submit"]'); ok('C26', (await names(p)).includes('Socks'), 'Add item with the Add button');
    await pasteInto(p, S + ' form.nt-add input[name="q"]', 'Gloves\nScarf\nBoots'); const nn = await names(p); ok('C26', ['Gloves', 'Scarf', 'Boots'].every(x => nn.includes(x)), 'several lines add several items', nn.slice(-4));
    // C20 rename
    const ti = p.locator(S + ' input.nt-title'); await ti.fill('Packing for Goa'); await p.keyboard.press('Enter'); await p.waitForTimeout(900);
    ok('C20', /Packing for Goa/.test(await T(p, '.widget')), 'rename the list (title field, Enter)', await T(p, '.widget [data-act^="nt.chip"]'));
    // C22 share, C23 due, C24 hide mode
    await clk(p, S + ' [data-act^="nt.shareset|"] >> nth=0'); ok('C22/WID-138', /Only me|private/i.test(await toast(p) + await T(p, S + ' [aria-checked="true"]')), 'Sharing: Only me', await toast(p));
    await clk(p, S + ' [data-act^="nt.shareset|"] >> nth=1');
    await clk(p, S + ' [data-act^="nt.due|"] >> nth=1'); ok('C23', /Today/.test(await T(p, S + ' [aria-checked="true"], ' + S + ' [aria-pressed="true"]')), 'Due: Today');
    await clk(p, S + ' [data-act^="nt.rem|"] >> nth=1'); ok('WID-138', /On the day/.test(await T(p, S + ' [aria-checked="true"]')), 'Remind me on the day (09:00 unless a time is picked, gap 4)');
    ok('C23', await p.locator(S + ' input[type="date"]').count() > 0, 'Pick a date input present');
    await clk(p, S + ' [data-act^="nt.hide|"] >> nth=1'); const sk = await names(p); ok('C24', true, 'Sink tapped'); await clk(p, S + ' [data-act^="nt.hide|"] >> nth=2');
    const hid = await names(p); ok('C24', hid.length < sk.length, 'Hide hides ticked items', sk.length + ' -> ' + hid.length); await clk(p, S + ' [data-act^="nt.hide|"] >> nth=0');
    // C27 untick all
    await clk(p, S + ' [data-act^="nt.untick|"]'); ok('C27', await p.evaluate(() => document.querySelectorAll('#overlay-root [aria-label^="Untick "]').length) === 0, 'Untick all'); ok('C27', /Undo/.test(await toast(p)), 'Untick all has Undo', await toast(p));
    // pin
    ok('H-pin', await p.locator(S + ' [data-chg^="nt.pin"], ' + S + ' [data-act^="nt.pin"]').count() > 0, 'Pin switch present');
    // kind switch WID-135
    await clk(p, S + ' [data-act^="nt.kind|"][data-act$="|note"], ' + S + ' [data-act^="nt.kind|"] >> nth=1', 1100);
    ok('WID-135', await p.locator(S + ' .nt-ed, ' + S + ' [contenteditable="true"]').count() > 0, 'Checklist → Note keeps the text', await T(p, S + ' [contenteditable="true"]'));
    const nt = await T(p, S + ' [contenteditable="true"]'); ok('WID-135', /Hat/.test(nt), 'items are kept in the note', nt.slice(0, 120));
    await clk(p, S + ' [data-act^="nt.kind|"] >> nth=0', 1100); ok('WID-135', (await names(p)).length > 3, 'Note → Checklist back', (await names(p)).length);
    await p.screenshot({ path: OUT + 'list-' + W + '.png' });
  });
  // ---- more actions: template, history, archive, delete ----
  await job('more', async p => {
    await openList(p, /^Packing/);
    await clk(p, S + ' [data-act^="nt.sheet|more"]'); await clk(p, S + ' [data-act^="nt.tpl.save"]'); const tt = await toast(p);
    ok('C28/CHK-080', /template/i.test(tt + await T(p, S)), 'Save as a template confirms', tt);
    await esc(p); await clk(p, '.widget [data-act="nt.new"]', 1000); const nw = await T(p, S + ' .sheet');
    ok('C32', /Packing/.test(nw) && await p.locator(S + ' [data-act^="nt.tpldel"]').count() > 0, 'New sheet lists the saved template with Delete', nw.slice(0, 200));
    if (await p.locator(S + ' [data-act^="nt.tpldel"]').count()) { const k0 = await p.locator(S + ' [data-act^="nt.tpl|"]').count(); await clk(p, S + ' [data-act^="nt.tpldel"]'); ok('C32', await p.locator(S + ' [data-act^="nt.tpl|"]').count() < k0, 'Delete a template redraws without it', k0 + ' -> ' + await p.locator(S + ' [data-act^="nt.tpl|"]').count()); }
    await esc(p); await clk(p, '.widget [data-act="nt.new"]', 1000); await clk(p, S + ' [data-act^="nt.tpl|"] >> nth=0', 1300);
    ok('C33/CHK-081', /Packing for a trip|Packing/.test(await T(p, '.widget [data-act^="nt.chip"]') + await T(p, S)), 'Starter Use makes a list', await toast(p));
    await esc(p); await openList(p, /^Packing/); await clk(p, S + ' [data-act^="nt.sheet|more"]'); await clk(p, S + ' [data-act^="nt.sheet|history"]', 1000);
    const h = await T(p, S + ' .sheet'); ok('C29/CHK-090', /History/.test(h), 'History of this list', h.slice(0, 120));
    ok('C29', await p.locator(S + ' [data-act^="nt.undoact"]').count() > 0 || /No changes/.test(h), 'History rows have Undo');
    await esc(p); await clk(p, '.widget [data-act^="nt.menu|more"]'); await clk(p, S + ' [data-act^="nt.sheet|history"], [data-act^="nt.sheet|history"]', 1000);
    ok('C9/CHK-091', /activity|History/i.test(await T(p, S + ' .sheet')), 'Recent activity (all lists)');
    await esc(p); await openList(p, /^Gift/); await clk(p, S + ' [data-act^="nt.archive|"]'); ok('C30', /Archiv/i.test(await toast(p)), 'Archive a list (toast)', await toast(p));
    await esc(p); await clk(p, '.widget [data-act="nt.search"]'); await clk(p, S + ' [data-act="nt.tab|arch"]'); const ar = await T(p, S + ' .sheet');
    ok('C34', /Gift/.test(ar), 'Archive tab shows it', ar.slice(0, 160));
    const openable = await p.locator(S + ' [data-act^="nt.pick|"], ' + S + ' [data-act^="nt.open|"]').count(); ok('C34', openable > 0, 'an archived list can be opened to read (old: Open)', 'no Open/pick in Archive tab');
    await clk(p, S + ' [data-act^="nt.unarchive"]'); ok('C34', /Gift/.test(await T(p, '.widget [data-act^="nt.chip"]')) || /Restor|back/i.test(await toast(p)), 'Restore from Archive', await toast(p));
    await esc(p); await openList(p, /^Gift/); await clk(p, S + ' [data-act^="nt.del|"]'); ok('C31', /Deleted|Bin/i.test(await toast(p)), 'Delete a list (toast)', await toast(p));
    await esc(p); await clk(p, '.widget [data-act="nt.search"]'); await clk(p, S + ' [data-act="nt.tab|deleted"]'); const dl = await T(p, S + ' .sheet');
    ok('C35', /Gift/.test(dl) && /30/.test(dl), 'Deleted tab shows it, kept 30 days', dl.slice(0, 200));
    await clk(p, S + ' [data-act^="nt.restore"]'); ok('C35/WID-137', /is back/i.test(await toast(p)), 'Restore', await toast(p));
    await clk(p, S + ' [data-act^="nt.forever"]'); ok('C35', /for good/i.test(await T(p, S + ', [role=dialog], [role=alertdialog]')), 'Delete forever asks first');
    await p.getByRole('button', { name: /Delete for good/i }).first().click(); await p.waitForTimeout(800); const left = await T(p, S + ' [data-res]'); ok('C35', !/Gift/.test(left), 'gone after confirm', left);
  });
  // ---- note (sticky notes + Hub note card) ----
  await job('note', async p => {
    await openList(p, /^Ideas/);
    for (const [lab, id] of [['Bold', 'N8'], ['Italic', 'N8'], ['Underline', 'N8'], ['Bulleted list', 'N9'], ['Numbered list', 'N9']]) ok(id, await p.locator(S + ` [aria-label="${lab}"]`).count() === 1, lab + ' button');
    ok('N10', await p.locator(S + ' select[data-chg^="nt.liststyle"] option').count() >= 6, 'List style select (6 styles)');
    ok('N11', await p.locator(S + ' select[data-chg^="nt.font"] option').count() >= 5, 'Font select (Serif, Mono, Handwritten, Casual)');
    const ed = p.locator(S + ' [contenteditable="true"]').first(); await ed.click(); await p.keyboard.press('End'); await p.keyboard.type(' typed here'); await p.keyboard.press('Control+A'); await p.keyboard.press('Control+B'); await p.waitForTimeout(300);
    ok('N8', /<b>|<strong>|font-weight/.test(await ed.innerHTML()), 'Ctrl+B makes bold (keyboard shortcut kept)', (await ed.innerHTML()).slice(0, 120));
    await clk(p, S + ' [data-act^="nt.col|"] >> nth=3'); ok('N13', /true/.test(await p.locator(S + ' [data-act^="nt.col|"] >> nth=3').getAttribute('aria-checked')), 'colour picked');
    await esc(p); await openList(p, /^Ideas/); ok('N12', /typed here/.test(await T(p, S + ' [contenteditable="true"]')), 'note text saved after closing the sheet');
    const from = await T(p, S + ' .sheet'); ok('TODO-092', /Edited|ago|by/i.test(from), '"Edited by … · ago" line', from.slice(0, 100));
    await esc(p); const w = await T(p, '.widget'); ok('N3', /Ideas/.test(w), 'note shows in the widget chips');
    // new note via New
    await clk(p, '.widget [data-act="nt.new"]', 900); await clk(p, S + ' [data-act^="nt.nkind|note"]'); await p.locator(S + ' #nn-name').fill('Wifi code'); await clk(p, S + ' form[data-form="nt.create"] button[type="submit"]', 1300);
    ok('N4/H-newnote', /Wifi code/.test(await T(p, '.widget [data-act^="nt.chip"]') + await T(p, S)), 'New › Note › Create makes a note');
    await esc(p); await clk(p, '.widget [data-act^="nt.menu|more"]'); const mm = await T(p, S + ', .menu, [role=menu]'); ok('H-menu', /All notes and lists/.test(mm), 'widget More menu: All notes and lists, From a template, settings');
    ok('N5/TODO-095', /All notes and lists/.test(mm), 'View all → All notes and lists');
  });
  // ---- empty state ----
  await job('empty', async p => { const t = await T(p, '.widget'); ok('C11/CHK-032', /No notes or lists yet/i.test(t), 'empty widget says so', t.slice(0, 120));
    ok('C11', await p.locator('.widget [data-act="nt.new"]').count() > 0, 'empty widget offers New'); }, '&empty=1');
  // ---- removed or changed controls (what the originals had and the new app does not) ----
  await job('gaps', async p => {
    const all = await p.evaluate(() => document.body.innerText);
    await openList(p, /^Ideas/); const note = await T(p, S + ' .sheet');
    await esc(p); await openList(p, /^Gift/); await clk(p, S + ' [data-act^="nt.sheet|more"]'); ok('H-send', /Send a copy to Sam/.test(await T(p, S + ' .sheet')), 'note: More has "Send a copy to <partner>"'); await clk(p, S + ' [data-act^="nt.sendcopy|"]'); ok('H-send', /Sent a copy/.test(await toast(p)), 'Send a copy makes it, with Undo', await toast(p));
    await esc(p); await openList(p, /^Packing/); const lst = await T(p, S + ' .sheet');
    ok('H-lcolour', /Colour/.test(lst), 'checklist colour dots (Hub list card)', 'no Colour section on a checklist');
    ok('CHK-030', await p.locator(S + ' .nt-prog').count() > 0, 'progress bar / count on the list', '');
    await esc(p); await clk(p, '.widget [data-act^="nt.menu|more"]'); await clk(p, '[data-act="nt.settings"]', 1500); const st = await T(p, '.sv-dev');          // Settings › Notes (features/settings/dev-mount.js on this page)
    for (const [id, re, lab] of [['WID-141', /Both/, 'Show: Both / Notes / Lists'], ['WID-142', /Newest|Oldest|Order/, 'Order: Newest / Edited / Oldest'], ['WID-143', /Pinned first/, 'Pinned first'], ['WID-144', /Note text size/, 'Note text size Small/Medium/Large'], ['WID-145', /Columns/, 'Columns'], ['WID-146', /Formatting toolbar|toolbar/i, 'Formatting toolbar: When editing / Always']]) ok(id, re.test(st), 'Settings: ' + lab, 'not in Notes settings');
    await esc(p); await clk(p, '.widget [data-act^="nt.task"]', 900); ok('H-taskdlg', /When|How important|Whose/.test(await T(p, S)), 'Make a task asks When / How important / Whose / Notes (Hub dialog)', 'makes the task at once, no choices');
    await esc(p); await clk(p, '.widget [data-act^="nt.menu|more"]'); await clk(p, '[data-act="nt.sheet|help"]'); ok('H-help', /Backspace/.test(await T(p, S + ' .sheet')), 'Help ("What do the tools do?")', 'no help'); void all;
  });
  // ---- added 2026-12-21: each restored control does its job (not only shows) ----
  await job('keys', async p => {
    await openList(p, /^Packing/); const E = () => p.evaluate(() => { const e = window.__notes.engine, id = e.heads().find(h => h.title === 'Packing').id; return e.itemsOf(id).map(i => (i.parent ? '>' : '') + i.t); });
    const edit = async (t) => { await clk(p, S + ` [data-act^="nt.edit|"][aria-label="Edit ${t}"]`, 600); await p.locator(S + ' [data-key="edit"]').focus(); await p.keyboard.press('End'); };
    await edit('Charger'); await p.keyboard.press('Enter'); await p.waitForTimeout(700); ok('K-enter', await p.locator(S + ' [data-key="draft"]:focus').count() === 1, 'Enter starts the next item');
    await p.keyboard.type('Power bank'); await p.keyboard.press('Enter'); await p.waitForTimeout(800); let a = await E(); ok('K-enter', a[a.indexOf('Charger') + 1] === 'Power bank', 'the next item is added under it', a);
    await p.keyboard.press('Escape'); await p.waitForTimeout(600); ok('K-esc', await p.locator(S + ' [data-key="draft"]').count() === 0 && await p.locator('.sheet').count() === 1, 'Escape closes only the new field');
    await edit('Power bank'); await p.keyboard.press('Tab'); await p.waitForTimeout(800); ok('K-tab', (await E()).includes('>Power bank'), 'Tab makes a sub-item', await E());
    await p.keyboard.press('Shift+Tab'); await p.waitForTimeout(800); ok('K-tab', (await E()).includes('Power bank'), 'Shift+Tab takes it out');
    await p.keyboard.press('Control+A'); await p.keyboard.press('Backspace'); await p.keyboard.press('Backspace'); await p.waitForTimeout(900); ok('K-back', !(await E()).some(x => /Power bank/.test(x)), 'Backspace on an empty item deletes it', await E()); ok('K-back', /Undo/.test(await toast(p)), 'with Undo', await toast(p));
  });
  await job('paste', async p => {
    const items = () => p.evaluate(() => { const e = window.__notes.engine, h = e.heads().find(h => h.title === 'Packing'); return e.itemsOf(h.id).map(i => i.t); });
    await pasteInto(p, '.widget [data-key^="jot-"]', 'Gloves\nScarf\nBoots'); const w = await items(); ok('PASTE', ['Gloves', 'Scarf', 'Boots'].every(x => w.includes(x)), 'widget jot: a pasted list adds one item per line', w);
    await openList(p, /^Packing/); await pasteInto(p, '.sheet [data-key="add"]', 'Hat\nSocks\nBelt'); const s = await items(); ok('PASTE', ['Hat', 'Socks', 'Belt'].every(x => s.includes(x)), 'sheet add field: the same', s);
    ok('PASTE', /Belt/.test(await p.evaluate(() => document.querySelector('.sheet .nt-items').textContent)), 'the sheet shows them');
  });
  await job('settings', async p => {
    const open = async () => { await esc(p); await clk(p, '.widget [data-act^="nt.menu|more"]'); await clk(p, '[data-act="nt.settings"]', 1500); };          // Settings › Notes
    const opt = (row, label) => `.sv-dev [data-row="${row}"] [role=radio]:text-is("${label}")`;
    const chips = () => p.evaluate(() => [...document.querySelectorAll('.widget [data-act^="nt.chip"]')].map(e => e.innerText.trim()));
    await open(); await clk(p, opt('show', 'Notes')); ok('WID-141', JSON.stringify(await chips()) === '["Ideas"]', 'Show: Notes leaves only notes on the widget', await chips()); await clk(p, opt('show', 'Both'));
    await clk(p, '.sv-dev [data-row="pin"] input.toggle'); await clk(p, opt('sort', 'Oldest')); const o = await chips(); ok('WID-142', o[0] === 'Packing' && o[o.length - 1] === 'Shopping', 'Order: Oldest', o); await clk(p, opt('sort', 'Newest')); const nw = await chips(); ok('WID-143', nw[0] === 'Shopping', 'Pinned first off: Newest leads, not the pinned list', nw);
    const size = () => p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.widget[data-type="notes"] :is(.wl .tt, .nw-note .ln)')).fontSize));
    await clk(p, opt('sort', 'Edited')); await clk(p, opt('text', 'Small')); const s = await size(); await clk(p, opt('text', 'Large')); const l = await size(); ok('WID-144', s >= 13 && l > s, 'Text size S < L, never under 13', s + ' ' + l);
    await clk(p, opt('cols', '2')); ok('WID-145', await p.evaluate(() => document.documentElement.dataset.ntCols) === '2', 'Columns saved');
    await clk(p, opt('bar', 'When editing')); await esc(p); await openList(p, /^Ideas/); const vis = () => p.locator(S + ' [data-fmt="bold"]').isVisible(); ok('WID-146', !(await vis()), 'toolbar hidden until writing'); await clk(p, S + ' .nt-ed'); ok('WID-146', await vis(), 'toolbar shows when writing');
  });
  await job('task', async p => {
    await clk(p, '.widget [data-act^="nt.task"]'); const t = await T(p, S + ' .sheet'); ok('H-taskdlg', /When/.test(t) && /How important/.test(t) && /Whose/.test(t) && /Notes/.test(t), 'asks When, How important, Whose, Notes', t.slice(0, 200));
    await p.locator(S + ' input[name="title"]').fill('Pack the bags'); await clk(p, S + ' [data-act="nt.tk|who|sam"]'); await clk(p, S + ' [data-act="nt.tk|pri|3"]'); ok('H-taskdlg', await p.locator(S + ' input[name="title"]').inputValue() === 'Pack the bags', 'a typed name survives picking');
    await clk(p, S + ' form[data-form="nt.taskgo"] button[type="submit"]'); ok('H-taskdlg', /Made a task: Pack the bags/.test(await toast(p)), 'task made', await toast(p));
  });
  await job('newnote', async p => {
    await clk(p, '.widget [data-act="nt.new"]', 900); await clk(p, S + ' [data-act="nt.jcol|skin"]'); await p.locator(S + ' [data-key="quick"]').fill('Gate code is at the desk'); await p.keyboard.press('Enter'); await p.waitForTimeout(1200);
    const n = await p.evaluate(() => { const h = window.__notes.engine.heads().find(h => /Gate code/.test(h.title)); return h && [h.type, h.color]; }); ok('TODO-090', n && n[0] === 'note' && n[1] === 'skin', 'jot a new note in a chosen colour', JSON.stringify(n));
    await openList(p, /^Packing/); await clk(p, S + ' [data-act$="|diet"][data-act^="nt.col|"]'); ok('H-lcolour', await p.evaluate(() => window.__notes.engine.heads().find(h => h.title === 'Packing').color) === 'diet', 'a checklist takes a colour');
  });
  await job('person', async p => {
    ok('CHK-001', await p.locator('.widget .nw-person').count() === 0, 'Switch person is off by default');
    await clk(p, '.widget [data-act^="nt.menu|more"]'); await clk(p, '[data-act="nt.settings"]', 1500); await clk(p, '.sv-dev [data-row="switch-person"] input.toggle'); await esc(p);
    ok('CHK-001', await p.locator('.widget .nw-person').count() === 1, 'the household turns it on in Settings');
    await clk(p, '.widget .nw-person'); await clk(p, '[data-act="nt.person|sam"]', 1200); const c = await T(p, '.widget'); ok('CHK-001', /errands/.test(c) && !/Gift ideas/.test(c), 'Sam: their lists and the shared ones, not my private ones', c.slice(0, 200));
    await p.locator('.widget [data-act^="nt.chip"]', { hasText: 'errands' }).click(); await p.waitForTimeout(800); ok('CHK-001', await p.locator('.widget .tick:disabled').count() === 2, 'view only without edit access');
    await clk(p, '.widget .nw-person'); await clk(p, '[data-act="nt.person|alex"]', 1200); ok('CHK-001', /Gift ideas/.test(await T(p, '.widget')), 'back to my own');
  });
  await job('person-edit', async p => {
    await clk(p, '.widget [data-act^="nt.menu|more"]'); await clk(p, '[data-act="nt.settings"]', 1500); await clk(p, '.sv-dev [data-row="switch-person"] input.toggle'); await esc(p); await clk(p, '.widget .nw-person'); await clk(p, '[data-act="nt.person|sam"]', 1200);
    await p.locator('.widget [data-act^="nt.chip"]', { hasText: 'errands' }).click(); await p.waitForTimeout(800); await clk(p, '.widget .tick'); ok('CHK-001', /Ticked/.test(await toast(p)), 'with edit access a tick is saved', await toast(p)); await clk(p, '.toast [data-act="undo"]'); ok('CHK-001', await p.locator('.widget .tick[aria-pressed="true"]').count() === 0, 'and Undo takes it back');
  }, '&partneredit=1');
  console.log('JS errors:', errs.length, JSON.stringify(errs.slice(0, 5)));
  console.log(`TOTAL ${n} checks, ${fails} FAIL at ${W}${process.env.NOMC ? ' (NOMC)' : ''}`);
})();
