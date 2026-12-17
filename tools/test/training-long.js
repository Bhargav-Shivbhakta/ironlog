#!/usr/bin/env node
// Long-content pass for Training: very long exercise/person names, 6-digit numbers, 17 exercises, at every width, with and without Larger text.
// Opens the widget (all sizes) and every sheet on the ?long=1 sample and runs overlap / text size / target checks plus a clipped-text scan of each sheet.
//   node tools/test/training-long.js [--widths 390,820,1440] [--looks precision]
const { open } = require('./lib/open'); const R = require('./lib/rules');
const argv = process.argv.slice(2), val = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : d; };
const widths = val('widths', '390,820,1440').split(',').map(Number), looks = val('looks', 'precision').split(',');
const SHEETS = [['checkin'], ['ready'], ['workout'], ['more'], ['swap'], ['setopt', [0, 0]], ['plates'], ['add'], ['warm'], ['cardio'], ['guided'], ['confirm'], ['insights'], ['history'], ['target', 'Steps'], ['start'], ['programme'], ['pgday', 'Monday'], ['pick'], ['library'], ['exinfo', 'Barbell_Bench_Press_-_Medium_Grip'], ['equipment'], ['circle'], ['assign'], ['quick'], ['voice'], ['csv'], ['connect'], ['photos'], ['comment']];
// text cut off inside a sheet or the widget (an ellipsis on a single-line title is allowed, as in the shared overlap rule): a box whose text is taller/wider than it and that does not scroll
const clipped = (p, root) => p.evaluate((sel) => { const out = []; document.querySelectorAll(sel + ' *').forEach((e) => { if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') return; const cs = getComputedStyle(e); if (!e.childNodes.length || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
  const clamp = true, ell = false, h = cs.overflowY !== 'visible' && cs.overflowY !== 'auto' && cs.overflowY !== 'scroll' && e.scrollHeight > e.clientHeight + 1 && !clamp, w = cs.textOverflow !== 'ellipsis' && cs.overflowX !== 'visible' && cs.overflowX !== 'auto' && cs.overflowX !== 'scroll' && e.scrollWidth > e.clientWidth + 1;
  if (ell || h || w) out.push((e.className || e.tagName) + ' "' + e.textContent.trim().slice(0, 40) + '" ' + e.scrollWidth + 'x' + e.scrollHeight + ' in ' + e.clientWidth + 'x' + e.clientHeight); }); return out; }, root);
(async () => {
  let bad = 0, n = 0;
  for (const look of looks) for (const W of widths) for (const larger of [false, true]) for (const size of (W > 700 ? ['L', 'M', 'S', 'W', 'T'] : ['L', 'M', 'S'])) {
    const r = await open({ page: 'app/index.html?widgets=training:' + size + (argv.includes('--plain') ? '' : '&long=1'), look, W, larger }), p = r.p, tag = `${look} ${W}${larger ? '+L' : ''} ${size}`;
    await p.locator('.widget[data-type="training"]').first().scrollIntoViewIfNeeded().catch(() => {}); await p.waitForTimeout(500);
    await p.waitForFunction(() => window.__training && window.__training.widget, null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(500);
    await p.addStyleTag({ content: '.toast{display:none!important}' });   // the Water widget's start-up toast is not Training
    const res = []; const run = async (what) => { const f = [...(((await R.overlap(p)).fails) || []), ...(((await R.text13(p)).fails) || []), ...(((await R.targets(p)).fails) || []), ...(await clipped(p, what === 'widget' ? '.widget[data-type="training"]' : '.sheet'))]; n++; if (f.length) { bad++; console.log('FAIL ' + tag + ' ' + what + ': ' + f.slice(0, 3).join(' || ').slice(0, 420)); } };
    await run('widget');
    if (size === 'L' || size === 'W') for (const [nm, a] of SHEETS) { try { await p.evaluate(([nm, a]) => window.__training.widget.show(nm, a), [nm, a]); await p.waitForTimeout(800); await p.evaluate(() => { document.querySelectorAll('#shell, main, .today, .widget').forEach((x) => { x.dataset.hv = x.style.visibility; x.style.visibility = 'hidden'; }); }); await run('sheet ' + nm); await p.evaluate(() => { document.querySelectorAll('[data-hv]').forEach((x) => { x.style.visibility = x.dataset.hv; delete x.dataset.hv; }); }); await p.evaluate(() => { const b = document.querySelector('.sheet [data-act="sheet.close"]'); b && b.click(); }); await p.waitForTimeout(350); } catch (e) { bad++; console.log('FAIL ' + tag + ' sheet ' + nm + ': ' + e.message.split('\n')[0]); } }
    await (r.close ? r.close() : Promise.resolve());
  }
  console.log(`long-content pass: ${n} screens checked, ${bad} with problems`); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
