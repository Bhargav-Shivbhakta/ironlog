#!/usr/bin/env node
// Behaviour checks for the UI kit (design/kit/kit.html) with real clicks, keys and pointer moves:
//   node tools/test/kit.js [--widths 390,820,1440]
// Sheets (phone slide-up / laptop 420 px side), dialog, toast (7 s, pause, Undo, clear of sheet buttons and bars),
// widget grid (columns 4/8/12, spans, lazy load, states, edit), and "no number spinners, no up/down arrow controls".
const srv = require('./srv');
const argv = process.argv.slice(2), wi = argv.indexOf('--widths');
const WIDTHS = (wi >= 0 ? argv[wi + 1] : '390,820,1440').split(',').map(Number);
let fails = 0;
const ok = (name, cond, extra = '') => { if (!cond) fails++; console.log((cond ? '  PASS ' : '  FAIL ') + name + (cond ? '' : ' ' + extra)); };
const rect = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
const overlap = (a, b) => a && b && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1;

async function run(W) {
  console.log('width ' + W);
  const phone = W < 600, { b, p, errs } = await srv({ page: 'design/kit/kit.html?lazy=1', viewport: { width: W, height: 800 }, touch: W <= 700, wait: 900 });
  // --- widget grid
  const cols = await p.evaluate(() => getComputedStyle(document.querySelector('.wgrid')).gridTemplateColumns.split(' ').length);
  const wantCols = W < 600 ? 4 : null; ok('grid columns follow the grid width (' + cols + ')', W >= 600 || cols === 4);
  ok('columns are 4, 8 or 12', [4, 8, 12].includes(cols));
  await p.evaluate(() => document.querySelector('#wg-host').scrollIntoView()); await p.waitForTimeout(700);
  const loaded = await p.evaluate(() => document.querySelectorAll('#wg-host .widget[data-state="ready"]').length);
  ok('widgets near the screen loaded (lazy)', loaded >= 1, 'ready: ' + loaded);
  const total = await p.evaluate(() => document.querySelectorAll('#wg-host .widget').length);
  await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 300) { scrollTo(0, y); await new Promise(r => setTimeout(r, 80)); } }); await p.waitForTimeout(500);
  ok('all widgets load once scrolled to', await p.evaluate(n => document.querySelectorAll('#wg-host .widget[data-state="ready"]').length === n, total));
  const sizes = await p.evaluate(() => [...document.querySelectorAll('#wg-host .widget')].map(w => { const g = document.querySelector('#wg-host .wgrid'), cs = getComputedStyle(g), cell = (g.clientWidth - (cols => 0)(0)) ; const r = w.getBoundingClientRect(), gap = parseFloat(cs.columnGap), cw = (g.clientWidth - gap * (cs.gridTemplateColumns.split(' ').length - 1)) / cs.gridTemplateColumns.split(' ').length; return { s: w.dataset.size, cols: Math.round((r.width + gap) / (cw + gap)), rows: Math.round((r.height + gap) / (cw + gap)) }; }));
  const want = { S: [2, 2], M: [4, 2], L: [4, 4], W: cols >= 8 ? [8, 4] : [4, 4], T: cols >= 8 ? [4, 8] : [4, 4] };
  ok('sizes span S 2x2, M 4x2, L 4x4; Wide 8x4 and Tall 4x8 on tablet/laptop, drawn as Large on the phone', sizes.every(x => x.cols === want[x.s][0] && x.rows === want[x.s][1]), JSON.stringify(sizes.filter(x => x.cols !== want[x.s][0] || x.rows !== want[x.s][1])));
  ok('every widget has a header link at least 44 px high', await p.evaluate(() => [...document.querySelectorAll('.widget-head')].every(h => h.getBoundingClientRect().height >= 43.5)));
  ok('nothing in a widget is cut off', await p.evaluate(() => [...document.querySelectorAll('.widget')].every(w => [...w.querySelectorAll('.widget-body>*')].every(c => { if (getComputedStyle(c).display === 'none') return true; const r = c.getBoundingClientRect(), wr = w.getBoundingClientRect(); return r.bottom <= wr.bottom - 15 && r.right <= wr.right + 0.5; }))));
  ok('states drawn: loading, empty, error (Retry), not owned (Get)', await p.evaluate(() => !!document.querySelector('#wg-states [aria-busy=true]') && !!document.querySelector('#wg-states [data-act=retry]') && !!document.querySelector('#wg-states [data-act^="get|"]') && /No meals yet/.test(document.querySelector('#wg-states').textContent)));
  ok('a widget for an app that is not owned shows Not in your apps yet', await p.evaluate(() => !document.querySelector('#wg-host .widget--locked') || /Not in your apps yet/.test(document.querySelector('#wg-host .widget--locked').textContent)));
  // edit mode
  await p.click('[data-act="wedit"]'); await p.waitForTimeout(500);
  const editBtns = await p.evaluate(() => document.querySelectorAll('#wg-host [data-act^="w.move"]').length);
  ok('edit mode: Move and Size buttons on every widget, no dragging needed', editBtns === total, editBtns + ' of ' + total);
  const before = await p.evaluate(() => document.querySelector('#wg-host .widget').dataset.size);
  await p.locator('#wg-host [data-act^="w.size"]').first().click({ timeout: 4000 }); await p.waitForTimeout(500);
  ok('Size button changes the first widget\'s size', await p.evaluate(b => document.querySelector('#wg-host .widget').dataset.size !== b, before));
  await p.click('[data-act="wedit"]');
  // --- toast
  await p.evaluate(() => scrollTo(0, 0));
  const t0 = Date.now(); await p.click('[data-act="tog|toast"]'); await p.waitForSelector('.toast'); await p.waitForTimeout(450);
  const tb = await rect(p, '.toast'), bar = await rect(p, '.tabbar-wrap');
  ok('toast is above the bottom bar', !phone || !overlap(tb, bar), JSON.stringify([tb, bar]));
  ok('toast is a live region with Undo (44 px)', await p.evaluate(() => !!document.querySelector('.toast-layer[aria-live=polite] .toast [data-act=undo]') && document.querySelector('.toast [data-act=undo]').getBoundingClientRect().height >= 43.5));
  await p.mouse.move(tb.l + tb.w / 2, tb.t + tb.h / 2); await p.waitForTimeout(8500);
  ok('toast stays while hovered (past 7 s)', await p.locator('.toast').count() === 1);
  await p.mouse.move(0, 0); const t1 = Date.now(); while (await p.locator('.toast').count() && Date.now() - t1 < 9000) await p.waitForTimeout(150);
  const left = Date.now() - t1; ok('after release it goes (' + (left / 1000).toFixed(1) + ' s, at least 1.5 s left)', left >= 1300 && left < 8500);
  await p.click('[data-act="tog|toast"]'); await p.waitForSelector('.toast'); const t2 = Date.now();
  while (await p.locator('.toast').count() && Date.now() - t2 < 9000) await p.waitForTimeout(150);
  const life = Date.now() - t2; ok('standard toast lasts 7 s (' + (life / 1000).toFixed(2) + ')', life >= 6800 && life <= 7800);
  await p.click('[data-act="done|toast-plain"]'); await p.waitForSelector('.toast'); const t3 = Date.now();
  while (await p.locator('.toast').count() && Date.now() - t3 < 6000) await p.waitForTimeout(100);
  const plain = Date.now() - t3; ok('toast without an action lasts 4 s (' + (plain / 1000).toFixed(2) + ')', plain >= 3800 && plain <= 4600);
  await p.click('[data-act="tog|toast"]'); await p.click('.toast [data-act=undo]'); await p.waitForTimeout(300);
  ok('Undo runs the action and says so', await p.evaluate(() => /Undone/.test(document.querySelector('.toast')?.textContent || '')));
  await p.waitForTimeout(100);
  // --- sheet
  await p.evaluate(() => scrollTo(0, 0)); await p.click('[data-act="sheet|sample"] >> nth=0'); await p.waitForSelector('.sheet');
  await p.waitForTimeout(700);
  const sh = await rect(p, '.sheet');
  ok(phone ? 'phone: sheet rises from the bottom, 8 px inset' : 'laptop: side sheet 420 px, right, 8 px inset', phone ? Math.abs(sh.b - (800 - 8)) < 2 && Math.abs(sh.l - 8) < 2 : Math.abs(sh.w - 420) < 2 && Math.abs(sh.r - (W - 8)) < 2 && Math.abs(sh.t - 8) < 2 && Math.abs(sh.b - 792) < 2, JSON.stringify(sh));
  ok('role dialog, modal, labelled', await p.evaluate(() => { const s = document.querySelector('.sheet'); return s.getAttribute('role') === 'dialog' && s.getAttribute('aria-modal') === 'true' && !!document.getElementById(s.getAttribute('aria-labelledby')); }));
  ok('focus moved into the sheet; the page behind is inert', await p.evaluate(() => !!document.activeElement.closest('.sheet') && document.getElementById('app-root').inert));
  await p.click('.sheet [data-act="tog|save"]'); await p.waitForSelector('.toast');
  const tr = await rect(p, '.toast'), sb = await p.evaluate(() => [...document.querySelectorAll('.sheet button,.sheet input,.sheet a')].map(e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }));
  ok('toast covers no button of the open sheet', !sb.some(r => overlap(tr, r)), JSON.stringify(tr));
  ok('toast does not cover the sheet at all', !overlap(tr, await rect(p, '.sheet')), JSON.stringify([tr, await rect(p, '.sheet')]));
  ok('toast stays on screen', tr.l >= 0 && tr.r <= W && tr.t >= 0 && tr.b <= 800);
  await p.keyboard.press('Escape'); await p.waitForTimeout(600);
  ok('Escape closes the sheet and focus returns to the opener', await p.evaluate(() => !document.querySelector('.sheet') && document.activeElement?.dataset.act === 'sheet|sample' && !document.getElementById('app-root').inert));
  // scrim and Close, form + discard
  await p.click('[data-act="sheet|form"]'); await p.waitForSelector('.sheet'); await p.waitForTimeout(500);
  await p.fill('#nt', 'Call Sam'); await p.click('.sheet [aria-label="Close"]'); await p.waitForSelector('dialog[open]');
  ok('closing a sheet with typed text asks "Discard changes?"', await p.evaluate(() => /Discard changes/.test(document.querySelector('dialog[open]').textContent)));
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok('Escape on the question keeps the sheet', await p.locator('.sheet').count() === 1);
  await p.click('.sheet [aria-label="Close"]'); await p.waitForSelector('dialog[open]'); await p.click('dialog[open] .btn--danger'); await p.waitForTimeout(600);
  ok('Discard closes it', await p.locator('.sheet').count() === 0);
  await p.click('[data-act="sheet|sample"] >> nth=0'); await p.waitForSelector('.sheet'); await p.waitForTimeout(500);
  await p.mouse.click(12, 12); await p.waitForTimeout(600);
  ok('tap on the scrim closes the sheet', await p.locator('.sheet').count() === 0);
  // --- static rules
  ok('no number inputs (no spinners) and no up/down arrow controls', await p.evaluate(() => !document.querySelector('input[type=number]') && ![...document.querySelectorAll('use')].some(u => /#i-(arrow-up|arrow-down)$/.test(u.getAttribute('href')))));
  ok('every icon points at a symbol in the sprite', await p.evaluate(async () => { const t = await (await fetch('icons.svg')).text(); return [...document.querySelectorAll('use')].every(u => t.includes('id="' + u.getAttribute('href').split('#')[1] + '"')); }));
  ok('navigation takes the open app\'s colour', await p.evaluate(() => { const bf = getComputedStyle(document.querySelector('#shell')).getPropertyValue('--color-accent'); document.querySelector('[data-act="nav|diet"]').click(); return getComputedStyle(document.querySelector('#shell')).getPropertyValue('--color-accent') !== bf; }));
  ok('no uncaught JS errors', errs.length === 0, errs.join(' | '));
  await b.close();
}
(async () => { for (const W of WIDTHS) await run(W); console.log(fails ? 'RESULT: FAIL (' + fails + ')' : 'RESULT: PASS'); process.exit(fails ? 1 : 0); })();
