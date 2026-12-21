#!/usr/bin/env node
/* Where a cold load spends its main-thread time (Chrome trace, phone, CPU 4x, files from disk, no network delay).
     NODE_PATH=$(npm root -g) node tools/perf/trace.js [--root dist] [--page app/index.html] [--query seed=0] [--warm] [--tap selector] [--css text]
   Prints, for the load: total ms by event type (style sheet parse, style recalculation, layout, script compile, script run, paint) and the 6 longest tasks with
   what ran inside them (the top events by self time). --warm visits twice and traces the second visit. */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const REPO = path.resolve(__dirname, '../..'), ROOT = path.resolve(arg('root', REPO)), PAGE = arg('page', 'app/index.html'), QUERY = arg('query', 'seed=0');
const STUB = fs.readFileSync(path.join(REPO, 'tools/test/fbstub.js'), 'utf8'), MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext(arg('vp', 'phone') === 'laptop' ? { viewport: { width: 1440, height: 900 } } : { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await ctx.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.host !== 'hub.test') return r.fulfill({ status: 200, contentType: 'text/css', body: /app-compat/.test(u.href) ? STUB : '' });
    const f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, contentType: MIME[path.extname(f)] || 'text/plain', body: fs.readFileSync(f) }); });
  if (arg('css', '')) await ctx.addInitScript((c) => { document.addEventListener('readystatechange', () => { if (document.readyState === 'interactive') { const st = document.createElement('style'); st.textContent = c; document.head.append(st); } }); }, arg('css'));       // experiment: extra CSS
  const visit = async (trace) => {
    const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const TAP = arg('tap', '');
    if (trace && !TAP) await b.startTracing(p, { categories: ['devtools.timeline', 'v8', 'disabled-by-default-devtools.timeline', 'blink.user_timing'] });
    await p.goto('http://hub.test/' + PAGE + '?' + QUERY); await p.waitForSelector('#app-root[data-ready]', { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(1500);
    if (TAP) { await p.waitForTimeout(2500); await b.startTracing(p, { categories: ['devtools.timeline', 'v8', 'disabled-by-default-devtools.timeline'] }); await p.locator(TAP).first().click({ timeout: 8000 }); await p.waitForTimeout(1200); }       // --tap <selector>: trace only the tap and what follows
    const buf = trace ? await b.stopTracing() : null; await p.close(); return buf;
  };
  if (argv.includes('--warm')) await visit(false);
  const ev = JSON.parse((await visit(true)).toString()).traceEvents.filter((e) => e.ph === 'X' && e.dur);
  const main = ev.filter((e) => e.name === 'RunTask'), sum = {}; const W = { ParseAuthorStyleSheet: 'style sheet parse', UpdateLayoutTree: 'style recalculation', RecalculateStyles: 'style recalculation', Layout: 'layout', 'v8.compile': 'script compile', 'v8.run': 'script run', EvaluateScript: 'script run (evaluate)', FunctionCall: 'function calls', Paint: 'paint', ParseHTML: 'HTML parse', HitTest: 'hit test', 'v8.parseOnBackground': 'parse (background)' };
  for (const e of ev) if (W[e.name]) sum[W[e.name]] = (sum[W[e.name]] || 0) + e.dur / 1000;
  console.log(`Main-thread time by type (ms, 4x CPU; nested events overlap): ${JSON.stringify(Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, Math.round(v)])))}`);
  for (const e of ev.filter((x) => x.name === 'EvaluateScript' && x.dur > 15000).sort((a, c) => c.dur - a.dur).slice(0, 5)) console.log(`script ${Math.round(e.dur / 1000)} ms: ${(e.args && e.args.data && e.args.data.url || '').split('/').pop()}`);
  const tasks = main.filter((t) => t.dur > 50000).sort((a, c) => c.dur - a.dur).slice(0, 6);
  for (const t of tasks) { const inside = ev.filter((e) => e !== t && e.tid === t.tid && e.ts >= t.ts && e.ts + e.dur <= t.ts + t.dur && W[e.name] || (e.tid === t.tid && e.ts >= t.ts && e.ts + e.dur <= t.ts + t.dur && /^(EvaluateScript|v8\.run|v8\.compile|FunctionCall|TimerFire|FireAnimationFrame)$/.test(e.name))), by = {};
    for (const e of inside) by[e.name + (e.args && e.args.data && (e.args.data.url || e.args.data.fileName) ? ' ' + String(e.args.data.url || e.args.data.fileName).split('/').pop() : '')] = (by[e.name + (e.args && e.args.data && (e.args.data.url || e.args.data.fileName) ? ' ' + String(e.args.data.url || e.args.data.fileName).split('/').pop() : '')] || 0) + e.dur / 1000;
    console.log(`task ${Math.round(t.dur / 1000)} ms at ${Math.round((t.ts - main[0].ts) / 1000)} ms: ` + Object.entries(by).sort((a, c) => c[1] - a[1]).slice(0, 5).map(([k, v]) => `${k} ${Math.round(v)}`).join(' | ')); }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
