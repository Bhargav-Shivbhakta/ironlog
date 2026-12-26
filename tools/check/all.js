// Runs every check in tools/check/ and prints a pass/fail table. Exits 1 if any check fails, 2 if one crashed.
//   NODE_PATH=$(npm root -g) node tools/check/all.js [--quick] [--static] [--only=A-2,K-2] [--verbose]
//     [--md=docs/CHECKS-BASELINE.md] [--json=tools/check/baseline.json] [--baseline=tools/check/baseline.json [--tighten]] [--scope=all]
// --quick     fewer widths in the sweep (quickStep) and Q-3 at 1440 only
// --static    skip the browser checks (L-3, X-1, X-3, Q-3, S-4)
// --md/--json write the results to a file; --baseline judges each check against a saved --json run instead of the
//             rule's target: a check passes when its headline number is not worse than the baseline (a ratchet).
//             O-1, R-1, K-2 and Q-3 stay strict.
const L = require('./lib');
const fs = require('fs'), path = require('path'), cp = require('child_process');

const CHECKS = ['a2-line-cap', 'c1-duplicates', 'u2-tokens', 'u6-steppers', 'd2-firestore', 'k2-secrets', 'k5-unsafe',
  'k6-pinned', 's1-size', 'o1-docs', 'r1-cache', 'q3-js-errors', 'l3-resize', 'x1-contrast', 'x3-touch', 's4-reads', 'i1-strings'];

const arg = name => { const a = process.argv.find(x => x.startsWith('--' + name + '=')); return a ? a.slice(name.length + 3) : null; };
const only = (arg('only') || '').split(',').filter(Boolean);
const staticOnly = process.argv.includes('--static');
const mdMax = 40;
// Always judged on the rule's target, never on the baseline: these pass today and must keep passing.
const STRICT = ['O-1', 'R-1', 'K-2', 'Q-3'];
// checks that measure the new-app scope (config "scope"); the id says which scope a saved --json run was measured on
const SCOPED = L.SCOPED, SCOPE_ID = L.scopeId();

function md(results, meta) {
  const esc = s => String(s ?? '').replace(/\|/g, '\\|');
  const out = [`| Rule | Check | Result | Headline |`, `|---|---|---|---|`];
  for (const r of results) out.push(`| ${r.rule} | ${r.title} | ${r.pass ? 'PASS' : '**FAIL**'} | ${esc(r.summary)} |`);
  out.push('');
  for (const r of results) {
    out.push(`### ${r.rule} ${r.title}: ${r.pass ? 'PASS' : 'FAIL'}`, '', r.summary, '');
    if (r.rows.length) {
      out.push('| ' + r.head.map(esc).join(' | ') + ' |', '|' + r.head.map(() => '---').join('|') + '|');
      for (const row of r.rows.slice(0, mdMax)) out.push('| ' + row.map(esc).join(' | ') + ' |');
      if (r.rows.length > mdMax) out.push('', `_${r.rows.length - mdMax} more rows: \`node tools/check/${meta.files[r.rule]}.js --verbose\`._`);
      out.push('');
    }
    for (const n of r.notes) out.push(`- ${esc(n)}`);
    if (r.notes.length) out.push('');
  }
  return out.join('\n');
}

(async () => {
  const t0 = Date.now();
  let baseline = null;
  if (arg('baseline')) baseline = JSON.parse(fs.readFileSync(path.resolve(arg('baseline')), 'utf8'));
  const results = [], files = {};
  let crashed = 0;
  for (const name of CHECKS) {
    const mod = require('./' + name);
    files[mod.rule] = name;
    if (only.length && !only.includes(mod.rule)) continue;
    if (staticOnly && mod.browser) continue;
    const t = Date.now();
    process.stderr.write(`running ${mod.rule} ${mod.title} ... `);
    let r;
    try { r = await mod.run({ cfg: L.cfg, flags: L.flags, quick: L.flags.quick }); }
    catch (e) { crashed++; r = L.result(mod, { pass: false, total: 1, summary: 'check crashed: ' + e.message.split('\n')[0] }); }
    r.seconds = Math.round((Date.now() - t) / 1000);
    // A baseline only counts when it was measured on the same files (config "scope", 2026-12-22). Comparing the new-app scope with a
    // baseline of the whole repo (mostly the live old Hub) would show "better" and hide real regressions, so such a check is judged on the
    // rule's own target until a baseline is measured with the same scope (all.js --json, a lead/CEO decision).
    const sameScope = !SCOPED.includes(r.rule) || (baseline && baseline.scope === SCOPE_ID);
    if (baseline && !STRICT.includes(r.rule) && !sameScope) r.summary += ` [baseline was measured on another scope (${baseline.scope || 'whole repo'}): judged on the target]`;
    if (baseline && !STRICT.includes(r.rule) && sameScope) {
      const b = (baseline.results || []).find(x => x.rule === r.rule);
      if (b) { r.targetPass = r.pass; r.pass = r.pass || r.total <= b.total; r.summary += ` [baseline ${b.total}${r.total < b.total ? ', better' : r.total > b.total ? ', WORSE' : ''}]`; }
    }
    process.stderr.write(`${r.pass ? 'pass' : 'FAIL'} (${r.seconds}s)\n`);
    results.push(r);
  }
  if (L.flags.verbose) results.forEach(r => L.print(r));
  console.log('\n' + L.table(['rule', 'check', 'result', 'headline'],
    results.map(r => [r.rule, r.title, r.pass ? 'PASS' : 'FAIL', r.summary.length > 110 ? r.summary.slice(0, 107) + '...' : r.summary])));
  const failed = results.filter(r => !r.pass).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed${crashed ? `, ${crashed} crashed` : ''} in ${Math.round((Date.now() - t0) / 1000)}s` +
    `${L.flags.quick ? ' (quick)' : ''}${staticOnly ? ' (static only)' : ''}${baseline ? ' (judged against baseline)' : ''}`);

  let commit = '';
  try { commit = cp.execSync('git rev-parse --short HEAD', { cwd: L.ROOT, encoding: 'utf8' }).trim(); } catch (e) { }
  const meta = { date: new Date().toISOString().slice(0, 10), commit, quick: L.flags.quick, staticOnly, files };
  // --tighten (with --baseline): the ratchet only goes down. A scoped check that is now below its saved number gets the new, lower number
  // written into the baseline file; a higher number is never written (that is a FAIL above). Run it after a pay-down and commit the file.
  if (process.argv.includes('--tighten') && baseline && arg('baseline') && baseline.scope === SCOPE_ID) {
    let n = 0;
    for (const r of results) { const b = SCOPED.includes(r.rule) && (baseline.results || []).find((x) => x.rule === r.rule); if (b && r.total < b.total) { console.log(`tighten ${r.rule}: ${b.total} -> ${r.total}`); b.total = r.total; b.summary = r.summary.replace(/ \[.*$/, ''); n++; } }
    if (n) fs.writeFileSync(path.resolve(arg('baseline')), JSON.stringify(baseline, null, 1) + '\n'); else console.log('tighten: nothing lower than the baseline');
  }
  if (arg('json')) {
    fs.writeFileSync(path.resolve(arg('json')), JSON.stringify({ ...meta, scope: SCOPE_ID, results: results.map(r => ({ rule: r.rule, title: r.title, pass: r.targetPass ?? r.pass, total: r.total, summary: r.summary })) }, null, 1) + '\n');
    console.log('wrote', arg('json'));
  }
  if (arg('md')) { fs.writeFileSync(path.resolve(arg('md')), md(results, meta) + '\n'); console.log('wrote', arg('md')); }
  process.exit(crashed ? 2 : failed ? 1 : 0);
})();
