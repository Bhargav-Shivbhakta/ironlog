#!/usr/bin/env node
// LAUNCH A10 (speed) for one door, on the machine it runs on (the GitHub runner in launch-check): tools/perf/profile.js on the release
// build (dist/, what ships; built here first when missing), 4x CPU, slow 4G, median of --runs, phone and laptop, judged against LAUNCH:
//   ready <= 1.5 s cold and <= 0.5 s warm; no task over 50 ms on open (cold and warm); no JS errors; no file missing.
// First paint bytes are the release build's budget line (tools/release/build.js); tap feedback (<= 100 ms) and 5 years of data are
// tools/perf/profile.js --jobs and tools/perf/hotpaths.js, not run here.
//   node tools/test/launch/a10-speed.js <app> [--runs 3]        exit 1 on any FAIL
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process'), A = require('./apps');
const app = process.argv[2], runs = (process.argv.indexOf('--runs') > 0 ? process.argv[process.argv.indexOf('--runs') + 1] : '3');
if (!app || !A.APPS.includes(app)) { console.log('usage: a10-speed.js <app>'); process.exit(2); }
const dist = path.join(A.ROOT, 'dist');
if (!fs.existsSync(path.join(dist, 'app', 'index.html'))) { console.log('building dist/ (tools/release/build.js --no-budget) ...'); execFileSync('node', ['tools/release/build.js', '--no-budget'], { cwd: A.ROOT, stdio: 'ignore' }); }
const out = path.join(os.tmpdir(), `a10-${app}-${process.pid}.json`);
try { execFileSync('node', ['tools/perf/profile.js', '--root', 'dist', '--only', app, '--runs', runs, '--loaf', '--json', out], { cwd: A.ROOT, stdio: ['ignore', 'inherit', 'inherit'], env: process.env }); }
catch (e) { console.log('FAIL harness: profile.js stopped: ' + String(e.message).split('\n')[0]); process.exit(1); }
const d = JSON.parse(fs.readFileSync(out, 'utf8')); fs.rmSync(out, { force: true });
let bad = 0; const s = (ms) => (ms == null ? '-' : (ms / 1000).toFixed(2) + ' s');
for (const r of d.res) {
  const c = r.cold, w = r.warm, f = [];
  if (c.readyMs == null || c.readyMs > 1500) f.push(`ready cold ${s(c.readyMs)} > 1.5 s`);
  if (w.readyMs == null || w.readyMs > 500) f.push(`ready warm ${s(w.readyMs)} > 0.5 s`);
  if (c.longMax > 50) f.push(`long task on a cold open ${c.longMax} ms (${c.longTasks})`);
  if (w.longMax > 50) f.push(`long task on a warm open ${w.longMax} ms (${w.longTasks})`);
  if ((c.missing || []).length) f.push('missing files: ' + c.missing.slice(0, 3).join(', '));
  if (r.errs && r.errs.length) f.push('JS errors: ' + r.errs.slice(0, 2).join(' | '));
  console.log(`${f.length ? 'FAIL' : 'PASS'} ${app} ${r.vp}: ready cold ${s(c.readyMs)}, warm ${s(w.readyMs)}; long tasks cold ${c.longTasks} (worst ${c.longMax} ms), warm ${w.longTasks} (worst ${w.longMax} ms); ${(c.bytesAtReady / 1024).toFixed(0)} KB gz by ready${f.length ? ' | ' + f.join('; ') : ''}`);
  if (f.length) bad++;
}
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
