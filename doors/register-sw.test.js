import test from 'node:test';
import assert from 'node:assert/strict';
import { registerSw } from './register-sw.js';

const fake = ({ controller = {}, waiting = null } = {}) => {
  const ev = {}, reg = { waiting, installing: null, addEventListener: (t, f) => { ev[t] = f; } }, sw = { controller, register: async () => reg, addEventListener: (t, f) => { ev.ctrl = f; } }, reloaded = [];
  return { win: { navigator: { serviceWorker: sw }, location: { reload: () => reloaded.push(1) } }, reg, ev, reloaded };
};
test('no service worker support: nothing happens', async () => assert.equal(await registerSw({ win: { navigator: {} } }), null));
test('an update that installs while the page is open is offered once; applying posts SKIP_WAITING and reloads on takeover', async () => {
  const f = fake(), offered = [], posts = []; await registerSw({ win: f.win, onUpdate: (a) => offered.push(a) });
  const w = { state: 'installing', postMessage: (m) => posts.push(m), addEventListener: (t, fn) => { w.fire = fn; } }; f.reg.installing = w; f.ev.updatefound(); w.state = 'installed'; w.fire(); w.fire();
  assert.equal(offered.length, 1); offered[0](); assert.deepEqual(posts, [{ type: 'SKIP_WAITING' }]); f.ev.ctrl(); assert.equal(f.reloaded.length, 1);
});
test('a first install (no controller yet) is not an update', async () => {
  const f = fake({ controller: null }), offered = []; await registerSw({ win: f.win, onUpdate: (a) => offered.push(a) });
  const w = { state: 'installed', postMessage() {}, addEventListener: (t, fn) => { w.fire = fn; } }; f.reg.installing = w; f.ev.updatefound(); w.fire(); assert.equal(offered.length, 0);
});
test('an update already waiting when the page opens is offered', async () => {
  const offered = []; await registerSw({ win: fake({ waiting: { postMessage() {} } }).win, onUpdate: (a) => offered.push(a) }); assert.equal(offered.length, 1);
});
