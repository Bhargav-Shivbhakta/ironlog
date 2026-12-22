const srv = require(process.cwd() + '/tools/test/srv.js');
const W = '.widget[data-type="calendar"] ';
(async () => {
  const width = +process.argv[2] || 390;
  const r = await srv({ page: 'app/index.html', viewport: { width, height: width > 700 ? 900 : 844 }, touch: width < 701, wait: 5000 }), p = r.p;
  if (width < 701) await p.locator(W + '.widget-head:visible').first().click(); else await p.locator('[data-act="open|calendar"]:visible').first().click();
  await p.waitForTimeout(3000);
  console.log(await p.evaluate(() => ({ widgets: [...document.querySelectorAll('.widget')].map((w) => w.dataset.type + ':' + w.dataset.size + (w.getClientRects().length ? '' : '(hidden)')).join(' '), nodes: document.getElementsByTagName('*').length, sheetsCss: document.styleSheets.length })));
  const cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
  const sels = width < 701 ? [W + '[data-act="cal.view|L|day"]', W + '[data-act="cal.view|L|list"]'] : [W + '[data-act="cal.wk|1"]', W + '[data-act="cal.wk|-1"]'];
  await p.evaluate(() => { window.__lt = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push(Math.round(e.duration)))).observe({ type: 'longtask' }); });
  for (const sel of sels) {
    const ev = []; cdp.removeAllListeners && cdp.removeAllListeners('Tracing.dataCollected');
    cdp.on('Tracing.dataCollected', (d) => ev.push(...d.value));
    await cdp.send('Tracing.start', { transferMode: 'ReportEvents', categories: 'devtools.timeline,disabled-by-default-devtools.timeline,toplevel' });
    await cdp.send('Profiler.start'); await p.locator(sel).first().click(); await p.waitForTimeout(1500);
    const { profile } = await cdp.send('Profiler.stop');
    const done = new Promise((res) => cdp.once('Tracing.tracingComplete', res)); await cdp.send('Tracing.end'); await done;
    console.log('long', await p.evaluate(() => window.__lt.splice(0)));
    const tot = {}; for (const e of ev) if (e.ph === 'X' && e.dur > 2000 && /Layout|UpdateLayoutTree|Paint$|FunctionCall|EvaluateScript|EventDispatch|TimerFire|FireAnimationFrame|ParseHTML|RunMicrotasks|GC|Layerize|PrePaint|HitTest/.test(e.name)) tot[e.name] = (tot[e.name] || 0) + e.dur;
    console.log('trace ms', Object.entries(tot).map(([k, v]) => k + ':' + Math.round(v / 1000)).join(' '));
    const styles = ev.filter((e) => (e.name === 'UpdateLayoutTree' || e.name === 'Layout') && e.dur > 4000).map((e) => e.name + ' ' + Math.round(e.dur / 1000) + 'ms n=' + JSON.stringify((e.args && (e.args.elementCount || (e.args.beginData && e.args.beginData.dirtyObjects))) || '') + ' ' + ((e.args && e.args.beginData && e.args.beginData.stackTrace) || []).slice(0, 3).map((f) => f.functionName + ':' + f.url.split('/').pop() + ':' + f.lineNumber).join('<'));
    console.log(styles.join('\n'));
    const main = ev.filter((e) => e.ph === 'X' && e.name === 'RunTask' && e.dur > 40000);
    for (const tk of main) { const inside = ev.filter((e) => e.ph === 'X' && e.tid === tk.tid && e !== tk && e.ts >= tk.ts && e.ts + (e.dur || 0) <= tk.ts + tk.dur && e.dur > 3000 && !/RunTask|V8\.|Profile/.test(e.name)); console.log('LONG TASK ' + Math.round(tk.dur / 1000) + 'ms: ' + inside.slice(0, 14).map((e) => e.name + ':' + Math.round(e.dur / 1000) + (e.args && e.args.data && e.args.data.functionName ? '(' + e.args.data.functionName + ' ' + String(e.args.data.url).split('/').pop() + ':' + e.args.data.lineNumber + ')' : '')).join(' ')); }
    const by = new Map(profile.nodes.map((n) => [n.id, n])), self = new Map();
    for (let i = 0; i < profile.samples.length; i++) self.set(profile.samples[i], (self.get(profile.samples[i]) || 0) + (profile.timeDeltas[i] || 0));
    const fn = {}; for (const [id, us] of self) { const n = by.get(id), k = n.callFrame.functionName + ' ' + n.callFrame.url.split('/').slice(-2).join('/') + ':' + n.callFrame.lineNumber; if (/\(idle\)/.test(k)) continue; fn[k] = (fn[k] || 0) + us; }
    console.log('--- self ' + sel + '\n' + Object.entries(fn).sort((a, b) => b[1] - a[1]).slice(0, 18).map(([k, v]) => (v / 1000).toFixed(0) + 'ms ' + k).join('\n'));
  }
  await r.b.close();
})();
