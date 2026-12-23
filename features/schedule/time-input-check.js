#!/usr/bin/env node
// Schedule's typed time fields (routine block, task, event; lead 2026-12-23): shown in the person's format (Auto = en-US 12-hour, and 24),
// take 12- or 24-hour input ("6.30pm", "7:15 p.m.", "18.30", "1915"), store HH:MM, and a wrong time says how to type one in that format.
//   NODE_PATH=$(npm root -g) node features/schedule/time-input-check.js        (parser: engines/time/clock-input.test.js)
const srv = require('../../tools/test/srv');
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' ' + JSON.stringify(x))); };
(async () => { for (const hours of ['auto', '24']) { const { b, p, errs } = await srv({ page: 'features/schedule/dev.html?widgets=schedule:L', viewport: { width: 390, height: 844 }, touch: true, wait: 1300, init: (h) => { if (h !== 'auto') localStorage.setItem('hub.hours', h); }, initArg: hours });
  const h12 = hours === 'auto';
  // a task's time: placeholder in the person's format; "6:30 pm" saved, then shown back
  await p.click('.widget[data-type="schedule"] .sumline').catch(() => {}); await p.waitForTimeout(500); const tn = await p.$('.sheet [data-act^="s.tk.open|"]');
  if (!tn) ok(false, `${hours}: a task to open`); else { await tn.click(); await p.waitForTimeout(500);
    ok(await p.getAttribute('#tk-t', 'placeholder') === (h12 ? '9:00 AM' : '09:00'), `${hours}: the task time hint is in the person's format`, await p.getAttribute('#tk-t', 'placeholder'));
    await p.fill('#tk-t', h12 ? '6:30 pm' : '18:30'); await p.click('.sheet [data-act="s.tk.save"]'); await p.waitForTimeout(900);
    await p.click('.widget[data-type="schedule"] .sumline').catch(() => {}); await p.waitForTimeout(500); await p.click('.sheet [data-act^="s.tk.open|"] >> nth=0').catch(() => {}); await p.waitForTimeout(500);
    ok(await p.inputValue('#tk-t').catch(() => '') === (h12 ? '6:30 PM' : '18:30'), `${hours}: the task time is saved and shown back`, await p.inputValue('#tk-t').catch(() => '')); await p.keyboard.press('Escape'); await p.waitForTimeout(400); }
  await p.click('[data-act="s.menu|more"]'); await p.click('.cm-menu [data-act="s.rt.open"]'); await p.waitForTimeout(500);
  await p.click('.sheet [data-act^="s.rt.edit|"] >> nth=0'); await p.waitForTimeout(500);
  const f = await p.evaluate(() => { const s = document.querySelector('#rt-s'), e = document.querySelector('#rt-e'); return [s.value, e.value, s.inputMode]; });
  ok(h12 ? f[0] === '6:30 AM' && f[2] === 'text' : f[0] === '06:30' && f[2] === 'numeric', `${hours}: the routine field shows the stored start in the person's format`, f);
  await p.fill('#rt-s', h12 ? '6.30pm' : '18.30'); await p.fill('#rt-e', h12 ? '7:15 p.m.' : '1915'); await p.click('.sheet [data-act="s.rt.save"]').catch(() => p.click('.sheet button:has-text("Save block")')); await p.waitForTimeout(900);
  const list = await p.evaluate(() => (document.querySelector('.sheet') || {}).innerText || '');
  ok(list.includes(h12 ? '6:30 PM' : '18:30'), `${hours}: typed "${h12 ? '6.30pm' : '18.30'}" is saved as 18:30`, list.slice(0, 300));
  await p.click('.sheet [data-act^="s.rt.edit|"] >> nth=0').catch(() => {}); await p.waitForTimeout(400);
  await p.fill('#rt-s', 'nine-ish'); await p.click('.sheet [data-act="s.rt.save"]').catch(() => {}); await p.waitForTimeout(500);
  const err = await p.evaluate(() => (document.querySelector('.sheet .err, .sheet [role=alert]') || {}).innerText || '');
  ok(err.includes(h12 ? '9:00 AM' : '09:00'), `${hours}: a wrong time says how to type one, in the person's format`, err);
  await p.keyboard.press('Escape'); await p.waitForTimeout(400); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  ok(!errs.length, `${hours}: no JS errors`, errs.slice(0, 2)); await b.close(); }
  console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0); })();
