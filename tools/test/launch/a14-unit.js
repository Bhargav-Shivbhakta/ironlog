#!/usr/bin/env node
// A14 "Automated", the parts a script can run for ONE app: its unit and golden tests (every *.test.js / *.test.mjs under features/<app>,
// engines/<app>, app/<app>) pass, and its door opens with no JS errors at 390 (touch) and 1440. The "3 deliberate breaks caught" part is
// proved by the launch-check --break runs and the app's tools/mutation script where one exists.
//   node tools/test/launch/a14-unit.js <app> [--no-browser]          exit 1 on any FAIL
const { spawnSync } = require('child_process'), A = require('./apps');
const app = process.argv[2]; if (!A.APPS.includes(app)) { console.log('usage: a14-unit.js <app>'); process.exit(2); }
process.chdir(A.ROOT);
let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
(async () => {
  const tests = A.files(app, { tests: true });
  if (!tests.length) say(false, `${app}: no unit tests found under features/${app}, engines/${app}, app/${app}`);
  else {
    const r = spawnSync('node', ['--test', '--test-concurrency=2', ...tests], { encoding: 'utf8', maxBuffer: 64 << 20, timeout: 15 * 60000 });
    const out = (r.stdout || '') + (r.stderr || ''), n = (k) => +((out.match(new RegExp('^# ' + k + ' (\\d+)', 'm')) || [])[1] || 0);
    out.split('\n').filter((l) => /^\s*not ok /.test(l)).slice(0, 15).forEach((l) => console.log('  ' + l.trim()));
    say(r.status === 0 && n('pass') > 0, `${app}: unit tests ${n('pass')} pass, ${n('fail')} fail, in ${tests.length} files`);
  }
  if (!process.argv.includes('--no-browser')) {
    const srv = require('../srv');
    for (const w of [390, 1440]) {
      const { b, errs } = await srv({ page: A.door(app), viewport: { width: w, height: 900 }, touch: w <= 700, wait: 6000 });
      await b.close(); const u = [...new Set(errs)];
      say(!u.length, `${app}: no JS errors on the door at ${w}` + (u.length ? ' | ' + u.slice(0, 3).map((e) => e.slice(0, 120)).join(' | ') : ''));
    }
  }
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL harness: ' + e.message.split('\n')[0]); process.exit(1); });
