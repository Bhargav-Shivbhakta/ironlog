#!/usr/bin/env node
// Runs a check that covers every app (doors-open.js, ...) and judges it for ONE app: exit 1 when a FAIL line names the app, or when no
// line names it at all (not covered). The full output is kept in the log.
//   node tools/test/launch/only.js <app> -- <command ...>
const { spawnSync } = require('child_process');
const a = process.argv.slice(2), app = a[0], cmd = a.slice(a.indexOf('--') + 1);
const r = spawnSync(cmd[0], cmd.slice(1), { encoding: 'utf8', maxBuffer: 64 << 20, env: process.env });
const out = (r.stdout || '') + (r.stderr || ''); process.stdout.write(out);
const name = new RegExp('\\b' + app + '\\b', 'i'), lines = out.split('\n').filter((l) => name.test(l));
const fails = lines.filter((l) => /^\s*FAIL\b/.test(l)), harness = /FAIL harness|^Error|Cannot find module/m.test(out) && !lines.length;
console.log(`\nonly.js ${app}: ${lines.length} lines name the app, ${fails.length} FAIL`);
fails.slice(0, 10).forEach((l) => console.log('FAIL ' + l.replace(/^\s*FAIL\s*/, '')));
process.exit(fails.length || !lines.length || harness ? 1 : 0);
