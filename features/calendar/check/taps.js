// Calendar tap speed (rating gap 9): every common tap on the Calendar route of the Hub door, phone 390 and laptop 1440, CPU 4x.
// Per tap: Event Timing (pointer down to the next paint) and the longest long task in the 900 ms after it. Targets: event <= 100 ms, no task > 50 ms.
//   node features/calendar/check/taps.js [--root dist] [--runs 3]       exit 1 when a tap misses a target (on GitHub: tools/ci/submit.js)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const REPO = process.cwd(), ROOT = path.resolve(arg('root', REPO)), RUNS = +arg('runs', 3);
const STUB = fs.readFileSync(path.join(REPO, 'tools/test/fbstub.js'), 'utf8'), MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/json' };
const INIT = `(()=>{window.__lt=[];window.__ev=[];try{new PerformanceObserver(l=>l.getEntries().forEach(e=>__lt.push([e.startTime,e.duration]))).observe({type:'longtask',buffered:true})}catch(e){}
 try{new PerformanceObserver(l=>l.getEntries().forEach(e=>__ev.push([e.name,e.startTime,e.duration]))).observe({type:'event',durationThreshold:16,buffered:true})}catch(e){}})()`;
const W = '.widget[data-type="calendar"] ';
const PLAN = {
  phone: [['view: Day', W + '[data-act$="|day"]:visible'], ['view: Week', W + '[data-act$="|week"]:visible'], ['view: Month', W + '[data-act$="|month"]:visible'], ['view: List', W + '[data-act$="|list"]:visible'],
    ['next day on the strip', W + '.weekstrip button:nth-child(5)'], ['open a row', W + '.dl .ev:not(.ev-more):visible, ' + W + '.ag-day .ev:visible'], ['close the sheet', '.sheet [data-act="cal.sheet.close"]:visible, .sheet button[aria-label="Close"]:visible'], ['Both / Me', W + '[data-act^="cal.who"]:visible >> nth=1']],
  laptop: [['tab: Week', '[data-act="cal.p.tab|week"]'], ['tab: Day', '[data-act="cal.p.tab|day"]'], ['tab: List', '[data-act="cal.p.tab|list"]'], ['tab: Month', '[data-act="cal.p.tab|month"]'], ['next month', '.cl-nav button:last-child'],
    ['Today', '[data-act="cal.today"]'], ['pick a day', '.mc:not(.out) .dn >> nth=10'], ['open an item', '.cl .chip, .cl [data-act^="cal.item"] >> nth=0']],
};
async function until(p, fn, ms) { for (const end = Date.now() + ms; Date.now() < end; await p.waitForTimeout(100)) if (await p.evaluate(fn).catch(() => false)) return true; return false; }
(async () => {
  const b = await chromium.launch(); const res = {};
  for (let run = 0; run < RUNS; run++) for (const [vp, taps] of Object.entries(PLAN)) {
    const phone = vp === 'phone', ctx = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, hasTouch: phone, isMobile: phone }); await ctx.addInitScript(INIT);
    await ctx.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.host !== 'hub.test') return r.fulfill({ status: 200, contentType: 'application/javascript', body: /app-compat/.test(u.href) ? STUB : '' });
      let f = path.join(ROOT, decodeURIComponent(u.pathname)); if (u.pathname.endsWith('/')) f = path.join(f, 'index.html'); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, contentType: MIME[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }); });
    const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await p.goto('http://hub.test/app/index.html?seed=0#calendar'); await until(p, () => !!document.querySelector('.widget[data-type="calendar"][data-state="ready"], .door-screen.cl'), 60000); if (!phone && !(await until(p, () => !!document.querySelector('[data-act^="cal.p.tab"]'), 30000))) console.log('laptop page not drawn: ' + (await p.evaluate(() => document.body.innerText.slice(0, 200).replace(/\s+/g, ' ')))); await p.waitForTimeout(3000);
    for (const [name, sel] of taps) {
      const key = vp + ' | ' + name, n0 = await p.evaluate(() => [__ev.length, __lt.length, performance.now()]);
      try { await p.locator(sel).first().click({ timeout: 5000 }); } catch { (res[key] = res[key] || []).push(null); continue; }
      await p.waitForTimeout(900);
      const d = await p.evaluate(([ne, nl, t0]) => ({ ev: __ev.slice(ne).filter((x) => /^(pointerdown|pointerup|click|mousedown|mouseup)$/.test(x[0])).map((x) => x[2]), lt: __lt.slice(nl).filter((x) => x[0] >= t0 - 5).map((x) => x[1]) }), n0);
      (res[key] = res[key] || []).push({ ev: d.ev.length ? Math.round(Math.max(...d.ev)) : 8, task: d.lt.length ? Math.round(Math.max(...d.lt)) : 0 });
    }
    await ctx.close();
  }
  await b.close();
  const med = (a) => { a = a.slice().sort((x, y) => x - y); return a[a.length >> 1]; }; let bad = 0;
  console.log(`Calendar taps, median of ${RUNS}, CPU 4x, ${path.relative(REPO, ROOT) || 'dev tree'}\n\n| Where | Tap | Event ms (<= 100) | Longest task ms (<= 50) |\n|---|---|--:|--:|`);
  for (const [k, xs] of Object.entries(res)) { const ok = xs.filter(Boolean); if (!ok.length) { console.log(`| ${k.replace(' | ', ' | ')} | no control | |`); bad++; continue; }
    const e = med(ok.map((x) => x.ev)), t = med(ok.map((x) => x.task)), miss = e > 100 || t > 50; if (miss) bad++; console.log(`| ${k} | ${e}${e > 100 ? ' FAIL' : ''} | ${t}${t > 50 ? ' FAIL' : ''} |`); }
  console.log(bad ? `${bad} taps miss a target` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
