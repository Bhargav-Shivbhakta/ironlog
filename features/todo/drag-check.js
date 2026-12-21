// A real drag test: 390 phone with TOUCH events (CDP), 1440 laptop with the MOUSE, plus Move up / Move down in the row menu (keyboard), Move to list, and Undo.
// Run: bash tools/ci/lock.sh node features/todo/drag-check.js   (or on GitHub with tools/ci/submit.js). Exit 1 on any FAIL.
const srv = require('../../tools/test/srv');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const titles = (p, scope) => p.$$eval(scope + ' .wl:not(.done)[data-tid]', (els) => els.filter((e) => e.getBoundingClientRect().height > 0).map((e) => e.querySelector('.tt').textContent.trim()));
const handleBox = async (p, scope, n) => { const h = (await p.$$(scope + ' .wl:not(.done)[data-tid] .dhandle')).filter(Boolean); const vis = []; for (const x of h) { const b = await x.boundingBox(); if (b && b.height > 0) vis.push(b); } return vis[n]; };
const rowBox = async (p, scope, n) => { const r = await p.$$(scope + ' .wl:not(.done)[data-tid]'); const vis = []; for (const x of r) { const b = await x.boundingBox(); if (b && b.height > 0) vis.push(b); } return vis[n]; };
(async () => {
  // ---- 390, touch ----
  {
    const { b, p, errs } = await srv({ page: 'features/todo/dev.html?widgets=todo:L&now=1130', viewport: { width: 390, height: 900 }, touch: true, wait: 1500 });
    const S = '.widget[data-type="todo"]', cdp = await p.context().newCDPSession(p), t0 = await titles(p, S);
    ok(t0.length >= 2, '390: at least 2 rows (' + t0.join(' | ') + ')');
    const hb = await handleBox(p, S, 0), r1 = await rowBox(p, S, 1); const x = hb.x + hb.width / 2, y = hb.y + hb.height / 2, ty = r1.y + r1.height * 0.85;
    ok(hb.width >= 44 && hb.height >= 44, '390: the handle is at least 44 x 44 (' + Math.round(hb.width) + 'x' + Math.round(hb.height) + ')');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + (ty - y) * i / 8 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(700);
    const t1 = await titles(p, S); ok(t1[0] === t0[1] && t1[1] === t0[0], '390 touch drag: row 1 is now below row 2 (' + t1.slice(0, 2).join(' | ') + ')');
    ok(await p.$('.toast:has-text("Order saved")') != null, '390: toast "Order saved"');
    await p.click('.toast [data-act="undo"]'); await p.waitForTimeout(500); const t2 = await titles(p, S); ok(t2[0] === t0[0] && t2[1] === t0[1], '390: Undo puts the order back');
    // keyboard way: row menu, Move down
    await p.click(S + ' .wl:not(.done)[data-tid] .more'); await p.click('.menu [data-act^="td.rowmove|"][data-act$="|down"]'); await p.waitForTimeout(500);
    const t3 = await titles(p, S); ok(t3[0] === t0[1] && t3[1] === t0[0], '390: row menu "Move down" swaps the first two rows');
    await p.click(S + ' .wl:not(.done)[data-tid] .more'); const items = await p.$$eval('.menu button', (e) => e.map((x) => x.textContent.trim())); ok(items.some((x) => /^Move to list/.test(x)) && items.some((x) => /^Move up/.test(x)), '390: row menu has Move up, Move down, Move to list…');
    await p.click('.menu [data-act^="td.menu|rowlist|"]'); await p.waitForTimeout(200); const lists = await p.$$eval('.menu [data-act^="td.toList|"]', (e) => e.length); ok(lists >= 3, '390: "Move to list…" shows the lists (' + lists + ')');
    await p.click('.menu [data-act^="td.toList|"][aria-checked="false"]:not([data-act$="|"])'); await p.waitForTimeout(400); ok(await p.$('.toast:has-text("Moved to")') != null, '390: Move to list gives a toast');
    ok(errs.length === 0, '390: no JS errors ' + errs.join(' | ')); await b.close();
  }
  // ---- 1440, mouse ----
  {
    const { b, p, errs } = await srv({ page: 'features/todo/dev.html?widgets=todo:T&now=1130', viewport: { width: 1440, height: 1000 }, wait: 1500 });
    const S = '.widget[data-type="todo"]', t0 = await titles(p, S);
    // rows 1 and 2 are both in the Today group (row 0 is alone under Overdue): drag row 1 below row 2
    const hb = await handleBox(p, S, 1), r2 = await rowBox(p, S, 2); ok(!!hb && !!r2, '1440: handle and rows found'); const x = hb.x + hb.width / 2, y = hb.y + hb.height / 2;
    await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 10; i++) await p.mouse.move(x, y + (r2.y + r2.height * 0.8 - y) * i / 10); await p.mouse.up(); await p.waitForTimeout(700);
    const t1 = await titles(p, S); ok(t1[1] === t0[2] && t1[2] === t0[1], '1440 mouse drag: rows 2 and 3 swapped (' + t0.slice(0, 4).join(' | ') + '  ->  ' + t1.slice(0, 4).join(' | ') + ')'); ok(t1[0] === t0[0], '1440: the row alone in its group stayed');
    ok(await p.$('.toast:has-text("Order saved")') != null, '1440: toast "Order saved"');
    // bulk Move has a "To a list" group (Tall: row menu, Select, Move, list; a weekly job with one task per extra tap, so it is checked here and not as a counted job)
    await p.click(S + ' .wl:not(.done)[data-tid] .more'); await p.click('.menu [data-act^="td.selectrow|"]'); await p.click(S + ' [data-act="td.menu|bulkmove|T"]');
    const grp = await p.$$eval('.menu [data-act^="td.bulk.list|T|"]', (e) => e.length); ok(grp >= 3, '1440: bulk Move has a "To a list" group (' + grp + ' lists)');
    await p.click('.menu [data-act^="td.bulk.list|T|"]'); await p.waitForTimeout(400); ok(await p.$('.toast:has-text("Moved 1 task to")') != null, '1440: bulk "To a list" gives a toast');
    await p.reload(); await p.waitForTimeout(1500);
    ok(errs.length === 0, '1440: no JS errors ' + errs.join(' | ')); await b.close();
  }
  console.log(fails ? 'drag-check: FAIL (' + fails + ')' : 'drag-check: PASS'); process.exit(fails ? 1 : 0);
})();
