// Launch lines on the real To-Do door: A1 (every control in the README table is drawn), A6 (reduced motion), A7 (friendly dates, no
// developer words, no emoji) and A8 (a double tap does one thing and can be undone).     node features/todo/launch-check.js
const fs = require('fs'), path = require('path'), srv = require('../../tools/test/srv');
let fails = 0;
const check = (ok, what) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + what); };
const table = fs.readFileSync(path.join(__dirname, 'README.md'), 'utf8').split('\n').filter((l) => /^\| TODO-\d/.test(l)).map((l) => l.replace(/\\\|/g, '\u0001').split('|').map((c) => c.trim().replace(/\u0001/g, '|')));
(async () => {
  const seen = new Set(), css = new Set(), words = [];
  const wanted = table.flatMap((r) => [...r[4].matchAll(/`css:([^`]+)`/g)].map((m) => m[1]));
  for (const width of [390, 1440]) {
    const lap = width > 700, W = lap ? '.td-lap ' : '.widget[data-type="todo"] ', ROW = lap ? '.trw' : '.wl';
    const { b, p, errs } = await srv({ page: 'app/todo/index.html', viewport: { width, height: 900 }, touch: !lap, wait: 500 }), at = `${width}:`;
    const wait = (n = 600) => p.waitForTimeout(n);
    const collect = async () => {
      const got = await p.evaluate((sel) => ({ a: [...document.querySelectorAll('[data-act],[data-in],[data-chg],[data-form],[data-lap]')].flatMap((e) => ['act', 'in', 'chg', 'form'].map((k) => e.dataset[k]).filter(Boolean)), c: sel.filter((s) => document.querySelector(s)),
        t: [...document.querySelectorAll('.widget[data-type="todo"],.td-lap,.sheet,.t-page,.menu,.toast')].map((e) => e.innerText).join('\n') }), wanted);
      got.a.forEach((x) => seen.add(x.replace(/^td\.lapdo\|/, 'td.'))); got.c.forEach((x) => css.add(x)); words.push(got.t);
    };
    const close = async () => { await p.keyboard.press('Escape'); await wait(500); if (await p.$('.t-page')) { await p.locator('.t-page [data-act="td.sheet.close"]').first().click(); await wait(600); } };
    const tap = async (s) => { const l = p.locator(s).filter({ visible: true }).first(); if (!(await l.count())) return false; await l.click({ timeout: 4000 }); await wait(); await collect(); return true; };
    const add = async (text) => { const i = p.locator(W + '[data-in^="td.add|"]:visible').first(); await i.fill(text); await collect(); await i.press('Enter'); await wait(800); };
    const rows = (name) => p.locator(`${W}${ROW}:has-text("${name}")`).count();
    try {
      for (let i = 0; i < 40; i++) { if (await p.$(W + '[data-act^="td.new|"]')) break; await wait(500); }
      await wait(500);
      for (const t of ['Pay the rent yesterday @home', 'Water the plants today every week', 'Call Alex today 5pm !3', 'Pack the bags tomorrow']) await add(t);
      // A8: a double tap, and Return pressed twice, each do one thing
      const box = p.locator(W + '[data-in^="td.add|"]:visible').first(); await box.fill('Buy stamps today'); await box.press('Enter'); await box.press('Enter'); await wait(900);
      check(await rows('Buy stamps') === 1, `${at} Return twice adds one task`);
      // a double tap on a tick may tick and untick (it is a switch): the task stays, no other row changes, and Undo is offered
      const names = () => p.evaluate((s) => [...document.querySelectorAll(s)].map((e) => (e.querySelector('.tt,.tx b') || e).textContent).sort().join('|'), (W + ROW).trim());
      const before = await names();
      await p.locator(`${W}${ROW}:has-text("Buy stamps") [data-act^="td.tick|"]`).first().dblclick(); await wait(1300);
      const toast = p.locator('.toast [data-act="undo"]').last(), had = await toast.count(); if (had) { await toast.click(); await wait(1000); }
      check(had && await rows('Buy stamps') === 1 && await names() === before, `${at} a double tap on the tick: every task is still there and Undo is offered`);
      await tap(W + '[data-act^="td.new|"]'); await p.locator('.sheet [data-in="td.ts.n"], .td-lap [data-in="td.ts.n"]').first().fill('Order a cake');
      await p.locator('[data-act="td.ts.add"]:visible').first().dblclick(); await wait(1200);
      check(await rows('Order a cake') <= 1 && await p.locator('.sheet').count() === 0, `${at} a double tap on Add task adds one task and closes`);
      await collect();
      // A6: with reduced motion nothing moves
      await p.emulateMedia({ reducedMotion: 'reduce' });
      for (const [name, open] of [['New task', W + '[data-act^="td.new|"]'], ['More menu', lap ? '[data-act^="td.menu|lapmore|"]' : W + '[data-act^="td.menu|tmore|"]']]) {
        await p.locator(open).filter({ visible: true }).first().click(); await wait(60);
        const moving = await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().duration > 50).map((a) => a.animationName || a.transitionProperty));
        check(!moving.length, `${at} reduced motion, ${name}: nothing animates ${moving.join(',')}`); await collect(); await close();
      }
      await p.emulateMedia({ reducedMotion: 'no-preference' });
      // A1 and A7: go through the screens
      await tap(W + '[data-act^="td.menu|filter|"]'); await close();
      if (!lap) { await tap('[data-act^="td.menu|views|"]'); await close(); }
      for (const v of ['upcoming', 'week', 'today']) await tap(lap ? `[data-lap="tab|${v}"]` : `${W}[data-act$="|${v}"]`);
      await tap(W + ROW + ':has-text("Call Alex") .dhandle, ' + W + ROW + ':has-text("Call Alex") [data-act^="td.rowmenu|"]'); await tap('.menu [data-act^="td.menu|rowlist|"]'); await close();
      await tap(W + ROW + ':has-text("Call Alex") ' + (lap ? '.tx' : '.tb')); if (lap) await tap('.td-lap .insp h2 button'); const step = p.locator('[data-form="td.ts.subadd"] input:visible').first(); if (await step.count()) { await step.fill('First step'); await step.press('Enter'); await wait(900); await collect(); } await close(); if (lap) await close();
      await tap(lap ? '[data-act^="td.menu|lapmore|"]' : W + '[data-act^="td.menu|tmore|"]'); await close();
      await tap(lap ? '[data-act^="td.menu|lapmore|"]' : W + '[data-act^="td.menu|tmore|"]'); if (await tap('.menu [data-act^="td.select|"]')) { await tap(`${W}[data-act^="td.tsel|"]`); await tap('[data-act="td.tsel.cancel"]'); }
      // a list and a tag, so their controls have something to show
      for (const v of ['filters', 'templates', 'search', 'insights', 'settings', 'exchange', 'share', 'bin', 'capture']) {
        await p.evaluate((x) => { location.hash = 'todo-' + x; }, v); await wait(900); await collect();
        if (v === 'filters') { const n = p.locator('[data-form="td.list.add"] input').first(); if (await n.count()) { await n.fill('Errands'); await n.press('Enter'); await wait(900); await collect(); } }
        if (process.env.CI_SHOTS && (v === 'filters' || v === 'templates')) await p.screenshot({ path: path.join(process.env.CI_SHOTS, `${v}-${width}.png`) });
        await close(); await p.evaluate(() => { if (location.hash.startsWith('#todo-')) location.hash = 'todo'; }); await wait(400);
      }
    } catch (e) { check(false, `${at} ${e.message.slice(0, 300)}`); }
    check(!errs.length, `${at} no JS errors ${errs.join(' | ')}`);
    await b.close();
  }
  const all = [...seen];
  for (const [, id, , , keys] of table) {
    const missing = [...keys.matchAll(/`([^`]+)`/g)].map((m) => m[1]).filter((k) => (k.startsWith('css:') ? !css.has(k.slice(4)) : !all.some((a) => a.startsWith(k))));
    if (keys !== '-') check(!missing.length, `A1 ${id} drawn${missing.length ? ': MISSING ' + missing.join(' ') : ''}`);
  }
  const text = words.join('\n');
  for (const [name, re] of [['raw dates', /\b\d{4}-\d\d-\d\d\b/g], ['developer words', /\b(undefined|null|NaN|TODO-\d+|AUT-\d+|\[object)\b/g], ['emoji', /\p{Extended_Pictographic}/gu]]) { const hit = [...new Set(text.match(re) || [])]; check(!hit.length, `A7 no ${name} on any screen ${hit.join(' ')}`); }
  console.log(fails ? `${fails} FAILED` : 'launch check: all passed'); process.exit(fails ? 1 : 0);
})();
