#!/usr/bin/env node
/* Where the boot's main-thread time goes, by function (V8 CPU profile, phone, CPU 4x). Files from disk, Firebase stubbed.
     NODE_PATH=$(npm root -g) node tools/perf/cpuprof.js [--root dist] [--page app/budget/index.html] [--query seed=0] [--warm] [--ms 2500] [--top 25]
   Prints the functions with the most self time (ms at 4x) and the time per file. A profile shows what runs, not which task it ran in: read it with `node tools/perf/profile.js` (long tasks) beside it. */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const REPO = path.resolve(__dirname, '../..'), ROOT = path.resolve(arg('root', REPO)), PAGE = arg('page', 'app/budget/index.html'), QUERY = arg('query', 'seed=0'), TOP = +arg('top', 25);
const STUB = fs.readFileSync(path.join(REPO, 'tools/test/fbstub.js'), 'utf8'), MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext(arg('vp', 'phone') === 'laptop' ? { viewport: { width: 1440, height: 900 } } : { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await ctx.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.host !== 'hub.test') return r.fulfill({ status: 200, contentType: 'text/css', body: /app-compat/.test(u.href) ? STUB : '' });
    const f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, contentType: MIME[path.extname(f)] || 'text/plain', body: fs.readFileSync(f) }); });
  const visit = async (prof) => {
    const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    if (prof) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 250 }); await cdp.send('Profiler.start'); }
    await p.addInitScript(() => { window.__lt = []; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push(Math.round(e.startTime) + '+' + Math.round(e.duration)))).observe({ type: 'longtask', buffered: true }); } catch {} });
    await p.goto('http://hub.test/' + PAGE + '?' + QUERY); await p.waitForSelector('#app-root[data-ready]', { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(+arg('ms', 2500));
    if (prof) console.log('long tasks (start+ms):', (await p.evaluate(() => window.__lt)).join('  ') || 'none');
    const out = prof ? (await cdp.send('Profiler.stop')).profile : null; await p.close(); return out;
  };
  if (argv.includes('--warm')) await visit(false);
  const pr = await visit(true), by = new Map(pr.nodes.map((n) => [n.id, n])), self = new Map(), file = new Map();
  pr.samples.forEach((id, i) => { const dt = (pr.timeDeltas[i] || 0) / 1000, n = by.get(id), cf = n.callFrame, key = `${cf.functionName || '(anon)'} ${cf.url.split('/').pop()}:${cf.lineNumber}`; self.set(key, (self.get(key) || 0) + dt); const f = cf.url.split('/').pop() || cf.functionName; file.set(f, (file.get(f) || 0) + dt); });
  const show = (m, n) => [...m.entries()].sort((a, c) => c[1] - a[1]).slice(0, n).map(([k, v]) => `${v.toFixed(1).padStart(7)} ms  ${k}`).join('\n');
  // the busiest stretch: the 3 longest runs of back-to-back busy samples (a task), each with its top functions
  { let t = 0, run = null; const runs = []; const idleOf = (n) => n.callFrame.functionName === '(idle)'; pr.samples.forEach((id, i) => { const dt = (pr.timeDeltas[i] || 0) / 1000, n = by.get(id); t += dt; if (idleOf(n)) { if (run) { runs.push(run); run = null; } } else { run = run || { at: t, ms: 0, f: new Map() }; run.ms += dt; const cf = n.callFrame, k = `${cf.functionName || '(anon)'} ${cf.url.split('/').pop()}`; run.f.set(k, (run.f.get(k) || 0) + dt); } }); if (run) runs.push(run);
    for (const r of runs.sort((a, c) => c.ms - a.ms).slice(0, 4)) console.log(`busy run ${r.ms.toFixed(0)} ms at ${r.at.toFixed(0)} ms: ` + [...r.f.entries()].sort((a, c) => c[1] - a[1]).slice(0, 7).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(' | ')); }
  console.log('by function (self ms at 4x):\n' + show(self, TOP) + '\n\nby file:\n' + show(file, 12)); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
