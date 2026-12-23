// tools/release/sdk-audit.js (launch audit B7): the browser Firebase SDK pin is audited; Node-only advisories are waived only when their
// code is really absent from the vendored files.
const test = require('node:test'); const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { judge } = require('./sdk-audit');
const audit = { vulnerabilities: {
  '@grpc/grpc-js': { severity: 'high', via: [{ source: 1, title: 'x' }] },
  '@firebase/firestore': { severity: 'high', via: ['@grpc/grpc-js'] }, firebase: { severity: 'high', via: ['@firebase/firestore', 'undici'] },
  undici: { severity: 'high', via: [{ source: 2 }] }, 'some-browser-lib': { severity: 'critical', via: [{ source: 3 }] }, minor: { severity: 'moderate', via: [{ source: 4 }] } } };
test('Node-only advisories (grpc-js, undici) and the chains above them are waived; anything else high or critical fails', () => {
  const r = judge(audit, 'export const x=1;');
  assert.deepEqual(r.fails.map((f) => f.name), ['some-browser-lib']); assert.deepEqual(r.waived.map((w) => w.name).sort(), ['@firebase/firestore', '@grpc/grpc-js', 'firebase', 'undici']);
  assert.deepEqual(r.leaked, []);
});
test('the waiver ends when the code is in the vendored files', () => {
  const r = judge(audit, 'import "undici";'); assert.deepEqual(r.leaked, ['undici']); assert.ok(r.fails.some((f) => f.name === 'undici') && r.fails.some((f) => f.name === 'firebase'));
});
test('the vendored files of the pin hold no Node-only transport, and the audit job runs this check and the tooling audits', () => {
  const v = /export const SDK_VERSION = '([\d.]+)'/.exec(fs.readFileSync(path.join(__dirname, '../../doors/sdk-pins.js'), 'utf8'))[1], dir = path.join(__dirname, '../../vendor/firebase', v);
  const text = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
  assert.deepEqual(judge({}, text).leaked, []);
  const yml = fs.readFileSync(path.join(__dirname, '../../.github/workflows/checks.yml'), 'utf8');
  assert.match(yml, /node tools\/release\/sdk-audit\.js/); assert.match(yml, /cd tools\/release && npm audit --audit-level=high/); assert.match(yml, /cd test\/rules && npm audit --audit-level=high/);
});
