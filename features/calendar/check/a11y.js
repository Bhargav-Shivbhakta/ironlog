// Launch line A6 for Calendar (adapted from features/notes/test/a11y.js): every control on the widget and in its sheets has a name for a screen reader,
// the keyboard alone adds an event (Tab, Enter, typing, Enter on Add), Escape closes a sheet, reduced motion stops movement. Sample data only.
// Run: NODE_PATH=$(npm root -g) node features/calendar/check/a11y.js        (on GitHub: node tools/ci/submit.js --cmd "node features/calendar/check/a11y.js")
const srv = require('../../../tools/test/srv');
let fails = 0; const ok = (c, name, extra = '') => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + name + (extra ? ' ' + extra : '')); };
const nameless = () => [...document.querySelectorAll('.widget[data-type="calendar"], .sheet, .menu')].flatMap((root) => [...root.querySelectorAll('button,a[href],input,select,textarea,summary,[role="textbox"],[tabindex]:not([tabindex="-1"])')]).filter((el) => {
  if (el.closest('[aria-hidden="true"]') || el.disabled || !el.getClientRects().length || el.type === 'hidden') return false;
  const by = el.getAttribute('aria-labelledby'), label = el.id && document.querySelector(`label[for="${el.id}"]`);
  return !(el.getAttribute('aria-label') || (by && document.getElementById(by)) || label || el.closest('label') || el.textContent.trim() || el.getAttribute('title') || el.getAttribute('placeholder'));
}).map((el) => el.outerHTML.slice(0, 110));
const W = '.widget[data-type="calendar"]';
(async () => {
  for (const [width, size] of [[390, 'L'], [1440, 'W']]) {
    const { b, p, errs } = await srv({ page: `features/calendar/dev.html?widgets=calendar:${size}`, viewport: { width, height: 900 }, wait: 0 });
    await p.waitForSelector(W + '[data-state="ready"]', { timeout: 30000 }); await p.waitForTimeout(1500);
    let bad = (await p.evaluate(nameless)).map((x) => 'widget: ' + x);
    // each sheet the widget opens: Add, an item, More (and what More lists), Show
    const open = async (sel, tag) => { const l = p.locator(sel + ':visible').first(); if (!(await l.count())) { bad.push(tag + ': no control ' + sel); return false; } await l.click(); await p.waitForTimeout(900); bad = bad.concat((await p.evaluate(nameless)).map((x) => tag + ': ' + x)); return true; };
    const close = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(600); };
    await open(W + ' [data-act="cal.add"]', 'add'); await close();
    ok(!(await p.locator('.sheet').count()), `${width}: Escape closes the sheet`);
    await open(W + ' [data-act^="cal.item|"]', 'item'); await close();
    if (await p.locator(W + ' [data-act^="cal.browse"]:visible').count()) { await open(W + ' [data-act^="cal.browse"]', 'browse'); await close(); }
    if (await p.locator(W + ' [data-act^="cal.menu"]:visible').count()) { await open(W + ' [data-act^="cal.menu"]', 'more'); await close(); }
    ok(!bad.length, `${width}: every control has a name for a screen reader`, JSON.stringify(bad.slice(0, 8)));
    // keyboard only: Tab to Add, Enter, type plain words, Tab to the Add button, Enter
    const tabTo = async (sel) => { for (let i = 0; i < 150; i++) { await p.keyboard.press('Tab'); if (await p.evaluate((s) => !!document.activeElement && document.activeElement.matches(s), sel)) return true; } return false; };
    // Enter on the week arrow redraws the widget: focus must stay on the arrow (so Enter again moves on), and the week must move
    await p.evaluate(() => document.activeElement && document.activeElement.blur());
    if (await tabTo(W + ' [data-act="cal.wk|1"]')) {
      const before = await p.evaluate(() => document.querySelector('.widget[data-type="calendar"]').innerText);
      await p.keyboard.press('Enter'); await p.waitForTimeout(900);
      ok(await p.evaluate(() => !!document.activeElement && document.activeElement.dataset.act === 'cal.wk|1'), `${width}: focus stays on the week arrow after Enter`, JSON.stringify(await p.evaluate(() => document.activeElement && document.activeElement.outerHTML.slice(0, 80))));
      ok(before !== await p.evaluate(() => document.querySelector('.widget[data-type="calendar"]').innerText), `${width}: Enter on the arrow moves the week`);
      await p.keyboard.press('Enter'); await p.waitForTimeout(900);
      ok(await p.evaluate(() => !!document.activeElement && document.activeElement.dataset.act === 'cal.wk|1'), `${width}: and again after a second Enter`);
      await p.evaluate(() => document.querySelector('.widget[data-type="calendar"] [data-act="cal.today"]')?.click()); await p.waitForTimeout(800);
    } else ok(false, `${width}: Tab reaches the week arrow`);
    await p.evaluate(() => document.activeElement && document.activeElement.blur());
    ok(await tabTo(W + ' [data-act="cal.add"]'), `${width}: Tab reaches Add`); await p.keyboard.press('Enter'); await p.waitForTimeout(900);
    ok(await p.locator('.sheet #f-quick').count() === 1, `${width}: Enter opens the add sheet`);
    const focusIn = await p.evaluate(() => !!document.activeElement.closest('.sheet')); ok(focusIn, `${width}: focus moves into the sheet`);
    if (!(await p.evaluate(() => document.activeElement.id === 'f-quick'))) await tabTo('.sheet #f-quick');
    await p.keyboard.type('Keyboard check tomorrow at 3pm'); await p.waitForTimeout(500);
    ok(await tabTo('.sheet [data-act="cal.f.save"]'), `${width}: Tab reaches the Add button`); await p.keyboard.press('Enter'); await p.waitForTimeout(1500);
    ok(await p.evaluate(() => document.body.innerText.includes('Added')), `${width}: Enter adds the event (toast)`);
    ok(await p.evaluate(() => !document.querySelector('.sheet') || !document.querySelector('.sheet #f-quick')), `${width}: the add sheet closes after saving`);
    await p.emulateMedia({ reducedMotion: 'reduce' }); await p.waitForTimeout(300);
    const moving = await p.evaluate(() => [...document.querySelectorAll('.widget[data-type="calendar"] *, .sheet *')].filter((el) => { const s = getComputedStyle(el); return s.transitionDuration.split(',').some((x) => parseFloat(x) > 0.01) || (s.animationName !== 'none' && parseFloat(s.animationDuration) > 0.01); }).slice(0, 5).map((el) => el.className.toString().slice(0, 40)));
    ok(!moving.length, `${width}: reduced motion stops all movement`, JSON.stringify(moving));
    ok(!errs.length, `${width}: no JS errors`, JSON.stringify(errs.slice(0, 3))); await b.close();
  }
  console.log('TOTAL', fails, 'FAIL'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
