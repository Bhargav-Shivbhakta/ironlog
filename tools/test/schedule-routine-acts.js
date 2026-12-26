// Regression check (2026-12-26, C-4): the Schedule routine editor's actions moved to features/schedule/routine-acts.js, where the sheet state is read
// through D(). "Copy this day" and "Accept suggestions" spread D.to and D.pick and failed with "Something went wrong". This drives every routine
// action on the real app page at 1440 and fails on that toast, a missing control or a JS error.
//   NODE_PATH=$(npm root -g) node tools/test/schedule-routine-acts.js      exit 1 on any failure
const srv = require('./srv');
(async () => {
  const { b, p, errs } = await srv({ page: 'app/schedule/index.html', viewport: { width: 1440, height: 900 }, wait: 2500 });
  const fire = (a) => p.evaluate((a) => { const x = document.createElement('button'); x.dataset.act = a; x.hidden = true; document.body.append(x); x.click(); x.remove(); }, a);
  const click = async (sel) => { await p.locator(sel).filter({ visible: true }).first().click({ timeout: 4000 }); await p.waitForTimeout(500); };
  const toasts = async () => (await p.locator('.toast').allInnerTexts().catch(() => [])).join(' | ');
  const out = []; let bad = 0;
  const step = async (name, fn) => { try { await fn(); if (/Something went wrong/.test(await toasts())) throw new Error('"Something went wrong" toast'); out.push('ok   ' + name); }
    catch (e) { bad++; out.push('FAIL ' + name + ': ' + String(e.message).split('\n')[0]); } };
  const field = (v) => p.locator('#rt-n').fill(v).then(() => p.locator('#rt-n').dispatchEvent('input'));
  await step('rt.open', async () => { await fire('s.rt.open'); await p.waitForTimeout(800); if (!(await p.locator('.sheet').count())) throw new Error('no sheet'); });
  await step('rt.new + rt.save', async () => { await click('[data-act="s.rt.new"]'); await field('Regression block'); await click('[data-act="s.rt.save"]'); if (!/Regression block added/.test(await toasts())) throw new Error('no "added" toast'); });
  await step('rt.edit, rt.cancel, rt.keep, rt.discard', async () => { await click('.sheet [data-act^="s.rt.edit|"]'); await field('Changed'); await click('[data-act="s.rt.cancel"]'); await click('[data-act="s.rt.keep"]'); await click('[data-act="s.rt.cancel"]'); await click('[data-act="s.rt.discard"]'); });
  await step('rt.cats and back to the block', async () => { await click('.sheet [data-act^="s.rt.edit|"]'); await click('[data-act="s.rt.cats"]'); await click('[data-act="s.ce.ret"]'); if (!(await p.locator('#rt-n').count())) throw new Error('draft not back'); });
  await step('rt.del', async () => { await click('[data-act="s.rt.del"]'); if (!/removed/.test(await toasts())) throw new Error('no "removed" toast'); });
  await step('rt.copyday, rt.cp, rt.cpgo (Copy this day)', async () => { await p.reload(); await p.waitForTimeout(2500); await fire('s.rt.open'); await p.waitForTimeout(700); await click('[data-act="s.rt.copyday"]'); await click('.sheet [data-act^="s.rt.cp|"]'); await click('[data-act="s.rt.cpgo"]'); await p.waitForTimeout(600); });
  await step('rt.suggest, rt.sggo (Accept suggestions)', async () => { await p.reload(); await p.waitForTimeout(2500); await fire('s.rt.open'); await p.waitForTimeout(700); await fire('s.rt.suggest'); await p.waitForTimeout(700); const sg = p.locator('.sheet [data-act^="s.rt.sg|"]').filter({ visible: true }); if (await sg.count()) await sg.first().click(); await fire('s.rt.sggo'); await p.waitForTimeout(700); });
  await step('rt.paste, pt.read, pt.add', async () => { await p.reload(); await p.waitForTimeout(2500); await fire('s.rt.paste'); await p.waitForTimeout(700); const ta = p.locator('[data-in="pt.text"]').first(); await ta.fill('Monday 07:00-07:30 Regression run'); await ta.dispatchEvent('input'); await click('[data-act="s.pt.read"]'); await click('[data-act="s.pt.add"]'); if (!/blocks? added/.test(await toasts())) throw new Error('no "added" toast'); });
  if (errs.length) { bad++; out.push('FAIL JS errors: ' + errs.join(' | ')); }
  console.log(out.join('\n')); console.log(bad ? 'FAIL ' + bad : 'PASS'); await b.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
