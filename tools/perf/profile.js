#!/usr/bin/env node
/* Door profile (S rules, docs/DONE.md §3 Speed). Run from the repo root:
     NODE_PATH=$(npm root -g) node tools/perf/profile.js [--runs 3] [--vp phone,laptop] [--root dir (serve dist/ or a copy)] [--net slow4g|fast4g] [--only today,training] [--jobs] [--json out.json]
   Opens app/index.html (Today) and every app/<app>/ door COLD (empty cache, empty device store) and WARM (second visit: files from the
   device cache, device store kept), under 4x CPU slowdown and slow 4G (1.6 Mbps, 150 ms RTT; fast4g = 9 Mbps).
   Per door: bytes (own code raw + gzip, outside scripts estimated), requests, time to ready (boot() finished: window.__today is set),
   FCP, long tasks (> 50 ms) count / total / worst, Firestore reads on open (window.__fsLog from tools/test/fbstub.js; the doors use the
   device store so 0 is expected until Firebase is wired), JS errors.
   --jobs also measures tap-to-feedback for every core job in tools/test/jobs (real pointer clicks, Event Timing: pointer down to next paint).
   Network model: route.fulfill bypasses the network stack, so each response is delayed by RTT + queueing on one shared link, by gzip size
   (GitHub Pages gzips text). Warm answers locally with no delay (the HTTP/service-worker cache). Outside scripts/fonts: sizes ESTIMATED. */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const arg0 = (k) => { const i = process.argv.indexOf('--' + k); return i < 0 ? null : process.argv[i + 1]; };
const REPO = path.resolve(__dirname, '../..'), ROOT = path.resolve(arg0('root') || REPO), argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const RUNS = +arg('runs', 3), NET = arg('net', 'slow4g'), ONLY = arg('only', '') ? arg('only').split(',') : null, JOBS = argv.includes('--jobs'), OUT = arg('json', null);
const VPS = arg('vp', 'phone,laptop').split(','), LINK = { slow4g: { bps: 1.6e6, rtt: 150 }, fast4g: { bps: 9e6, rtt: 150 } }[NET], BW = LINK.bps / 8 / 1000, RTT = LINK.rtt; // bytes per ms
const STUB = fs.readFileSync(path.join(REPO, 'tools/test/fbstub.js'), 'utf8');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const gz = (b) => zlib.gzipSync(b, { level: 6 }).length, med = (a) => { a = a.filter((x) => x != null).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; };
const DOORS = ['today', 'training', 'diet', 'todo', 'schedule', 'grocery', 'budget', 'skin', 'chores', 'pledge', 'water', 'clock', 'notes', 'calendar'];
const ROUTE = ['notes', 'calendar'];     // screens of the Today door, not folders of their own
const QUERY = arg('query', 'seed=0'), pageOf = (d) => (d === 'today' || ROUTE.includes(d) ? 'app/index.html' : `app/${d}/index.html`) + (QUERY ? '?' + QUERY : '') + (ROUTE.includes(d) ? '#' + d : '');   // default seed=0: no sample data written (what a shipped door does); --query '' seeds it, which measures the seeding
// Outside scripts (ESTIMATED bytes): Google Fonts stylesheet only, the doors load no other outside code.
const INIT = `(()=>{window.__lt=[];window.__ev=[];window.__loaf=[];window.__snap=0;window.__ready=0;window.__content=0;window.__paint={};
 try{const mo=new MutationObserver(()=>{if(!__content&&document.querySelector('.widget[data-state="ready"]')){__content=Math.round(performance.now());mo.disconnect()}});document.addEventListener('DOMContentLoaded',()=>mo.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['data-state']}))}catch(e){}
 try{new PerformanceObserver(l=>l.getEntries().forEach(e=>__loaf.push({t:Math.round(e.startTime),d:Math.round(e.duration),blk:Math.round(e.blockingDuration||0),s:(e.scripts||[]).map(x=>[Math.round(x.duration),x.invoker,x.sourceFunctionName,(x.sourceURL||'').split('/').pop(),x.sourceCharPosition].join(' '))}))).observe({type:'long-animation-frame',buffered:true})}catch(e){}
 try{new PerformanceObserver(l=>l.getEntries().forEach(e=>__lt.push([Math.round(e.startTime),Math.round(e.duration)]))).observe({type:'longtask',buffered:true})}catch(e){}
 try{new PerformanceObserver(l=>l.getEntries().forEach(e=>{__paint[e.name]=Math.round(e.startTime)})).observe({type:'paint',buffered:true})}catch(e){}
 try{new PerformanceObserver(l=>l.getEntries().forEach(e=>__ev.push([e.name,Math.round(e.startTime),Math.round(e.duration),Math.round(e.processingStart-e.startTime)]))).observe({type:'event',durationThreshold:16,buffered:true})}catch(e){}
 let v;Object.defineProperty(window,'__today',{configurable:true,get(){return v},set(x){v=x;__ready=Math.round(performance.now())}});})()`;
const CTX = { phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, laptop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 } };

async function newCtx(b, vp, seen, reqs) {
  const ctx = await b.newContext(CTX[vp]); let linkFree = 0;
  await ctx.addInitScript(INIT);
  await ctx.route('**/*', async (r) => {
    const rq = r.request(), u = new URL(rq.url()); let status = 200, body = '', ct = 'text/plain', raw = 0, gzb = 0, local = u.host === 'hub.test';
    if (local) {
      const f = path.join(ROOT, decodeURIComponent(u.pathname));
      if (fs.existsSync(f) && fs.statSync(f).isFile()) { body = fs.readFileSync(f); ct = MIME[path.extname(f)] || 'application/octet-stream'; raw = body.length; gzb = /^(text|application\/(javascript|json)|image\/svg)/.test(ct) ? gz(body) : raw; } else status = 404;
    } else if (/fonts\.googleapis/.test(u.host)) { ct = 'text/css'; raw = 3000; gzb = 1200; } // estimate: the css, no font files are fetched in the harness
    else if (/gstatic\.com\/firebasejs/.test(u.href)) { body = /app-compat/.test(u.href) ? STUB : ''; ct = 'application/javascript'; }
    const cached = seen.has(u.href); const now = Date.now(), st = Math.max(now, linkFree);
    let delay = 0; if (!cached) { linkFree = st + gzb / BW; delay = RTT + (linkFree - now) + (local ? 0 : RTT); }
    reqs.push({ t: now, url: u.href.replace('http://hub.test/', ''), local, raw, gz: gzb, status, cached });
    if (status === 200) seen.add(u.href);
    if (delay) await new Promise((s) => setTimeout(s, delay));
    try { await r.fulfill({ status, contentType: ct, body }); } catch (e) { /* page closed */ }
  });
  return ctx;
}
// Polled from here: waitForFunction evaluates a string in the page, which a door's CSP refuses at once (a false "never ready").
async function waitReady(p, ms) { for (const end = Date.now() + ms; Date.now() < end; await p.waitForTimeout(100)) if (await p.evaluate(() => window.__ready > 0).catch(() => false)) return true; return false; }
async function visit(ctx, url, reqs) {
  const p = await ctx.newPage(), errs = [], said = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (c) => { if (c.type() === 'error') said.push(c.text().slice(0, 160)); });
  const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const n0 = reqs.length, tNav = Date.now(); let navErr = null;
  try { await p.goto('http://hub.test/' + url, { waitUntil: 'load', timeout: 90000 }); } catch (e) { navErr = e.message.slice(0, 100); }
  // a door that never gets ready is a failed measurement, never a row of zeros
  if (!(await waitReady(p, 90000))) errs.push('never ready' + (said.length ? ': ' + said.slice(-2).join(' / ') : '')); await p.waitForTimeout(800);
  const d = await p.evaluate(() => ({ fcp: __paint['first-contentful-paint'] || null, ready: __ready || null, content: __content || null, snap: window.__snap || null, lt: __lt.slice(), fs: (window.__fsLog || []).slice(), nodes: document.getElementsByTagName('*').length, loaf: __loaf.filter(x=>x.d>=50).sort((a,b)=>b.d-a.d).slice(0,4) })).catch(() => ({ lt: [], fs: [] }));
  if (argv.includes('--reqs')) console.log('requests before ready (' + d.ready + ' ms):\n' + reqs.slice(n0).filter((r) => r.local && r.status === 200 && !r.cached && r.t - tNav <= d.ready).map((r) => `  ${String(r.t - tNav).padStart(5)} ${(r.gz / 1024).toFixed(1).padStart(6)} KB gz  ${r.url}`).join('\n'));
  const rs = reqs.slice(n0), own = rs.filter((r) => r.local && r.status === 200), out = rs.filter((r) => !r.local);
  const sum = (a, k) => a.reduce((s, r) => s + r[k], 0), lt = d.lt || [];
  return { p, errs: errs.concat(navErr ? [navErr] : []), m: { readyMs: d.ready, contentMs: d.content, snapMs: d.snap, fcp: d.fcp, bytesRaw: sum(own, 'raw'), bytesGz: sum(own, 'gz'), bytesAtReady: d.ready ? sum(own.filter((r) => r.t - tNav <= d.ready), 'gz') : null, bytesAtContent: d.content ? sum(own.filter((r) => r.t - tNav <= d.content), 'gz') : null, outGz: sum(out, 'gz'), files: own.length, req: rs.length, missing: rs.filter((r) => r.status === 404).map((r) => r.url),
    longTasks: lt.length, longMs: lt.reduce((s, x) => s + x[1], 0), longMax: lt.reduce((s, x) => Math.max(s, x[0] ? x[1] : 0), 0), loaf: d.loaf || [], reads: (d.fs || []).filter((x) => x[0] === 'R').length, nodes: d.nodes, errs: errs.length } };
}
async function door(b, d, vp) {
  const cold = [], warm = []; let errs = [];
  for (let i = 0; i < RUNS; i++) {
    const seen = new Set(), reqs = [], ctx = await newCtx(b, vp, seen, reqs);
    const a = await visit(ctx, pageOf(d), reqs); cold.push(a.m); errs = errs.concat(a.errs); await a.p.close();
    const w = await visit(ctx, pageOf(d), reqs); warm.push(w.m); errs = errs.concat(w.errs); await w.p.close(); await ctx.close();
  }
  const pick = (a) => { const o = Object.assign({}, a[0]); for (const k of ['readyMs', 'contentMs', 'snapMs', 'fcp', 'longTasks', 'longMs', 'longMax']) o[k] = med(a.map((x) => x[k])); return o; };
  return { door: d, vp, cold: pick(cold), warm: pick(warm), errs: [...new Set(errs)].slice(0, 3) };
}
// Core jobs -> the page each file is run on (see features/<app>/README.md). First sheet-open etc. measured by Event Timing.
const ALLJOBS = [['training-core', 'app/index.html?widgets=training:L'], ['water-l', 'app/index.html?widgets=water:L'], ['diet-core', 'features/diet/dev.html?widgets=diet:L'],
  ['budget-core', 'features/budget/preview.html?widgets=budget:L'], ['chores-l', 'features/chores/dev.html?widgets=chores:L'], ['grocery-l', 'features/grocery/dev.html?widgets=grocery:L'],
  ['todo-l', 'features/todo/dev.html?widgets=todo:L'], ['schedule-l', 'features/schedule/dev.html?widgets=schedule:L']];
const JOBFILES = ALLJOBS.filter(([f]) => !arg('jobfiles', '') || arg('jobfiles').split(',').includes(f));   // --jobfiles training-core,water-l
const css = (s) => /^(css=|text=|xpath=|[.#\[]|[a-z][\w-]*[.#\[:>])/i.test(s) || /\s>\s/.test(s);
const loc = (p, s) => (css(s) ? p.locator(s).first() : p.locator('button,a,[role=button],[role=radio],[data-act],label,summary').filter({ hasText: s }).first());
async function jobs(_b, vp) {
  const out = [];
  for (const [file, page] of JOBFILES) {
    const b = await chromium.launch(); try {
    const list = JSON.parse(fs.readFileSync(path.join(REPO, 'tools/test/jobs', file + '.json'), 'utf8'));
    const ctx = await newCtx(b, vp, new Set(), []); const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await p.goto('http://hub.test/' + page, { waitUntil: 'load', timeout: 90000 }).catch(() => {}); await p.waitForTimeout(1500);
    for (const j of list) {
      let err = null; const taps = [];
      try {
        await p.reload({ waitUntil: 'load' }); await waitReady(p, 30000); await p.waitForTimeout(1200);
        for (const s of j.steps) {
          if (s.click != null) { const t0 = await p.evaluate(() => performance.now()); const l = loc(p, s.click); await l.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {}); await l.click({ timeout: 8000 }); await p.waitForTimeout(350);
            const ev = await p.evaluate((t) => __ev.filter((e) => e[1] >= t && /^(pointerdown|pointerup|click|mousedown|mouseup|touchstart|touchend)$/.test(e[0])).map((e) => e[2]), t0); taps.push(ev.length ? Math.max(...ev) : 16); }
          else if (s.type) { const l = loc(p, s.type[0]); await l.click({ timeout: 3000 }); await p.keyboard.press('Control+A'); await p.keyboard.type(s.type[1], { delay: 20 }); }
          else if (s.fill) await loc(p, s.fill[0]).fill(s.fill[1], { timeout: 3000 });
          else if (s.expect != null) await (css(s.expect) ? p.locator(s.expect).first() : p.getByText(s.expect).first()).waitFor({ state: 'visible', timeout: 2500 });
          else if (s.wait) await p.waitForTimeout(s.wait);
        }
      } catch (e) { err = e.message.split('\n')[0].slice(0, 80); }
      out.push({ file, job: j.name, vp, taps: taps.length, worstMs: taps.length ? Math.max(...taps) : null, err });
    }
    await ctx.close();
    } catch (e) { out.push({ file, job: '(file)', vp, taps: 0, worstMs: null, err: e.message.split('\n')[0].slice(0, 80) }); }
    await b.close().catch(() => {});
  }
  return out;
}
const sec = (n) => (n == null ? '-' : (n / 1000).toFixed(2)), kb = (n) => (n / 1024).toFixed(0);
(async () => {
  const b = await chromium.launch(), res = [], tap = [];
  for (const vp of VPS) for (const d of DOORS) { if (ONLY && !ONLY.includes(d)) continue; if (!fs.existsSync(path.join(ROOT, pageOf(d).split(/[?#]/)[0]))) continue;
    const r = await door(b, d, vp); res.push(r); process.stderr.write(`${d} ${vp} cold ready ${sec(r.cold.readyMs)} warm ${sec(r.warm.readyMs)}\n`); }
  if (JOBS) for (const vp of ['phone']) tap.push(...(await jobs(b, vp)));
  await b.close();
  if (OUT) fs.writeFileSync(OUT, JSON.stringify({ when: new Date().toISOString(), net: NET, runs: RUNS, res, tap }, null, 1));
  console.log(`Measuring ${path.relative(REPO, ROOT) || 'the source tree (--root dist measures what ships)'}, ${QUERY ? '?' + QUERY : 'with sample data seeding'}.`);
  console.log(`Net ${NET} (${LINK.bps / 1e6} Mbps, ${RTT} ms RTT), CPU 4x, median of ${RUNS}. Budgets: bytes <= 80 KB (Today 150), ready cold <= 1.5 s, warm <= 0.5 s, long task <= 50 ms.`);
  for (const vp of VPS) {
    console.log(`\n### ${vp}\n\n| Door | KB raw | KB gzip | KB gz by ready | Files | Ready cold s | Ready warm s | Warm first content s (snapshot) | 1st widget cold s | KB gz by 1st widget | FCP cold s | Long tasks cold (n / worst ms) | Long warm (n / worst) | Reads | Errors | Flags |\n|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--|--|--:|--:|--|`);
    for (const r of res.filter((x) => x.vp === vp)) { const c = r.cold, w = r.warm, flags = [];
      if (c.bytesGz / 1024 > (r.door === 'today' ? 150 : 80)) flags.push('BYTES'); if (c.readyMs > 1500) flags.push('COLD>1.5s'); if (w.readyMs > 500) flags.push('WARM>0.5s'); if (c.longMax > 50) flags.push('LONGTASK'); if (c.missing.length) flags.push('404:' + c.missing.length); if (c.readyMs == null || w.readyMs == null) { flags.length = 0; flags.push('NOT MEASURED: ' + (r.errs.find((e) => /never ready/.test(e)) || 'never ready')); process.exitCode = 1; }
      console.log(`| ${r.door} | ${kb(c.bytesRaw)} | ${kb(c.bytesGz)} | ${c.bytesAtReady == null ? '-' : kb(c.bytesAtReady)} | ${c.files} | ${sec(c.readyMs)} | ${sec(w.readyMs)} | ${sec(w.snapMs || w.contentMs)} | ${sec(c.contentMs)} | ${c.bytesAtContent == null ? '-' : kb(c.bytesAtContent)} | ${sec(c.fcp)} | ${c.longTasks} / ${c.longMax} | ${w.longTasks} / ${w.longMax} | ${c.reads} | ${c.errs} | ${flags.join(' ')} |`); }
  }
  if (argv.includes('--loaf')) for (const r of res) { console.log(`\nWorst frames, ${r.door} ${r.vp} cold (t ms, duration, scripts: ms invoker function file@pos):`); for (const x of r.cold.loaf || []) console.log(`  ${x.t} ${x.d}ms  ${x.s.slice(0, 3).join(' || ')}`); }
  if (tap.length) { console.log('\n### Tap to feedback (phone, 4x CPU; Event Timing = pointer down to next paint; budget <= 100 ms)\n\n| Jobs file | Jobs | Failed | Worst tap ms | Jobs over 100 ms |\n|---|--:|--:|--:|--:|');
    for (const f of [...new Set(tap.map((x) => x.file))]) { const t = tap.filter((x) => x.file === f); console.log(`| ${f} | ${t.length} | ${t.filter((x) => x.err).length} | ${Math.max(0, ...t.map((x) => x.worstMs || 0))} | ${t.filter((x) => x.worstMs > 100).length} |`); } }
})().catch((e) => { console.error(e); process.exit(1); });
