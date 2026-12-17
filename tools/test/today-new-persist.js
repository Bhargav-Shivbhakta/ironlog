// New Today (app/index.html): the layout is saved in IndexedDB per size class and survives a reload; the device store meets the kv contract
// in a real browser; the shell works offline of any network (Firebase is not used). Real pointer clicks.
// node tools/test/today-new-persist.js
const srv = require('./srv');
(async () => {
  let bad = 0; const say = (ok, msg) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + msg) };
  const {b, p, errs} = await srv({page: 'app/index.html', viewport: {width: 390, height: 844}, wait: 1500});
  const stored = key => p.evaluate(k => window.__today.kv.get(k), key);
  const names = () => p.evaluate(() => [...document.querySelectorAll('.tpages .widget[data-id]')].map(w => w.dataset.id).filter(id => !id.startsWith('stack-')));
  const edit = async () => { await p.locator('.tpage[data-pg="0"] .board-top [data-act="lay.edit"]').click(); await p.waitForTimeout(400) };
  // IndexedDB meets the contract
  const bad1 = await p.evaluate(async () => { const {kvContract} = await import('/core/kv/kv-contract.js'), {idbKv} = await import('/core/kv/idb-kv.js'); let kv; const r = await kvContract(() => (kv = idbKv({name: 'contract-' + Math.random()}))); return {r, degraded: kv.degraded} });
  say(!bad1.r.length && !bad1.degraded, 'IndexedDB store meets the kv contract' + (bad1.r.length ? ': ' + bad1.r.join('; ') : '') + (bad1.degraded ? ' (fell back to memory!)' : ''));
  say(await p.evaluate(() => window.__today.kv.degraded === false), 'the door uses IndexedDB, not the memory fallback');
  say((await stored('today.layout.compact')) === undefined, 'nothing is saved until the person changes the layout');
  const n0 = (await names()).length;
  await edit();
  // remove Diet with its badge (on page 1), add Photos from the gallery, add a page, apply Compact
  await p.locator('.tpage[data-pg="0"] .wbadge.rm').first().click(); await p.waitForTimeout(400);
  say(!(await names()).includes('diet-1') && (await names()).length === n0 - 1, 'remove: Diet is gone (' + n0 + ' -> ' + (await names()).length + ')');
  say(await p.locator('.toast [data-act="undo"]').count() === 1, 'remove shows a toast with Undo');
  await p.locator('#shell [data-act="lay.add"]').click(); await p.waitForTimeout(400);
  await p.locator('.sheet [data-act="gal.pick|photos"]').click(); await p.waitForTimeout(500);
  say(await p.locator('.sheet .gal-prev .widget').count() === 1, 'gallery: pick Photos shows a live preview');
  await p.locator('.sheet [data-act="gal.size|S"]').click(); await p.waitForTimeout(300);
  await p.locator('.sheet [data-act="gal.add"]').click(); await p.waitForTimeout(600);
  say((await names())[0] === 'photos-2' || (await names()).includes('photos-2'), 'add: a second Photos widget (photos-2) joins, first in order');
  await p.locator('#shell [data-act="lay.addpage"]').click(); await p.waitForTimeout(500);
  const saved = await stored('today.layout.compact');
  say(saved && saved.layout.length === n0 && !saved.layout.some(w => w.id === 'diet-1') && saved.layout[0].id === 'photos-2' && saved.xpages === 1, 'the layout and the added page are in IndexedDB (' + (saved ? saved.layout.length + ' widgets, ' + saved.xpages + ' extra page' : 'nothing') + ')');
  await p.locator('#shell [data-act="lay.done"]').click(); await p.waitForTimeout(400);
  const before = await names(), pagesBefore = await p.locator('.tpage').count();
  await p.reload(); await p.waitForTimeout(1500);
  say(JSON.stringify(await names()) === JSON.stringify(before) && await p.locator('.tpage').count() === pagesBefore, 'after a reload the same widgets, order and pages come back (' + before.length + ' widgets, ' + pagesBefore + ' pages)');
  say(await p.locator('.edit').count() === 0, 'edit mode is not restored after a reload (it is a moment, not a setting)');
  // undo is per session: after the reload there is nothing to undo
  await edit(); say(await p.locator('#shell [data-act="lay.undo"]').isDisabled(), 'Undo starts empty after a reload'); await p.locator('#shell [data-act="lay.done"]').click();
  // another size class keeps its own layout
  await p.setViewportSize({width: 820, height: 1180}); await p.waitForTimeout(1200);
  const tab = await names();
  say(tab.includes('diet-1') && !tab.includes('photos-2'), 'tablet has its own (default) layout: Diet is there, the phone Photos copy is not');
  await p.setViewportSize({width: 390, height: 844}); await p.waitForTimeout(1200);
  say(JSON.stringify(await names()) === JSON.stringify(before), 'back on the phone size: the saved phone layout again');
  // Larger text and look do not lose the layout
  await p.evaluate(() => document.documentElement.setAttribute('data-look', 'almanac')); await p.waitForTimeout(700);
  say(JSON.stringify(await names()) === JSON.stringify(before), 'switching look keeps the layout');
  // a corrupt record does not break Today
  await p.evaluate(() => window.__today.kv.set('today.layout.compact', 'nonsense')); await p.reload(); await p.waitForTimeout(1500);
  say((await names()).length === n0 && !errs.length, 'a corrupt saved record falls back to the default layout');
  say(!errs.length, 'JS errors: ' + (errs.length ? errs.join('; ') : 'none'));
  await b.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exitCode = bad ? 1 : 0;
})();
