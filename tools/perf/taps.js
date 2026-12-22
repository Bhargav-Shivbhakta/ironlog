#!/usr/bin/env node
/* Tap latency and sheet opening (S rules: pressed state <= 100 ms, no task > 50 ms). Phone 390 px, CPU 4x, real pointer taps.
     NODE_PATH=$(npm root -g) node tools/perf/taps.js [--root dist] [--query seed=0] [--json out.json]
   Per tap: "press" = pointer down to the frame that shows .is-pressed (rAF + a task, so the frame is out); "event" = Event Timing, pointer down to the next paint
   (the longest of pointerdown / pointerup / click); "task" = the longest long task started within 700 ms after the tap. The page is served from disk without
   network delay (this measures the CPU side of a tap, not loading). Today door: bottom tabs, edit mode, the Add-a-widget sheet, widget header. Diet door: the first Diet control (a big sheet). */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const RUNS = +arg('runs', 1), REPO = path.resolve(__dirname, '../..'), ROOT = path.resolve(arg('root', REPO)), QUERY = arg('query', 'seed=0'), OUT = arg('json', null);
const STUB = fs.readFileSync(path.join(REPO, 'tools/test/fbstub.js'), 'utf8'), MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const INIT = `(()=>{window.__lt=[];window.__ev=[];window.__press=[];
 try{new PerformanceObserver(l=>l.getEntries().forEach(e=>__lt.push([e.startTime,e.duration]))).observe({type:'longtask',buffered:true})}catch(e){}
 try{new PerformanceObserver(l=>l.getEntries().forEach(e=>__ev.push([e.name,e.startTime,e.duration]))).observe({type:'event',durationThreshold:16,buffered:true})}catch(e){}
 document.addEventListener('pointerdown',e=>{const t=e.timeStamp;requestAnimationFrame(()=>setTimeout(()=>__press.push([t,performance.now()-t,!!(e.target.closest&&e.target.closest('.is-pressed'))]),0))},{capture:true,passive:true});})()`;
// Polled from here: waitForFunction evaluates a string in the page, which the doors' CSP refuses (no unsafe-eval).
async function until(p, fn, ms) { for (const end = Date.now() + ms; Date.now() < end; await p.waitForTimeout(100)) if (await p.evaluate(fn).catch(() => false)) return true; return false; }
const PLAN = [
  ['today', 'app/index.html', [['tab: Apps', '[data-act="nav|apps"]:visible'], ['tab: Search', '[data-act="nav|search"]:visible'], ['tab: Today', '[data-act="nav|today"]:visible'], ['edit layout', '[data-act="lay.edit"]:visible'], ['Add a widget sheet opens', '.shell [data-act="lay.add"]:visible'], ['sheet closes', '[data-act="sheet.close"]:visible'], ['edit done', '[data-act="lay.done"]:visible'], ['widget header (opens app)', '.widget-head:visible']]],
  ['diet', 'app/diet/index.html', [['Diet: first control (sheet)', '.widget [data-act^="d."]:visible']]],
];
(async () => {
  const b = await chromium.launch(), all = [];
  for (let run = 0; run < RUNS; run++) { const rows = []; all.push(rows);
  for (const [door, page, taps] of PLAN) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); await ctx.addInitScript(INIT);
    await ctx.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.host !== 'hub.test') return r.fulfill({ status: 200, contentType: 'text/css', body: /app-compat/.test(u.href) ? STUB : '' });
      const f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, contentType: MIME[path.extname(f)] || 'text/plain', body: fs.readFileSync(f) }); });
    const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await p.goto('http://hub.test/' + page + '?' + QUERY); if (!(await until(p, () => !!window.__today, 60000))) throw new Error(door + ': never ready');
    await until(p, () => !!document.querySelector('.widget[data-state="ready"]'), 30000); await p.waitForTimeout(2500);
    for (const [name, sel] of taps) {
      const loc = p.locator(sel).first(); const n0 = await p.evaluate(() => [__press.length, __ev.length, __lt.length, performance.now()]);
      try { await loc.click({ timeout: 6000 }); } catch (e) { rows.push({ door, name, err: 'no control' }); continue; }
      await p.waitForTimeout(900);
      const d = await p.evaluate(([np, ne, nl, t0]) => ({ press: __press.slice(np), ev: __ev.slice(ne).filter((x) => /^(pointerdown|pointerup|click|mousedown|mouseup|touchstart|touchend)$/.test(x[0])).map((x) => x[2]), lt: __lt.slice(nl).filter((x) => x[0] >= t0 && x[0] <= t0 + 700).map((x) => x[1]) }), n0);
      rows.push({ door, name, press: d.press.length ? Math.round(Math.max(...d.press.map((x) => x[1]))) : null, pressed: d.press.some((x) => x[2]), event: d.ev.length ? Math.round(Math.max(...d.ev)) : '<16', task: d.lt.length ? Math.round(Math.max(...d.lt)) : '<50' });
    }
    await ctx.close();
  } }
  const num = (v) => (typeof v === 'number' ? v : v === '<16' ? 8 : v === '<50' ? 25 : null), medOf = (a) => { a = a.filter((x) => x != null).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; };
  const rows = all[0].map((r, i) => (r.err ? r : { ...r, press: medOf(all.map((a) => a[i].press)), event: medOf(all.map((a) => num(a[i].event))), task: medOf(all.map((a) => num(a[i].task))), pressed: all.every((a) => a[i].pressed) }));      // median of the runs ('<16' and '<50' count as 8 and 25)
  await b.close(); if (OUT) fs.writeFileSync(OUT, JSON.stringify(rows, null, 1));
  console.log(`Tap latency, median of ${RUNS}, phone, CPU 4x, ${path.relative(REPO, ROOT) || 'dev tree'}\n\n| Door | Tap | Press shown ms (target <= 100) | Event Timing ms | Longest task after ms (target <= 50) |\n|---|---|--:|--:|--:|`);
  for (const r of rows) console.log(r.err ? `| ${r.door} | ${r.name} | ${r.err} | | |` : `| ${r.door} | ${r.name} | ${r.press}${r.pressed ? '' : ' (no .is-pressed)'} | ${r.event} | ${r.task} |`);
})().catch((e) => { console.error(e); process.exit(1); });
