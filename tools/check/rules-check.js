#!/usr/bin/env node
// One command for every automatic rule check that can run offline in this repo (docs/RULES-MAP.md).
//   node tools/check/rules-check.js [--base=<rev>] [--no-tests] [--ui] [--browser] [--emulator] [--only=P-9,K-2]
//        [--verbose] [--json=<file>] [--hash <word>]
//   --only=P-9,K-1,LEGACY,GATES  run just those (ids: P-9 A-2 C-1 R-1 P-1 O-1 K-1 Q-1 U-9 DATA FRESH LEGACY GATES)
// One line per check: PASS / WARN / SKIP / FAIL with the rule id. Exit 1 on any FAIL, 2 if the runner itself crashes.
// WARN = allowlisted or known debt or a review gate to confirm; SKIP = could not run here (and says why), never counted as a pass.
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2);
const flag = n => argv.includes('--' + n);
const val = n => { const a = argv.find(x => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : null; };

if (flag('hash')) {   // node tools/check/rules-check.js --hash surname  -> prints the sha256 to put in rc-config.json
  console.log(require('./rc-privacy').sha(argv[argv.indexOf('--hash') + 1] || ''));
  process.exit(0);
}
const L = require('./lib'), G = require('./rc-git'), P = require('./rc-privacy'), K = require('./rc-code'), D = require('./rc-docs'), R = require('./rc-run'), DA = require('./rc-data'), FR = require('./rc-fresh');

(async () => {
  const t0 = Date.now(), only = (val('only') || '').split(',').filter(Boolean);
  const base = G.baseRev(val('base')), ch = G.changes(base), ctx = { base, ...ch };
  const results = [];
  // --only=<ids> runs just those checks; the existing tools/check scripts run only when it includes LEGACY (or no --only).
  const add = async (label, fn) => {
    if (only.length && !only.includes(label) && !(label === 'GATES' && only.includes('GATES'))) return;
    const t = Date.now();
    try { const r = await fn(); for (const x of [].concat(r)) results.push({ ...x, secs: x.secs ?? Math.round((Date.now() - t) / 1000) }); }
    catch (e) { results.push({ id: label, title: 'check crashed', status: 'FAIL', summary: String(e.stack || e).split('\n').slice(0, 2).join(' | '), head: [], rows: [], count: 1, crashed: true }); }
  };
  await add('P-9', () => P.run());
  await add('A-2', () => K.runSize(ctx));
  await add('C-1', () => K.runDates(ctx));
  await add('R-1', () => K.runPrecache(ctx));
  await add('P-1', () => D.runFeatures(ctx));
  await add('O-1', () => D.runLinks());
  await add('DATA', () => DA.run());     // kind registry <-> DATA-MODEL.md section 5 <-> firestore.rules <-> test/rules
  await add('FRESH', () => FR.run());    // reference/*.json: facts that change in the world are reviewed on time
  await add('K-1', () => R.runRules({ force: flag('emulator') || !!process.env.CI_RULES }));
  await add('LEGACY', () => R.runLegacy({ base, browser: flag('browser') }));
  if (!flag('no-tests')) await add('Q-1', () => R.runUnitTests());
  await add('U-9', () => flag('ui') ? R.runUi(ctx) : R.skip('U-9', 'ui-check on changed design pages', 'not requested (add --ui)'));
  await add('GATES', () => K.runGates(ctx));

  const shown = results;
  const max = flag('verbose') ? 1e9 : 6;
  console.log(`rules-check  base=${base}  ${ctx.changed.length} changed files\n`);
  for (const r of shown) {
    console.log(`${r.status.padEnd(4)}  ${String(r.id).padEnd(5)} ${r.title}: ${r.summary}${r.secs > 5 ? ` (${r.secs}s)` : ''}`);
    if (r.status !== 'PASS' && r.rows && r.rows.length) {
      const t = L.table(r.head, r.rows.slice(0, max));
      console.log(t.replace(/^/gm, '        ') + (r.rows.length > max ? `\n        ... ${r.rows.length - max} more (--verbose)` : ''));
    }
  }
  const n = s => shown.filter(r => r.status === s).length, fail = n('FAIL');
  console.log(`\n${n('PASS')} PASS, ${n('WARN')} WARN, ${n('SKIP')} SKIP, ${fail} FAIL in ${Math.round((Date.now() - t0) / 1000)}s`);
  console.log(fail ? 'RESULT: FAIL (do not push: Q-1)' : 'RESULT: PASS');
  if (val('json')) fs.writeFileSync(path.resolve(val('json')), JSON.stringify({ base, results: shown.map(({ id, title, status, summary, count }) => ({ id, title, status, summary, count })) }, null, 1) + '\n');
  process.exit(shown.some(r => r.crashed) ? 2 : fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
