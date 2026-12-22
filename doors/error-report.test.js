// doors/error-report.js: what an error report carries (and never carries), once per error, at most 5 a page, nothing from the test harness,
// and the crash screen's "Send report". Node only: a fake window and document.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installErrorReports, payload, scrub, stackOf, routeOf, crashScreen } from './error-report.js';

function fakeWin({ hostname = 'wrenna.app', search = '', hash = '#/diet/day/2026-12-01', protocol = 'https:' } = {}) {
  const ls = {}; return { location: { hostname, search, hash, protocol }, __snapV: 'r1a2b3c4', addEventListener: (t, f) => { (ls[t] = ls[t] || []).push(f); }, removeEventListener: (t, f) => { ls[t] = (ls[t] || []).filter((x) => x !== f); }, fire: (t, ev) => (ls[t] || []).forEach((f) => f(ev)), ls };
}
const err = (message) => { const e = new TypeError(message); e.stack = `TypeError: ${message}\n    at draw (https://wrenna.app/assets/chunk-AB12CD34.js?x=1:1:2345)\n    at https://wrenna.app/assets/boot-ZZ.js:2:9`; return e; };

test('payload: version, door, route name, scrubbed message and file:line:col only', () => {
  const p = payload(err("Cannot read 'title' of undefined for ann@example.com at https://wrenna.app/app/?token=abc 12345678 \"Ann's list\""), { door: 'diet', win: fakeWin() });
  assert.equal(p.v, 'r1a2b3c4'); assert.equal(p.door, 'diet'); assert.equal(p.route, 'diet/day'); assert.equal(p.kind, 'error');
  for (const bad of ['ann@', 'example.com', 'token', 'abc', '12345678', "Ann's"]) assert.ok(!p.message.includes(bad), bad);
  assert.match(p.message, /^TypeError: Cannot read 'title'/);
  assert.equal(p.stack, 'at draw (chunk-AB12CD34.js:1:2345)\nat ? (boot-ZZ.js:2:9)');
  assert.equal(routeOf('#/u/abc123/x'), 'u'); assert.equal(scrub('a'.repeat(500)).length, 300); assert.equal(stackOf(null), '');
});
test('uncaught errors and rejections are sent once each, at most 5 a page; the harness on localhost sends nothing', () => {
  const sent = []; const w = fakeWin(); installErrorReports({ win: w, door: 'today', send: (b) => sent.push(b) });
  w.fire('error', { error: err('one') }); w.fire('error', { error: err('one') }); w.fire('unhandledrejection', { reason: err('two') });
  assert.deepEqual(sent.map((b) => [b.kind, b.message]), [['error', 'TypeError: one'], ['rejection', 'TypeError: two']]);
  for (let i = 0; i < 10; i++) w.fire('error', { error: err('n' + i) }); assert.equal(sent.length, 5);
  const local = []; const lw = fakeWin({ hostname: '127.0.0.1' }); const r = installErrorReports({ win: lw, send: (b) => local.push(b) });
  lw.fire('error', { error: err('x') }); assert.equal(local.length, 0); assert.equal(r.enabled, false);
  const forced = []; const fw = fakeWin({ hostname: 'localhost', search: '?report=1' }); installErrorReports({ win: fw, send: (b) => forced.push(b) }); fw.fire('error', { error: err('y') }); assert.equal(forced.length, 1);
  const file = []; const ff = fakeWin({ protocol: 'file:' }); installErrorReports({ win: ff, send: (b) => file.push(b) }); ff.fire('error', { error: err('z') }); assert.equal(file.length, 0);
});
test('the default sender posts JSON to the same-origin endpoint with sendBeacon, else fetch with keepalive and no cookies', () => {
  const w = fakeWin(); const beacons = []; w.Blob = class { constructor(p, o) { this.p = p; this.type = o.type; } };
  w.navigator = { sendBeacon: (u, b) => (beacons.push([u, b]), true) };
  installErrorReports({ win: w, door: 'today', endpoint: 'https://wrenna.app/api/client-error' }).report(err('b'));
  assert.equal(beacons[0][0], 'https://wrenna.app/api/client-error'); assert.equal(beacons[0][1].type, 'application/json'); assert.equal(JSON.parse(beacons[0][1].p[0]).message, 'TypeError: b');
  const f = fakeWin(); const fetched = []; f.navigator = {}; f.fetch = (u, o) => { fetched.push([u, o]); return Promise.resolve(); };
  installErrorReports({ win: f, endpoint: '/api/client-error' }).report(err('c'));
  assert.equal(fetched[0][1].keepalive, true); assert.equal(fetched[0][1].credentials, 'omit'); assert.equal(fetched[0][1].method, 'POST');
});
test('crash screen: the message, "Send report" sends this error (even past the limit) and says so, "Reload" reloads', () => {
  const made = []; const el = (tag) => { const n = { tag, children: [], attrs: {}, style: {}, listeners: {}, setAttribute(k, v) { this.attrs[k] = v; }, append(...c) { this.children.push(...c); }, prepend(...c) { this.children.unshift(...c); }, addEventListener(t, f) { this.listeners[t] = f; } }; made.push(n); return n; };
  let reloaded = 0; const doc = { createElement: el, body: el('body'), defaultView: { location: { reload: () => reloaded++ } } };
  const calls = []; const box = crashScreen(doc, new Error('Unknown door x'), { report: (e, kind, o) => (calls.push([e.message, kind, o.force]), true) });
  assert.equal(doc.body.children[0], box); assert.equal(box.attrs.role, 'alert'); assert.equal(box.children[0].textContent, 'Could not start: Unknown door x');
  const [send, reload] = box.children[1].children; assert.equal(send.textContent, 'Send report'); assert.equal(reload.textContent, 'Reload');
  send.listeners.click(); assert.deepEqual(calls, [['Unknown door x', 'crash', true]]); assert.equal(send.disabled, true); assert.equal(box.children[2].textContent, 'Report sent. Thank you.');
  reload.listeners.click(); assert.equal(reloaded, 1);
});
