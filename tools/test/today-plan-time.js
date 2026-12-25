// Today: Plan a time for a task (CEO 2026-12-23). A task due yesterday is added through the hub, then:
//   Plan -> a free-time chip -> the task has that time today, the toast says so, Undo takes it back;
//   drag the task (mouse on the laptop, press and hold on the phone) onto a free time -> the same, snapped to 15 minutes.
//   node tools/test/today-plan-time.js [--widths 390,1440]      screenshots to $CI_SHOTS
const srv = require('./srv'), fs = require('fs');
const i = process.argv.indexOf('--widths'), widths = (i > 0 ? process.argv[i + 1] : '390,1440').split(',').map(Number), SHOTS = process.env.CI_SHOTS || '/tmp/today-plan-shots'; fs.mkdirSync(SHOTS, { recursive: true });
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
async function setup(w) {
  const r = await srv({ page: 'app/index.html', viewport: { width: w, height: w <= 700 ? 844 : 900 }, touch: w <= 700, wait: 4000 }), p = r.p;
  const id = await p.evaluate(async () => { const h = window.__hub || (window.__today && window.__today.hub); const t = await h.engine('todo'), y = new Date(Date.parse(h.today() + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10);
    const a = await t.addFull({ title: 'Pay the plumber', due: y, est: 30 }); return a.ids[0]; });
  for (let k = 0; k < 30 && !(await p.$(`[data-pt-task="${id}"], .widget[data-type="todo"] .wl[data-tid="${id}"]`)); k++) { await p.waitForTimeout(300);  }
  await p.waitForTimeout(1500); return { ...r, id };
}
const timeOf = (p, id) => p.evaluate(async (id) => { const h = window.__hub; const t = (await h.engine('todo')).byId(id); return t ? [t.due, t.dueTime || null, h.today()] : null; }, id);
(async () => {
  for (const w of widths) {
    // 1. Plan a time: chips
    let { b, p, errs, id } = await setup(w); const row = await p.$(`[data-pt-task="${id}"]`); ok(!!row || w > 700, `${w}: the late task is in Needs you with Plan`);
    if (!row && w > 700) ok(!!(await p.$(`.widget[data-type="todo"] .wl[data-tid="${id}"]`)), `${w}: on the laptop board the task is in the To-Do widget (Needs you does not repeat it, A16)`);
    if (row) {
      await p.click(`[data-act="day.plan|${id}"]`); await p.waitForSelector('.sheet [data-act^="pt.at|"]', { timeout: 5000 }).catch(() => {});
      const chips = await p.$$eval('.sheet [data-act^="pt.at|"]', (x) => x.map((e) => e.dataset.act.split('|')[1])); ok(chips.length > 0 && chips.every((c) => /^\d\d:(00|15|30|45)$/.test(c)), `${w}: free-time chips on 15-minute marks ${chips.join(' ')}`);
      await p.screenshot({ path: `${SHOTS}/plan-sheet-${w}.png` });
      if (chips.length) { await p.click(`.sheet [data-act="pt.at|${chips[0]}"]`); await p.waitForTimeout(1200);
        const t = await timeOf(p, id), toast = await p.evaluate(() => document.querySelector('.toast')?.textContent || ''); ok(t && t[0] === t[2] && t[1] === chips[0], `${w}: the task is at ${chips[0]} today (${t})`); ok(/Pay the plumber at .* today/.test(toast) && /Undo/.test(toast), `${w}: toast "${toast}"`);
        await p.click('.toast [data-act="undo"], .toast button:has-text("Undo")').catch(() => {}); await p.waitForTimeout(1200); const u = await timeOf(p, id); ok(u && u[0] !== u[2] && !u[1], `${w}: Undo puts it back (${u})`); }
    }
    await b.close();
    // 2. drag onto a free time
    ({ b, p, errs, id } = await setup(w)); const el = (await p.$(`[data-pt-task="${id}"] .day-text`)) || (await p.$(`.widget[data-type="todo"] .wl[data-tid="${id}"] .tb`));
    if (el) { const r = await el.boundingBox(), x = r.x + 20, y = r.y + r.height / 2;
      await p.mouse.move(x, y); await p.mouse.down(); if (w <= 700) await p.waitForTimeout(500); await p.mouse.move(x + 10, y + 10, { steps: 3 }); await p.waitForTimeout(300);
      const rows = await p.$$('.pt-free'); ok(rows.length > 0, `${w}: free times show as drop rows (${rows.length})`);
      if (rows.length) { const t = await rows[0].boundingBox(); await p.mouse.move(t.x + t.width / 2, t.y + 4, { steps: 8 }); await p.waitForTimeout(200); const lab = await p.$eval('.pt-free.is-over .tm', (e) => e.textContent).catch(() => ''); ok(/^Drop at /.test(lab), `${w}: the row under the finger says "${lab}"`);
        await p.screenshot({ path: `${SHOTS}/plan-drag-${w}.png` }); await p.mouse.up(); await p.waitForTimeout(1300);
        const tt = await timeOf(p, id); ok(tt && tt[0] === tt[2] && /^\d\d:(00|15|30|45)$/.test(tt[1] || ''), `${w}: dropped: the task has a time today (${tt})`); ok(!(await p.$('.pt-free')), `${w}: the drop rows are gone`); }
      else await p.mouse.up();
    } else ok(false, `${w}: no task row to drag`);
    ok(!errs.length, `${w}: no JS errors ${errs.join(' | ')}`); await b.close();
  }
  console.log(fail ? `${fail} failed` : 'ALL PASS'); process.exit(fail ? 1 : 0);
})();
