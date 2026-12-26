'use strict';
// tools/release/zap-baseline.sh: the scan script parses, refuses anything but an https origin, and refuses a non-staging site unless asked;
// its rules file is ZAP's format and keeps the header rules as FAIL (they are what Hosting promises). The scan itself runs after a deploy.
const test = require('node:test'); const assert = require('node:assert');
const { spawnSync } = require('child_process'); const fs = require('fs'); const path = require('path');
const SH = path.join(__dirname, 'zap-baseline.sh');
const run = (...a) => spawnSync('bash', [SH, ...a], { encoding: 'utf8', env: { ...process.env, ZAP_OUT: fs.mkdtempSync('/tmp/zap-t-') } });
test('the script parses and refuses bad targets before any request', () => {
  assert.equal(spawnSync('bash', ['-n', SH]).status, 0);
  for (const a of [[], ['http://staging.example.com'], ['https://staging.example.com/app/'], ['file:///etc/passwd'], ['https://x.example.com;rm -rf /']]) assert.equal(run(...a).status, 2, JSON.stringify(a));
  const prod = run('https://wrenna.example'); assert.equal(prod.status, 2); assert.match(prod.stdout, /does not look like staging/);
});
test('the rules file: id, action, reason per line; the header rules FAIL', () => {
  const rows = fs.readFileSync(path.join(__dirname, 'zap-rules.tsv'), 'utf8').trim().split('\n').map((l) => l.split('\t'));
  for (const r of rows) { assert.equal(r.length, 3, r.join('|')); assert.match(r[0], /^\d{5}$/); assert.ok(['IGNORE', 'WARN', 'FAIL'].includes(r[1])); assert.match(r[2], /^\(.+\)$/); }
  const act = Object.fromEntries(rows.map((r) => [r[0], r[1]]));
  for (const id of ['10020', '10021', '10035', '10038', '10063']) assert.equal(act[id], 'FAIL', id);
});
test('the header check asks for what firebase.json sends', () => {
  const sh = fs.readFileSync(SH, 'utf8'); const fj = JSON.parse(fs.readFileSync(path.join(__dirname, '../../firebase.json'), 'utf8'));
  const prod = fj.hosting.find((h) => h.target === 'production'); const keys = prod.headers.find((h) => h.source === '**').headers.map((h) => h.key.toLowerCase());
  for (const k of ['strict-transport-security', 'x-content-type-options', 'content-security-policy', 'referrer-policy', 'permissions-policy', 'cross-origin-opener-policy']) { assert.ok(keys.includes(k), k); assert.ok(sh.toLowerCase().includes(`^${k}:`), k); }
});
