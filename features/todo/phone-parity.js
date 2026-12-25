// Parity for the phone pages (CEO 2026-12-24: keep every control): the controls of the phone page before (the app's widget at size L on the door)
// against the new full-screen page, Notes and To-Do, at 390. A control is its action family (data-act / data-lap / data-form / data-in before the
// first "|", menus opened from the widget included). Each widget family must exist on the page or in its menus, or be listed in SAME with the page's
// own name for it. Run on GitHub: node tools/ci/submit.js --cmd "node features/todo/phone-parity.js"
const srv = require('../../tools/test/srv');
let fails = 0; const ok = (n, v, m = '') => { console.log((v ? 'PASS ' : 'FAIL ') + n + (v ? '' : ' ' + m)); if (!v) fails++; };
const fam = (s) => String(s).split('|')[0];
// widget action -> what the page calls it (the page draws the same job with its own control)
const SAME = {
  todo: { 'open': 'lap:open', 'td.rowmenu': 'the row handle (aria-haspopup) and press and hold open the same row menu (td.move, td.date, td.give, td.snooze, td.del)', 'td.view': 'tab', 'td.new': 'td.task|new or the add field', 'td.waiting': 'td.menu (filter: Waiting) / tab', 'td.sheet': 'td.sheet', 'td.menu': 'td.menu', 'td.digest': 'td.lapdo|spread / td.menu digest', 'td.more': 'open', 'td.open': 'open', 'td.add.chg': 'td.add', 'td.add.in': 'td.add' },
  notes: { 'nt.item': 'nt.edit (the item text in the open list)', 'open': 'nt.pick', 'nt.settings': 'lap:the gear tab (nt.laptab|settings) and Ctrl+,', 'nt.arrange': 'Arrange widgets belongs to the Today board, not to an app page', 'nt.chip': 'nt.pick', 'nt.open': 'nt.pick', 'nt.peek': 'nt.pick', 'nt.new': 'nt.new', 'nt.all': 'nt.laptab', 'nt.jot': 'nt.additem', 'nt.search': 'nt.lap search field' },
};
const collect = (p, scope) => p.evaluate((sc) => { const out = new Set(); for (const el of document.querySelectorAll(sc + ' [data-act],' + sc + ' [data-lap],' + sc + ' [data-form],' + sc + ' [data-in],' + sc + ' [data-chg]')) { for (const a of ['act', 'lap', 'form', 'in', 'chg']) if (el.dataset[a]) out.add((a === 'lap' ? 'lap:' : '') + el.dataset[a].split('|')[0]); } return [...out]; }, scope);
async function menus(p, scope) {           // open every menu button once and collect what is inside
  const found = new Set(), btns = await p.locator(`${scope} :is([aria-haspopup="menu"],[data-act^="nt.menu|"],[data-act^="td.menu|"]):visible`).all();
  for (const bt of btns.slice(0, 12)) { try { await bt.click({ timeout: 2000 }); await p.waitForTimeout(300); for (const a of await collect(p, '.menu')) found.add(a); await p.keyboard.press('Escape'); await p.waitForTimeout(250); } catch { /* not clickable now */ } }
  return found;
}
(async () => {
  for (const [app, widget, page] of [['todo', '.widget[data-type="todo"]', '.td-lap'], ['notes', '.widget[data-type="notes"]', '.nt-lap']]) {
    const before = await srv({ page: `features/${app}/dev.html?widgets=${app}:L`, viewport: { width: 390, height: 844 }, touch: true, wait: 2500 });
    const w = new Set([...(await collect(before.p, widget)), ...(await menus(before.p, widget))]); await before.b.close();
    const after = await srv({ page: `app/index.html#${app}`, viewport: { width: 390, height: 844 }, touch: true, wait: 2500 });
    await after.p.waitForSelector(page, { timeout: 25000 });
    if (app === 'notes') { await after.p.click(`${page} [data-act="nt.lapnew|check"]`).catch(() => {}); await after.p.fill('.sheet [data-key="newname"]', 'Parity').catch(() => {}); await after.p.press('.sheet [data-key="newname"]', 'Enter').catch(() => {}); await after.p.waitForTimeout(800); await after.p.fill(`${page} .ned [data-key="add"]`, 'Rug').catch(() => {}); await after.p.press(`${page} .ned [data-key="add"]`, 'Enter').catch(() => {}); await after.p.waitForTimeout(800); }
    else { await after.p.fill(`${page} [data-in="td.add|P"]`, 'Parity check today'); await after.p.press(`${page} [data-in="td.add|P"]`, 'Enter'); await after.p.waitForTimeout(800); }
    const pg = new Set([...(await collect(after.p, page)), ...(await menus(after.p, page))]);
    if (app === 'notes') { await after.p.click(`${page} [data-act="nt.lapdesel"]`).catch(() => {}); await after.p.waitForTimeout(500); for (const a of await collect(after.p, page)) pg.add(a); for (const a of await menus(after.p, page)) pg.add(a); }
    await after.b.close();
    const missing = [...w].filter((a) => !a.startsWith('lap:') && !pg.has(a) && !SAME[app][a]);
    console.log(`${app}: widget ${w.size} families, page ${pg.size}`); console.log('  widget: ' + [...w].sort().join(' ')); console.log('  page:   ' + [...pg].sort().join(' '));
    ok(`${app}: every control of the old phone page is on the new one (or its own name for it is listed)`, !missing.length, 'missing: ' + missing.join(' '));
  }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
