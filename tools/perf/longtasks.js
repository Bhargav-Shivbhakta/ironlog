#!/usr/bin/env node
/* What each long task of a door's load is made of (Chrome trace + V8 CPU profile on one clock, CPU 4x, files from disk).
     NODE_PATH=$(npm root -g) node tools/perf/longtasks.js [--root dist] [--doors today,training] [--vp phone,laptop] [--runs 2] [--min 50] [--warm] [--query seed=0]
   For every main-thread task over --min ms: its start, length, the browser's own steps in it (parse, compile, style, layout, paint) and the functions with
   the most self time. profile.js says whether a door has a long task; this says what is in it. Build with --no-minify for readable names. */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const REPO = path.resolve(__dirname, '../..'), ROOT = path.resolve(arg('root', REPO)), QUERY = arg('query', 'seed=0'), MIN = +arg('min', 50), RUNS = +arg('runs', 1);
const DOORS = arg('doors', 'today,training,diet,todo,schedule,grocery,budget,skin,chores,pledge,water,clock').split(','), VPS = arg('vp', 'phone,laptop').split(',');
const NET = argv.includes('--net'), zlib = require('zlib');     // --net: profile.js's slow 4G (150 ms RTT, 1.6 Mbps on one shared link), so tasks fall as in the measured load
const STUB = fs.readFileSync(path.join(REPO, 'tools/test/fbstub.js'), 'utf8'), MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const CTX = { phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, laptop: { viewport: { width: 1440, height: 900 } } };
const STEPS = { ParseHTML: 'html', ParseAuthorStyleSheet: 'css parse', UpdateLayoutTree: 'style', Layout: 'layout', 'v8.compile': 'compile', 'v8.compileModule': 'compile module', 'v8.evaluateModule': 'eval module', Paint: 'paint', PrePaint: 'prepaint', Layerize: 'layerize', MajorGC: 'gc', MinorGC: 'gc', HitTest: 'hit test' };
(async () => {
  const b = await chromium.launch();
  for (const vp of VPS) for (const door of DOORS) {
    const page = door === 'today' ? 'app/index.html' : `app/${door}/index.html`; if (!fs.existsSync(path.join(ROOT, page))) continue;
    for (let run = 0; run < RUNS; run++) {
      const ctx = await b.newContext(CTX[vp]);
      let free = 0; await ctx.route('**/*', async (r) => { const u = new URL(r.request().url()); if (u.host !== 'hub.test') return r.fulfill({ status: 200, contentType: 'text/css', body: /app-compat/.test(u.href) ? STUB : '' });
        const f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) return r.fulfill({ status: 404, body: '' }); const body = fs.readFileSync(f); if (NET) { const now = Date.now(); free = Math.max(now, free) + zlib.gzipSync(body).length / 200; await new Promise((ok) => setTimeout(ok, 150 + free - now)); }
        await r.fulfill({ status: 200, contentType: MIME[path.extname(f)] || 'text/plain', body }).catch(() => {}); });
      const go = async (trace) => {
        const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
        if (trace) { await b.startTracing(p, { categories: ['devtools.timeline', 'v8', 'v8.execute', 'disabled-by-default-devtools.timeline'] }); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); }
        await p.goto('http://hub.test/' + page + '?' + QUERY, { waitUntil: 'load' }); await p.waitForTimeout(NET ? 7000 : 3500);
        let out = null; if (trace) { const prof = (await cdp.send('Profiler.stop')).profile; out = { prof, ev: JSON.parse((await b.stopTracing()).toString()).traceEvents }; }
        await p.close(); return out;
      };
      if (argv.includes('--warm')) await go(false);
      const { prof, ev } = await go(true);
      const by = new Map(prof.nodes.map((n) => [n.id, n])); let at = prof.startTime; const samples = prof.samples.map((id, i) => { at += prof.timeDeltas[i] || 0; return [at, by.get(id), (prof.timeDeltas[i + 1] || 200) / 1000]; });
      // the page's main thread: the one that parsed the document
      const main = ev.find((e) => e.name === 'ParseHTML' && e.ph !== 'M'), own = ev.filter((e) => e.ph === 'X' && e.dur && main && e.pid === main.pid && e.tid === main.tid), t0 = Math.min(...own.map((e) => e.ts));
      const tasks = own.filter((e) => e.name === 'RunTask' && e.dur > MIN * 1000).sort((a, c) => a.ts - c.ts);
      console.log(`## ${door} ${vp}: ${tasks.length} task(s) over ${MIN} ms`);
      for (const t of tasks) {
        const inside = own.filter((e) => e !== t && e.ts >= t.ts && e.ts + e.dur <= t.ts + t.dur), steps = {}; for (const e of inside) if (STEPS[e.name]) steps[STEPS[e.name]] = (steps[STEPS[e.name]] || 0) + e.dur / 1000;
        const fn = new Map(); for (const [ts, n, ms] of samples) if (ts >= t.ts && ts < t.ts + t.dur) { const c = n.callFrame, k = `${c.functionName || '(anon)'}${c.url ? ' ' + c.url.split('/').pop().split('?')[0] + ':' + (c.lineNumber + 1) : ''}`; fn.set(k, (fn.get(k) || 0) + ms); }
        const layouts = inside.filter((e) => e.name === 'Layout' && e.dur > 5000).map((e) => { const a = (e.args && e.args.beginData) || {}; return `${Math.round(e.dur / 1000)} ms, ${a.dirtyObjects}/${a.totalObjects} boxes${a.stackTrace && a.stackTrace[0] ? ', forced by ' + a.stackTrace[0].functionName : ''}`; });
        const show = (o, n) => Object.entries(o).sort((a, c) => c[1] - a[1]).slice(0, n).filter(([, v]) => v >= 2).map(([k, v]) => `${k} ${Math.round(v)}`).join(' | ');
        console.log(`  ${Math.round(t.dur / 1000)} ms at ${Math.round((t.ts - t0) / 1000)} ms\n    steps: ${show(steps, 10)}\n    self: ${show(Object.fromEntries(fn), 9)}${layouts.length ? '\\n    layouts: ' + layouts.join('; ') : ''}`);
      }
      await ctx.close();
    }
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
