const srv = require(process.cwd() + '/tools/test/srv.js');
const W = '.widget[data-type="calendar"] ';
const OBS = () => { window.__f = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.duration > 45) window.__f.push({ d: Math.round(e.duration), render: e.renderStart ? Math.round(e.startTime + e.duration - e.renderStart) : 0, style: e.styleAndLayoutStart ? Math.round(e.startTime + e.duration - e.styleAndLayoutStart) : 0, s: e.scripts.map((x) => [Math.round(x.duration), (x.sourceURL || '').split('/').slice(-2).join('/'), x.sourceFunctionName, x.invoker.slice(0, 60), Math.round(x.forcedStyleAndLayoutDuration)]) }); })).observe({ type: 'long-animation-frame' }); window.__lt = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push(Math.round(e.duration)))).observe({ type: 'longtask' }); };
async function step(p, name, fn) { await p.evaluate(() => { window.__f = []; window.__lt = []; }); await fn(); await p.waitForTimeout(1500); const r = await p.evaluate(() => ({ f: window.__f, lt: window.__lt })); console.log(name + ' lt=' + JSON.stringify(r.lt) + ' ' + JSON.stringify(r.f)); }
async function prof(p, cdp, name, fn) {
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start'); await step(p, name, fn);
  const { profile } = await cdp.send('Profiler.stop'), self = new Map(), byId = new Map(profile.nodes.map((n) => [n.id, n]));
  profile.samples.forEach((id, i) => { const n = byId.get(id), k = n.callFrame.functionName + ' ' + n.callFrame.url.split('/').slice(-2).join('/') + ':' + n.callFrame.lineNumber; self.set(k, (self.get(k) || 0) + (profile.timeDeltas[i] || 0) / 1000); });
  console.log('  top ' + [...self].filter(([k]) => !/idle|program/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => Math.round(v) + 'ms ' + k).join(' | '));
}
(async () => {
  for (const width of [1440, 390]) {
    const r = await srv({ page: 'app/index.html', viewport: { width, height: 900 }, touch: width < 701, wait: 5000 }), p = r.p, cdp = await p.context().newCDPSession(p);
    await p.evaluate(OBS); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    if (width > 700) {
      await step(p, 'open', () => p.locator('[data-act="open|calendar"]:visible').first().click()); await p.waitForTimeout(2500);
      await prof(p, cdp, 'add', () => p.locator('.cl [data-act="cal.add"]').first().click());
      await p.fill('#f-title', 'Dentist'); await p.waitForTimeout(800);
      await prof(p, cdp, 'save', () => p.locator('.wsheet [data-act="cal.f.save"]').click());
    } else {
      await step(p, 'open', () => p.locator(W + '.widget-head:visible').first().click()); await p.waitForTimeout(2500);
      await prof(p, cdp, 'view day', () => p.locator(W + '[data-act="cal.view|L|day"]').click());
      await prof(p, cdp, 'view week', () => p.locator(W + '[data-act="cal.view|L|week"]').click());
    }
    await r.b.close();
  }
})();
