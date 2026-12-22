#!/usr/bin/env node
// Real clicks on features/water/dev.html for every control the original Hub water widget had and the first build lost (review 2026-12-21).
//   node features/water/test/parity.js
const path = require('path'); const { open } = require(path.join(__dirname, '../../../tools/test/lib/open'));
const W = '.widget[data-type="water"] '; let fails = 0; const say = (ok, m) => { console.log((ok ? 'PASS ' : 'FAIL ') + m); if (!ok) fails++; };
(async () => {
  const r = await open({ page: 'features/water/dev.html?widgets=water:L&time=13:00', look: 'precision', W: 390 }), p = r.p;
  const E = (f, a) => p.evaluate(f, a), wait = (n = 500) => p.waitForTimeout(n), click = async (s) => { await p.locator(s).first().click(); await wait(); };
  const esc = async () => { await E(() => document.activeElement && document.activeElement.blur()); await p.keyboard.press('Escape'); await wait(600); };
  const total = () => E(() => window.__water.engine.total()), st = () => E(() => window.__water.engine.state()), sips = (d) => E((d) => window.__water.engine.sips(d || undefined), d), plan = (d) => E((d) => window.__water.engine.plan(d || undefined), d);
  const shot = async (n) => { if (process.env.CI_SHOTS) await p.screenshot({ path: path.join(process.env.CI_SHOTS, 'water-' + n + '.png') }); };
  const text = (s) => E((s) => [...document.querySelectorAll(s)].map((e) => e.innerText).join(' | '), s);
  const openPlan = () => click(W + '[data-act="wt.planopen"]'), fill = async (s, v) => { const l = p.locator(s).first(); await l.click(); await l.fill(v); };
  await wait(800);

  // missed (12:30): top row logs the planned time; the sheet has Now, Skip, Un-skip
  let missed = (await plan()).find((x) => x.s === 'missed'); say(!!missed, 'a missed drink in the sample: ' + (missed && missed.time));
  await openPlan(); say(/Missed/.test(await text('.sheet .plist')) && /Drank at/.test(await text('.sheet .plist')) && /reminder on/.test(await text('.sheet .plist')), 'status words: Missed, Drank at, reminder on'); await shot('plan');
  await click(`.sheet [data-act="wt.ptick|${missed.id}"]`); say((await sips()).slice(-1)[0].at === missed.time, 'tick on a missed drink logs the planned time'); await click(`.sheet [data-act="wt.ptick|${missed.id}"]`);
  await click(`.sheet [data-act="wt.ptnow|${missed.id}"]`); say((await sips()).slice(-1)[0].at === 780, '"Now" logs it now'); await click(`.sheet [data-act="wt.ptick|${missed.id}"]`);
  const before = await total(); await click(`.sheet [data-act="wt.skip|${missed.id}"]`); await click(`.sheet [data-act="wt.skip|${missed.id}"]`);
  say(!(await plan()).find((x) => x.id === missed.id).skipped && (await total()) === before, 'skip and Un-skip without logging');
  await E(async (id) => { await window.__water.engine.add(100, { plan: id }); await window.__water.widget.refresh(); }, missed.id); await wait();
  await click(`.sheet [data-act="wt.untick|${missed.id}"]`); say((await plan()).find((x) => x.id === missed.id).fill === 0, 'Untick removes a part-filled drink');
  const up = (await plan()).filter((x) => x.s === 'up').pop(); await click(`.sheet [data-act="wt.premind|${up.id}"]`); say((await plan()).find((x) => x.id === up.id).remind === false, 'bell on one planned drink');
  // plan any amount + Enter
  await fill('.sheet [data-bind="plan.t"]', '16:20'); await fill('.sheet [data-bind="plan.ml"]', '425'); await p.keyboard.press('Enter'); await wait();
  say((await plan()).some((x) => x.time === 980 && x.ml === 425), 'plan 425 ml at 16:20 with Enter'); await esc();

  // custom: typed amount and time
  await click(W + '[data-act="wt.custom"]'); await fill('.sheet [data-bind="cu.ml"]', '2500'); await fill('.sheet [data-bind="cu.at"]', '9:10'); await shot('custom');
  say(/Log 2,500 ml/.test(await text('.sheet .sheet-foot')), 'the Log button follows the typed amount'); await click('.sheet [data-act="wt.clog"]');
  let l = (await sips()).slice(-1)[0]; say(l.ml === 2500 && l.at === 550, `custom 2500 ml at 9:10: ${l.ml} at ${l.at}`);

  // 7-day bars fill the button
  const bars = await E(() => { const b = document.querySelector('.bars7btn'), a = b.querySelector('.bars7'); return [b.clientWidth, a.getBoundingClientRect().width]; });
  say(bars[1] > bars[0] * 0.95, `7-day bars span ${Math.round(bars[1])} of ${bars[0]} px`); await shot('widget');

  // 30 days -> a past day: log, custom, Undo, plan
  await click(W + '[data-act="wt.days"]'); const bb = await p.locator('.sheet [data-scrub]').boundingBox(); await p.mouse.click(bb.x + bb.width * 0.55, bb.y + bb.height / 2); await wait();
  await shot('days'); await click('.sheet [data-act^="wt.day|"]'); const date = await E(() => window.__water.engine.ctx().today).then(async () => (await text('.sheet h3')));
  say(/\w{3} \d+ \w{3}/.test(date), 'past day opens: ' + date.replace(/\n/g, ' · ')); await shot('day');
  const key = await E(() => { const e = window.__water.engine, t = e.ctx().today, h = document.querySelector('.sheet h3').firstChild.textContent; for (let i = 1; i < 40; i++) { const d = new Date(Date.parse(t) - i * 864e5); if (h.includes(' ' + d.getUTCDate() + ' ')) return d.toISOString().slice(0, 10); } });
  const t0 = await E((d) => window.__water.engine.total(d), key), today0 = await total();
  await click('.sheet [data-act^="wt.dadd|250"]'); say((await E((d) => window.__water.engine.total(d), key)) === t0 + 250 && (await total()) === today0, 'logs on that day, not today');
  await click('.sheet [data-act="wt.dundo"]'); say((await E((d) => window.__water.engine.total(d), key)) === t0, 'Undo last drink on that day');
  await click('.sheet [data-act="wt.dcustom"]'); await fill('.sheet [data-bind="cu.ml"]', '330'); await click('.sheet [data-act="wt.clog"]'); await wait();
  l = (await sips(key)).slice(-1)[0]; say(l.ml === 330 && l.at === 720 && /ml|L/.test(await text('.sheet h3')) && (await p.$('.sheet [data-act="wt.dundo"]')) !== null, 'custom on a past day (12:00), back on that day');
  await click('.sheet [data-act="wt.daytoday"]');

  // When you drink
  await click(W + '[data-act="wt.days"]'); await click('.sheet [data-act="wt.pattern"]'); say(/Busiest around \d+:00/.test(await text('.sheet')), 'When you drink: ' + (await text('.sheet p'))); await shot('pattern');
  await click('.sheet [data-act="wt.insights"]').catch(() => {}); await esc();
  await click(W + '[data-act="wt.days"]'); await click('.sheet [data-act="wt.insights"]'); await wait(900); say(!/\d{4}-\d{2}-\d{2}/.test(await text('.sheet')), 'insights: no ISO dates'); await shot('insights'); await esc();

  // settings: typed goal, snooze, every; switches; notifications; reset
  const openSet = async () => { await click(W + '[data-act="wt.days"]').catch(() => {}); await click('.sheet [data-act="wt.settings"]'); };
  await openSet(); await shot('settings'); say(!/Turned off|24-hour/.test(await text('.sheet')), 'settings: no hint lines');
  for (const [k, v, want] of [['goal', '2700', 2700], ['snooze', '120', 120], ['every', '12', 12]]) { await fill(`.sheet [data-bind="set.${k}"]`, v); await p.keyboard.press('Enter'); await wait(); say((await st())[k] === want, `typed ${k} ${v}`); }
  // the shell's real permission ask (engines/notify/permission.js) on a stubbed browser Notification
  await E(() => { const N = { permission: 'default', requestPermission: async () => { window.__asked = (window.__asked || 0) + 1; return window.__perm || 'denied'; } }; Object.defineProperty(window, 'Notification', { configurable: true, value: N }); });
  await click('.sheet [data-act="wt.set|notif"]'); say((await st()).notif === false && (await E(() => window.__asked)) === 1 && !(await p.locator('.sheet [data-act="wt.set|notif"]').isChecked()) && /blocked/.test(await text('.toast')), 'notifications blocked: asked, stays off, says so');
  await E(() => { window.__perm = 'granted'; }); await click('.sheet [data-act="wt.set|notif"]'); say((await st()).notif === true && (await E(() => window.__asked)) === 2, 'notifications granted: asked, saved on');
  await click('.sheet [data-act="wt.info|match"]'); say(/closest in time/.test(await text('.sheet')), 'info button shows the explanation');
  for (const k of ['showPlan', 'showChart', 'showStreak', 'showPattern', 'anim']) await click(`.sheet [data-act="wt.set|${k}"]`);
  await esc(); let t = await text(W); say(!/streak|Plan ·/.test(t) && !(await p.$(W + '.bars7btn')), 'plan, chart and streak hidden'); await shot('hidden');
  await click(W + '[data-act^="wt.add|"]'); say((await p.$$('.wdrop')).length === 0, 'animation off: no drops');
  await click(W + '[data-act="wt.settings"]'); await click('.sheet [data-act="wt.reset"]'); const s = await st(); say(s.goal === 2000 && s.showPlan && s.showChart && s.anim && s.notif === false, 'Reset'); await esc();
  await p.locator(W + '[data-act^="wt.add|"]').first().click(); await p.waitForTimeout(150); say((await p.$$('.wdrop')).length > 0, 'animation on: drops');
  say(!r.errs.length, 'no JS errors' + (r.errs.length ? ': ' + r.errs[0] : '')); await r.b.close();
  // due drink: banner, Snooze hides it and keeps the time, Undo brings it back, "move later" is still there
  for (const size of ['M', 'L']) {
    const q = await open({ page: `features/water/dev.html?widgets=water:${size}&time=12:35`, look: 'precision', W: 390 }), g = q.p; await g.waitForTimeout(900);
    const due = () => g.locator(W + '.due').count(), at = () => g.evaluate(() => window.__water.engine.next().time);
    const fits = await g.evaluate(() => { const b = document.querySelector('.widget[data-type="water"] .widget-body'), d = b.querySelector('.due'); return d && b.scrollHeight <= b.clientHeight + 1 && d.scrollWidth <= d.clientWidth + 1; });
    if (process.env.CI_SHOTS) await g.screenshot({ path: path.join(process.env.CI_SHOTS, `water-due-${size}.png`) });
    say((await due()) === 1 && fits, `${size}: due banner shows and fits`);
    const t0 = await at(); await g.locator(W + '[data-act^="wt.snooze|"]').click(); await g.waitForTimeout(600);
    say((await due()) === 0 && (await at()) === t0 && /Snoozed 15 min/.test(await g.locator('.toast').innerText()), `${size}: Snooze hides the banner; the drink keeps its time`);
    await g.locator('.toast [data-act="undo"]').click(); await g.waitForTimeout(600); say((await due()) === 1, `${size}: Undo brings the banner back`);
    if (size === 'L') { await g.locator(W + '[data-act="wt.later"]').click(); await g.waitForTimeout(600); say((await at()) === t0 + 15, 'L: move the next drink 15 minutes later is still there'); }
    say(!q.errs.length, size + ': no JS errors' + (q.errs.length ? ': ' + q.errs[0] : '')); await q.b.close();
  }
  console.log(fails ? 'RESULT: FAIL ' + fails : 'RESULT: PASS'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL ' + e.message); process.exit(1); });
