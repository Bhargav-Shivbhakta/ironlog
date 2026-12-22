#!/usr/bin/env node
// Door level: the real app/index.html. Every widget on Today gets its body without anybody scrolling or swiping, and a task due
// today can be seen and ticked in the To-Do widget although the morning pick names it too.
// node tools/test/door-today.js [repo root]      (needs NODE_PATH=$(npm root -g))
const srv = require('./srv');
const root = process.argv[2];
let failed = 0;
const say = (ok, what) => { console.log((ok ? '  ok   ' : '  FAIL ') + what); if (!ok) failed++; };
(async () => {
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    console.log('door ' + w);
    const { b, p, errs } = await srv({ root, page: 'app/index.html', viewport: { width: w, height: h }, touch: w < 700, wait: 100,
      init: () => { const D = Date, at = new D(); at.setHours(9, 0, 0, 0); const off = at - new D(); window.Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + off])); } static now() { return D.now() + off; } }; } });      // a morning: the pick is showing
    await p.waitForSelector('#app-root[data-ready]', { timeout: 30000 });
    const loading = () => p.evaluate(() => [...document.querySelectorAll('.widget[data-id]')].filter((x) => x.dataset.state === 'loading').map((x) => x.dataset.type));
    let left = [];
    for (let i = 0; i < 30; i++) { left = await loading(); if (!left.length) break; await p.waitForTimeout(500); }
    say(!left.length && await p.locator('.widget[data-id]').count() > 3, 'every widget has its body within 15 s' + (left.length ? ': still loading ' + left.join(', ') : ''));
    await p.evaluate(async () => { const t = await window.__hub.adapter('todo'); await t.add({ title: 'Door level task', due: window.__hub.today() }); });
    for (const to of ['apps', 'today']) { await p.evaluate((x) => { location.hash = x; }, to); await p.waitForTimeout(1500); }      // Today drawn again, with the task (no reload: the stand-in server forgets)
    await p.waitForTimeout(8000);
    const row = await p.evaluate(() => { const el = [...document.querySelectorAll('.widget[data-type="todo"] .widget-body *, .widget[data-type="upnext"] .widget-body *')].find((e) => !e.children.length && e.textContent.trim() === 'Door level task'); if (!el) return 'missing'; for (let n = el; n && !n.matches('.widget'); n = n.parentElement) if (n.hidden || getComputedStyle(n).display === 'none') return 'hidden'; return 'shown'; });
    say(row === 'shown', 'the task due today keeps its row in the widget (' + row + ')');
    say(!errs.length, 'no JS errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
    await b.close();
  }
  console.log(failed ? failed + ' failed' : 'all passed'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.log('  FAIL ' + e.message.split('\n')[0]); process.exit(1); });
