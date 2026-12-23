#!/usr/bin/env node
// axe-core WCAG 2.1 AA on every door (dev demo data, Firebase stubbed by tools/test/srv.js), Today's routes, the error, help and legal
// pages and the landing, at 390 / 820 / 1440 (launch audit 2026-12-23 B2/B3; adapted from the auditor's script).
//   bash tools/ci/lock.sh env NODE_PATH=$(npm root -g) node tools/test/axe-doors.js [--widths=390,820,1440] [--only=app/training/,site/index.html]
//   node tools/ci/submit.js --name axe --cmd "node tools/test/axe-doors.js"        (GitHub's runner has axe-core installed)
// Prints one line per page and width, then "AXE: 0 serious/critical" or the count. Exit 1 when any serious or critical violation is found.
'use strict';
const srv = require('./srv'); const fs = require('fs');
const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const PAGES = ['app/index.html', 'app/index.html#calendar', 'app/index.html#notes', 'app/training/', 'app/diet/', 'app/todo/', 'app/schedule/', 'app/grocery/', 'app/budget/', 'app/skin/', 'app/chores/', 'app/pledge/', 'app/clock/', 'app/water/',
  'app/404.html', 'app/500.html', 'app/offline.html', 'app/help/index.html', 'app/legal/privacy.html', 'app/legal/terms.html', 'site/index.html', 'site/404.html', 'site/offline.html'];
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(k + '=')); return a ? a.slice(k.length + 1) : d; };
const WIDTHS = arg('--widths', '390,820,1440').split(',').map(Number);
const ONLY = arg('--only', '').split(',').filter(Boolean);
(async () => {
  let serious = 0; const summary = {};
  for (const pg of PAGES.filter((p) => !ONLY.length || ONLY.includes(p))) for (const w of WIDTHS) {
    let r; try {
      r = await srv({ page: pg, viewport: { width: w, height: w > 700 ? 900 : 844 }, touch: w <= 700, wait: 3500 });
      await r.p.addScriptTag({ content: axe });
      const res = await r.p.evaluate(async () => { const x = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, resultTypes: ['violations'] });
        return x.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, t: v.nodes.slice(0, 2).map((n) => n.target.join(' ') + (n.any[0] && n.any[0].data && n.any[0].data.contrastRatio ? ` (${n.any[0].data.contrastRatio}:1 ${n.any[0].data.fgColor} on ${n.any[0].data.bgColor})` : '')).join(' | ') })); });
      const bad = res.filter((v) => v.impact === 'serious' || v.impact === 'critical'); serious += bad.length;
      for (const v of bad) summary[v.id] = (summary[v.id] || 0) + 1;
      console.log(`${bad.length ? 'FAIL' : 'PASS'} ${pg} @${w}: ${res.length ? res.map((v) => `${v.impact}:${v.id}(${v.n}) [${v.t}]`).join('; ') : 'no violations'}${r.errs.length ? ' | JS errors: ' + r.errs.slice(0, 2).join(' / ') : ''}`);
    } catch (e) { console.log(`FAIL ${pg} @${w}: could not run (${e.message.slice(0, 120)})`); serious++; }
    finally { if (r) await r.b.close(); }
  }
  console.log('SUMMARY serious/critical by rule: ' + JSON.stringify(summary)); console.log(serious ? `AXE: ${serious} serious/critical` : 'AXE: 0 serious/critical');
  process.exit(serious ? 1 : 0);
})();
