#!/usr/bin/env node
// Rating gaps 7, 8 and 9 (2026-12-23) with real clicks on the dev page, phone 390 and laptop 1440:
//  - To place: pick a task in the timeline's tray, take the next free time, Undo;
//  - Push the rest later: nudge Study session into Deep work, push, Undo;
//  - Stays put and timed steps in the routine editor, then the step ring in the block sheet while the block is on.
//   NODE_PATH=$(npm root -g) node features/schedule/gaps-check.js        exit 1 on any FAIL; screenshots to $CI_SHOTS
const srv = require('../../tools/test/srv'), SH = (process.env.CI_SHOTS || '/tmp/schedule-gaps') + '/'; require('fs').mkdirSync(SH, { recursive: true });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const fire = (p, a) => p.evaluate((a) => { const e = document.createElement('button'); e.dataset.act = a; document.body.append(e); e.click(); e.remove(); }, a);
const text = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.textContent).join(' | '), sel);
const undo = async (p) => { await p.click('.toast [data-act="undo"]').catch(() => {}); await p.waitForTimeout(600); };
(async () => {
  for (const w of [390, 1440]) {
    const { b, p, errs } = await srv({ page: 'features/schedule/dev.html?widgets=schedule:L', viewport: { width: w, height: w < 700 ? 844 : 900 }, touch: w < 700, wait: 1500 });
    const tag = '@' + w + ' ';
    // tray
    await fire(p, 's.tl.open|0'); await p.waitForSelector('.tl-it', { timeout: 5000 }); await p.waitForTimeout(400);
    const n0 = await p.locator('.tray .chip').count(); ok(n0 > 0, tag + 'the timeline has a "To place" tray (' + n0 + ' tasks)');
    if (n0) { await p.locator('.tray .chip').first().click(); await p.waitForTimeout(400);
      ok(await p.evaluate(() => document.querySelector('.tray .chip').getAttribute('aria-pressed') === 'true' && !!document.querySelector('.tl.picking')), tag + 'picking a task marks it and the timeline');
      await p.screenshot({ path: SH + 'tray-' + w + '.png' });
      await p.locator('[data-act^="s.tl.place|"]').first().click(); await p.waitForTimeout(700);
      ok(/ at /.test(await text(p, '.toast')), tag + 'Next free time places it, with a toast (' + (await text(p, '.toast')).slice(0, 60) + ')');
      ok((await p.locator('.tray .chip').count()) === n0 - 1, tag + 'the task leaves the tray'); await undo(p); }
    // push the rest later
    await p.evaluate(() => [...document.querySelectorAll('.tl-it')].find((x) => x.textContent.includes('Study session')).click()); await p.waitForTimeout(500);
    await p.locator('[data-act^="s.tl.nudge|"]', { hasText: '+30 min' }).first().click(); await p.waitForTimeout(800);
    await p.screenshot({ path: SH + 'nudged-' + w + '.png' });
    const hasPush = (await p.locator('[data-act="s.tl.push"]').count()) === 1; ok(hasPush, tag + 'after a move onto Deep work: "Push the rest later" (' + (await text(p, '#tl-warn')).slice(0, 80) + ' / toast: ' + (await text(p, '.toast')).slice(0, 80) + ')');
    if (!hasPush) { await b.close(); continue; }
    await p.screenshot({ path: SH + 'push-' + w + '.png' });
    await p.click('[data-act="s.tl.push"]'); await p.waitForTimeout(800);
    const deep = await p.evaluate(() => { const e = [...document.querySelectorAll('.tl-it')].find((x) => x.textContent.includes('Deep work')); return e && e.dataset.start + '-' + e.dataset.end; });
    ok(deep === '555-675', tag + 'Deep work slid to 9:15 to 11:15 (' + deep + ')'); ok(/block later|blocks later/.test(await text(p, '.toast')), tag + 'the toast says what moved');
    await undo(p); ok(await p.evaluate(() => { const e = [...document.querySelectorAll('.tl-it')].find((x) => x.textContent.includes('Deep work')); return e && e.dataset.start === '540'; }), tag + 'Undo puts Deep work back');
    await p.click('.sheet [data-act="sheet.close"], .sheet .sheet-close').catch(() => {}); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    // stays put and steps
    await fire(p, 's.rt.open'); await p.waitForTimeout(700);
    await p.locator('.sheet [data-act^="s.rt.edit|"]', { hasText: 'Deep work' }).first().click(); await p.waitForTimeout(500);
    await p.click('.sheet [data-act="s.rt.fixed|1"]'); await p.click('.sheet [data-act="s.rt.step.add"]'); await p.fill('[data-in="rt.step.0.title"]', 'Plan the day'); await p.fill('[data-in="rt.step.0.minutes"]', '15');
    await p.click('.sheet [data-act="s.rt.step.add"]'); await p.fill('[data-in="rt.step.1.title"]', 'Write'); await p.fill('[data-in="rt.step.1.minutes"]', '60');
    await p.screenshot({ path: SH + 'steps-editor-' + w + '.png' });
    await p.click('.sheet [data-act="s.rt.save"]'); await p.waitForTimeout(800);
    await p.locator('.sheet [data-act^="s.rt.edit|"]', { hasText: 'Deep work' }).first().click(); await p.waitForTimeout(500);
    ok(await p.evaluate(() => document.querySelector('[data-act="s.rt.fixed|1"]').getAttribute('aria-checked') === 'true' && document.querySelector('[data-in="rt.step.1.title"]').value === 'Write'), tag + 'Stays put and two steps were saved');
    await p.click('.sheet [data-act="s.rt.cancel"]').catch(() => {}); await p.keyboard.press('Escape'); await p.waitForTimeout(500);
    await fire(p, 's.tl.open|0'); await p.waitForSelector('.tl-it', { timeout: 5000 });
    ok(await p.evaluate(() => { const e = [...document.querySelectorAll('.tl-it')].find((x) => x.textContent.includes('Deep work')); return e && e.dataset.movable === '0'; }), tag + 'a block that stays put cannot be dragged');
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    const row = await text(p, '.widget .wl.now'); ok(/Write/.test(row), tag + 'the row on now names its step (' + row.replace(/\s+/g, ' ').slice(0, 60) + ')');
    await p.locator('.widget .wl.now .rowbtn').first().click(); await p.waitForTimeout(700);
    ok(await p.locator('.sheet .steprg').count() === 1, tag + 'the block sheet draws the step ring'); await p.screenshot({ path: SH + 'step-ring-' + w + '.png' });
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    // the guided morning plan and evening shutdown (rating gap 12)
    await fire(p, 's.rv.open|morning'); await p.waitForTimeout(700);
    ok(/Step 1 of 3/.test(await text(p, '.sheet')), tag + 'Plan my day opens on step 1 of 3');
    await p.click('.sheet [data-act="s.rv.step|1"]'); await p.waitForTimeout(400); ok(/Tasks to place/.test(await text(p, '.sheet')), tag + 'step 2: tasks to place');
    await p.screenshot({ path: SH + 'plan-day-' + w + '.png' });
    await p.click('.sheet [data-act="s.rv.step|2"]'); await p.waitForTimeout(400); await p.click('.sheet [data-act="s.rv.finish|morning"]'); await p.waitForTimeout(700);
    ok(/Have a good day/.test(await text(p, '.toast')), tag + 'Start the day');
    await fire(p, 's.rv.open|evening'); await p.waitForTimeout(700); await p.click('.sheet [data-act="s.rv.step|1"]'); await p.waitForTimeout(400);
    const tm = p.locator('.sheet [data-act$="~tomorrow"]'); ok((await tm.count()) > 0, tag + 'Close the day: each block not done has Tomorrow, Let go, Leave it');
    if (await tm.count()) await tm.first().click(); await p.waitForTimeout(300); await p.screenshot({ path: SH + 'close-day-' + w + '.png' });
    await p.click('.sheet [data-act="s.rv.step|2"]'); await p.waitForTimeout(300); await p.click('.sheet [data-act="s.rv.finish|evening"]'); await p.waitForTimeout(900);
    ok(/Day closed/.test(await text(p, '.toast')), tag + 'Close the day applies the choices (' + (await text(p, '.toast')).slice(0, 50) + ')'); await undo(p);
    ok(errs.length === 0, tag + 'no JS errors ' + errs.slice(0, 2).join(' | ')); await b.close();
  }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
