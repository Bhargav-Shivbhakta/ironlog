// The Grocery set-up the shell hands over (grocery-wire.js): busy evenings from Schedule, links only for a signed-in household, the shell's Automations
// engine awaited, App Check on the direct REST calls; the guest page's App Check token; the service worker's share target.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { groceryBusy, wireGrocery } from './grocery-wire.js';
import { cfg } from '../grocery/family-config.js';
import { appCheckToken } from '../grocery/family-helper.js';
import { createRestLinks } from '../grocery/family-rest.js';

const hub = (over = {}) => ({ me: () => 'u1', people: () => ['u1', 'u2'], nameOf: (id) => 'P ' + id, kv: null, bus: null, adapter: async () => null, engine: async () => null, ...over });

test('busy evenings are Schedule events with a start time, never routine blocks; a private one is not named', async () => {
  const items = (date) => ({ items: [{ type: 'block', startHM: '19:00', title: 'Gym' }, { type: 'event', startHM: '18:30', title: 'Class ' + date }, { type: 'event', startHM: '20:00', title: 'Secret', private: true }, { type: 'event', startHM: '', title: 'All day' }] });
  const out = await groceryBusy(hub({ engine: async () => ({ day: async (d) => items(d) }) }), { from: '2026-12-31', days: 2 });
  assert.deepEqual(out.map((x) => [x.date, x.at, x.title]), [['2026-12-31', '18:30', 'Class 2026-12-31'], ['2026-12-31', '20:00', 'something on'], ['2027-01-01', '18:30', 'Class 2027-01-01'], ['2027-01-01', '20:00', 'something on']]);
});
test('without a server there are no helper links; the automations engine is the shell one, awaited', async () => {
  const engine = { id: 'shell' }, h = hub(); await wireGrocery(h, { call: async () => ({}) });
  assert.equal(cfg.links, null); assert.equal(cfg.me, 'u1'); assert.deepEqual(cfg.people(), [{ id: 'u1', name: 'P u1' }, { id: 'u2', name: 'P u2' }]); assert.match(cfg.helperUrl, /features\/grocery\/family-helper\.html$/);
  setTimeout(() => { h.automations = engine; }, 150); assert.equal(await cfg.auto.engine(), engine);
});
test('a signed-in household gets REST links that carry the ID token and the App Check token', async () => {
  const seen = [], was = globalThis.fetch; globalThis.fetch = async (url, init) => (seen.push(init.headers), { ok: true, json: async () => [] });
  try {
    await wireGrocery(hub(), { call: async () => ({}), household: () => 'hh', server: ['demo', { currentUser: { getIdToken: async () => 'id-1' } }, { getToken: async () => ({ token: 'check-1' }) }, {}] });
    await cfg.links.list('hh'); assert.equal(seen[0].Authorization, 'Bearer id-1'); assert.equal(seen[0]['X-Firebase-AppCheck'], 'check-1');
  } finally { globalThis.fetch = was; }
});
test('the guest page asks App Check for a token before it writes; no site key, no App Check (as the doors)', async () => {
  assert.equal(await appCheckToken({ config: {}, siteKey: '' }), null);
  const log = [], sdk = { initializeApp: (c, n) => ({ c, n }), ReCaptchaEnterpriseProvider: class { constructor(k) { this.k = k; } }, initializeAppCheck: (a, o) => (log.push(o.provider.k), 'ac'), getToken: async () => ({ token: 'guest-token' }) };
  const token = await appCheckToken({ config: { projectId: 'demo' }, siteKey: 'site', importer: async () => sdk });
  const headers = []; const L = createRestLinks({ projectId: 'demo', appCheck: token, fetch: async (u, i) => (headers.push(i.headers), { ok: true, json: async () => ({}) }) });
  await L.send('x', { type: 'note', text: 'hi' }, 0);
  assert.deepEqual(log, ['site']); assert.equal(headers[0]['X-Firebase-AppCheck'], 'guest-token'); assert.equal(headers[0].Authorization, undefined);
});
test('app/sw.js takes the Grocery share before anything else and leaves every other request alone', async () => {
  const self = { location: { href: 'http://hub.test/app/sw.js' } }; const ctx = { self, URL, URLSearchParams, Response, FormData, console };
  vm.runInNewContext(fs.readFileSync(new URL('../grocery/family-share-sw.js', import.meta.url), 'utf8'), ctx);
  const form = new FormData(); form.set('text', 'milk');
  const r = await self.hhShare({ method: 'POST', url: 'http://hub.test/app/grocery/share-target', formData: async () => form });
  assert.equal(r.status, 303); assert.equal(r.headers.get('location'), 'http://hub.test/app/grocery/#grocery?shared=1&text=milk');
  assert.equal(self.hhShare({ method: 'GET', url: 'http://hub.test/app/grocery/share-target' }), null);
  assert.match(fs.readFileSync(new URL('../../app/sw.js', import.meta.url), 'utf8'), /self\.hhShare\(e\.request\); e\.respondWith\(shared \|\|/);
});
