// Toast standard on the new Today (app/index.html): sits above the bottom bars (tab bar, phone edit bar, page dots), lasts 7 s with Undo,
// stays while hovered and then gives back at least 1.5 s, Undo really undoes. Phone and laptop. node tools/test/today-new-toast.js
const srv = require('./srv');
(async () => {
  let bad = 0; const say = (ok, msg) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + msg) };
  for (const [W, H] of [[390, 844], [1440, 900]]) {
    const {b, p, errs} = await srv({page: 'app/index.html', viewport: {width: W, height: H}, wait: 1500});
    console.log(W + ' px');
    const hit = (a, c) => a.left < c.right && a.right > c.left && a.top < c.bottom && a.bottom > c.top;
    await p.evaluate(() => document.querySelector('#shell [data-act="lay.edit"]').click()); await p.waitForTimeout(400);
    const n0 = await p.locator('.tpages .widget[data-id], .wgrid .widget[data-id]').count();
    await p.locator('.wbadge.rm').first().click(); await p.waitForTimeout(300);
    const t = p.locator('.toast'); const t0 = Date.now();
    say(await t.count() === 1 && (await t.innerText()).includes('Widget removed'), 'toast "Widget removed" with Undo');
    const rects = await p.evaluate(() => [...document.querySelectorAll('.toast, .tabbar-wrap, [data-tabbar], .tp-ind')].map(e => ({c: e.className.toString().split(' ')[0], r: e.getBoundingClientRect().toJSON()})).filter(x => x.r.width > 0));
    const tr = rects.find(x => x.c === 'toast').r, others = rects.filter(x => x.c !== 'toast');
    say(others.every(o => !hit(tr, o.r)), 'toast clear of ' + others.map(o => o.c).join(', ') + ' (toast bottom ' + Math.round(tr.bottom) + ', bars start ' + Math.round(Math.min(...others.map(o => o.r.top))) + ')');
    await p.waitForTimeout(6000 - (Date.now() - t0));
    say(await t.count() === 1, 'still there at 6 s (7 s with Undo)');
    const bb = await t.boundingBox(); await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.waitForTimeout(3000);
    say(await t.count() === 1, 'hovered: stays past 7 s');
    await p.mouse.move(5, 5); await p.waitForTimeout(1000);
    say(await t.count() === 1, 'after the pointer leaves it stays at least 1.5 s more');
    await p.waitForTimeout(1500);
    say(await t.count() === 0, 'then it goes');
    await p.locator('#shell [data-act="lay.undo"]').first().click(); await p.waitForTimeout(500);
    say(await p.locator('.tpages .widget[data-id], .wgrid .widget[data-id]').count() === n0, 'the edit bar Undo brings the widget back');
    await p.locator('.wbadge.rm').first().click(); await p.waitForTimeout(300);
    await p.locator('.toast [data-act="undo"]').click(); await p.waitForTimeout(500);
    say(await p.locator('.tpages .widget[data-id], .wgrid .widget[data-id]').count() === n0 && await p.locator('.toast').count() === 0, 'the toast Undo brings it back and closes the toast');
    say(!errs.length, 'JS errors: ' + (errs.length ? errs.join('; ') : 'none'));
    await b.close();
  }
  console.log(bad ? bad + ' failed' : 'all passed'); process.exitCode = bad ? 1 : 0;
})();
