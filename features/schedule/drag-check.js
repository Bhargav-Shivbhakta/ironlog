#!/usr/bin/env node
// Timeline drag proof (S-03, S-07): with the mouse a block moves and resizes on the 5-minute grid and warns on overlap; on a phone a swipe over the
// timeline scrolls and never moves a block (50 swipes), while a press-and-hold then drag lifts and moves it.
//   NODE_PATH=$(npm root -g) node features/schedule/drag-check.js
const srv = require('../../tools/test/srv');
const open = async (touch) => srv({ page: 'features/schedule/dev.html?widgets=schedule:L', viewport: touch ? { width: 390, height: 844 } : { width: 1440, height: 900 }, touch, wait: 700, init: () => localStorage.setItem('hub.hours', '24') });   // times read as 09:00 (the drag is checked here; the format by tools/test/time-format.js)
const go = async (p) => { await p.evaluate(() => { const e = document.createElement('button'); e.dataset.act = 's.tl.open|0'; document.body.append(e); e.click(); e.remove(); }); await p.waitForSelector('.tl-it', { timeout: 4000 }); await p.waitForTimeout(700); };
const times = (p, t) => p.evaluate((t) => { const e = [...document.querySelectorAll('.tl-it')].find((x) => x.textContent.includes(t)); return e ? e.querySelector('small').textContent : null; }, t);
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  let { b, p, errs } = await open(false); await go(p);
  const box = async (t) => p.evaluate((t) => { const e = [...document.querySelectorAll('.tl-it')].find((x) => x.textContent.includes(t)); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + 8, bottom: r.bottom, h: r.height }; }, t);
  const before = await times(p, 'Deep work'), px = await p.evaluate(() => +document.querySelector('#tl').dataset.px), bx = await box('Deep work');
  await p.mouse.move(bx.x, bx.y); await p.mouse.down(); await p.mouse.move(bx.x, bx.y + 30 * px, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(600);
  ok(before === '09:00–11:00' && (await times(p, 'Deep work')) === '09:30–11:30', 'mouse drag moves a block 30 minutes on the grid (' + before + ' -> ' + (await times(p, 'Deep work')) + ')');
  ok(await p.evaluate(() => !!document.querySelector('.toast')), 'a toast with Undo follows the move'); await p.click('.toast [data-act="undo"]').catch(() => {}); await p.waitForTimeout(500);
  ok((await times(p, 'Deep work')) === '09:00–11:00', 'Undo puts it back');
  const b2 = await box('Deep work'); const grip = await p.evaluate(() => { const g = [...document.querySelectorAll('.tl-it')].find((x) => x.textContent.includes('Deep work')).querySelector('.tl-grip').getBoundingClientRect(); return { x: g.x + g.width / 2, y: g.y + g.height / 2 }; });
  await p.mouse.move(grip.x, grip.y); await p.mouse.down(); await p.mouse.move(grip.x, grip.y + 22 * px, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(600);
  ok((await times(p, 'Deep work')) === '09:00–11:20', 'dragging the bottom edge resizes on the 5-minute grid (' + (await times(p, 'Deep work')) + ')');
  const b3 = await box('Deep work'); await p.mouse.move(b3.x, b3.y); await p.mouse.down(); await p.mouse.move(b3.x, b3.y + 300 * px, { steps: 8 });
  ok(await p.evaluate(() => /overlaps/i.test(document.getElementById('tl-warn').textContent)), 'dragging over another item shows "This overlaps with ..." while moving'); await p.mouse.up(); await p.waitForTimeout(500);
  await p.evaluate(() => { const e = [...document.querySelectorAll('.tl-it')].find((x) => x.textContent.includes('Lunch')); e.click(); }); await p.waitForTimeout(400);
  ok(await p.evaluate(() => !!document.querySelector('[data-act^="s.tl.nudge|"]')), 'tap a block: time buttons (the no-drag fallback) appear');
  ok(errs.length === 0, 'no JS errors on the laptop'); await b.close();
  ({ b, p, errs } = await open(true)); await go(p);
  const rect = await p.evaluate(() => { const r = document.querySelector('.sheet-body').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y, h: r.height }; });
  const cdp = await p.context().newCDPSession(p); const snap = () => p.evaluate(() => [...document.querySelectorAll('.tl-it')].map((e) => e.dataset.start + '-' + e.dataset.end).join());
  const s0 = await snap(); let moved = 0;
  for (let i = 0; i < 50; i++) { const x = rect.x + (i % 5) * 12 - 24, y0 = rect.y + rect.h * 0.75, y1 = rect.y + rect.h * 0.25;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] }); for (let k = 1; k <= 6; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 + (y1 - y0) * k / 6 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(30);
    if ((await snap()) !== s0) moved++; await p.evaluate(() => { document.querySelector('.sheet-body').scrollTop = 0; }); }
  ok(moved === 0, '50 swipes over the timeline on a 390 px phone moved no block (' + moved + ' moved)');
  ok(errs.length === 0, 'no JS errors during the swipes'); await b.close();
  // the hold test runs on a fresh page (not after 50 swipes), and waits for the lift itself instead of a fixed pause
  ({ b, p, errs } = await open(true)); await go(p);
  const cdp2 = await p.context().newCDPSession(p);
  const t = await p.evaluate(() => { const e = [...document.querySelectorAll('.tl-it')].find((x) => x.textContent.includes('Deep work')); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + 12 }; });
  await p.waitForTimeout(300); await cdp2.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: t.x, y: t.y }] });
  const lifted = await p.waitForSelector('.tl-it.lifted', { timeout: 4000 }).then(() => true).catch(() => false);
  for (let k = 1; k <= 6; k++) await cdp2.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: t.x, y: t.y + 12 * k }] }); await cdp2.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(700);
  ok(lifted, 'the block lifts while held');
  const after = await times(p, 'Deep work'); ok(after && after !== '09:00–11:00', 'press and hold, then drag, lifts and moves the block (' + after + ')');
  ok(errs.length === 0, 'no JS errors on the phone'); await b.close();
  process.exit(fails ? 1 : 0);
})();
