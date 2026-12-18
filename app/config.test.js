// Tests of app/config.js, the release switch: the real file runs in a vm with a fake window/document; the Firebase settings come from
// the real assets/firebase-config.js text (read, never run). Also: every door page loads it before the boot, and backends.js waits for it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { resolveConfig, pickMode } from '../doors/backends.js';
import { DOORS } from '../doors/doors.config.js';

const REPO = path.resolve(new URL('..', import.meta.url).pathname);
const SRC = fs.readFileSync(path.join(REPO, 'app/config.js'), 'utf8');
const FB = fs.readFileSync(path.join(REPO, 'assets/firebase-config.js'), 'utf8');
const BASE = 'https://hub.test/ironlog/';
const plain = (v) => JSON.parse(JSON.stringify(v));       // objects made inside the vm

function run({ released, door = null, search = '', fbText = FB, status = 200, siteKey = '' } = {}) {
  let src = SRC;
  if (released) src = src.replace(/var RELEASED = \[[^\]]*\];/, 'var RELEASED = ' + JSON.stringify(released) + ';');
  if (siteKey) src = src.replace(/var APP_CHECK_SITE_KEY = '';/, `var APP_CHECK_SITE_KEY = '${siteKey}';`);
  const fetched = [];
  const win = { location: { search, href: BASE + 'app/x/' }, fetch: async (u, o) => { fetched.push([u, o]); if (status === 0) throw new TypeError('offline'); return { ok: status === 200, status, text: async () => fbText }; } };
  const doc = { documentElement: { getAttribute: (k) => (k === 'data-door' ? door : null) }, currentScript: { src: BASE + 'app/config.js' } };
  vm.runInNewContext(src, { window: win, document: doc, URL, RegExp, Object, Error });
  return { win, fetched };
}

test('the shipped file: a list of valid door ids only (an unknown id is ignored, never opened)', () => {
  const m = /var RELEASED = (\[[^\]]*\]);/.exec(SRC); assert.ok(m, 'RELEASED line'); const list = JSON.parse(m[1].replace(/'/g, '"'));
  for (const id of list) assert.ok(DOORS[id], 'unknown door id ' + id);
  const { win } = run({ released: ['schedule', 'nope'] }); assert.deepEqual(plain([...win.HUB_RELEASE.released]), ['schedule']); assert.equal(win.HUB_RELEASE.has('nope'), false);
  assert.ok(!/AIza/.test(SRC), 'the web key is read from assets/firebase-config.js, not repeated');
});
test('the old Hub (no data-door): only the list, no backend config', () => {
  const { win, fetched } = run({ released: ['schedule'] });
  assert.equal(win.HUB_RELEASE.has('schedule'), true); assert.equal(win.HUB_CONFIG, undefined); assert.equal(fetched.length, 0);
});
test('an unreleased door is the dev demo and reads nothing', async () => {
  const { win, fetched } = run({ released: ['schedule'], door: 'diet' });
  assert.deepEqual(plain(win.HUB_CONFIG), { mode: 'dev' }); assert.equal(fetched.length, 0);
  assert.equal(pickMode('', await resolveConfig(win)), 'dev');
});
test('a released door runs on Firebase with the settings from assets/firebase-config.js, region us-central1, no App Check until a site key is set', async () => {
  const { win, fetched } = run({ released: ['schedule'], door: 'schedule' });
  assert.equal(fetched[0][0], BASE + 'assets/firebase-config.js'); assert.equal(fetched[0][1].cache, 'no-cache');
  const cfg = await resolveConfig(win);
  assert.equal(cfg.mode, 'firebase'); assert.equal(cfg.region, 'us-central1'); assert.equal(cfg.firebase.projectId, 'iron-log-bfc55');
  assert.equal(cfg.firebase.authDomain, 'iron-log-bfc55.firebaseapp.com'); assert.equal(cfg.appName, 'home-hub', 'own sign-in, apart from the old Hub'); assert.ok(cfg.firebase.apiKey && cfg.firebase.appId); assert.equal(cfg.appCheck, undefined);
  assert.equal(pickMode('', cfg), 'firebase');
  const k = run({ released: ['schedule'], door: 'schedule', siteKey: '6LtestKey' }); assert.deepEqual(plain((await resolveConfig(k.win)).appCheck), { siteKey: '6LtestKey' });
});
test('?backend=dev forces the demo even on a released door', () => {
  const { win, fetched } = run({ released: ['schedule'], door: 'schedule', search: '?backend=dev' });
  assert.deepEqual(plain(win.HUB_CONFIG), { mode: 'dev' }); assert.equal(fetched.length, 0);
});
test('a released door never falls back to the demo: missing, offline or wrong-project settings fail the boot with the reason', async () => {
  for (const [o, re] of [[{ status: 404 }, /missing \(404\)/], [{ status: 0 }, /offline/], [{ fbText: FB.replace(/iron-log-bfc55/g, 'other-proj') }, /not for iron-log-bfc55/], [{ fbText: '// empty' }, /not found/]]) {
    const { win } = run({ released: ['schedule'], door: 'schedule', ...o });
    assert.notEqual(win.HUB_CONFIG.mode, 'dev');
    await assert.rejects(resolveConfig(win), re);
  }
});
test('the settings file is read as text only: its tick-log loader never runs in a door', () => {
  assert.match(FB, /document\.write/); assert.ok(!/<script[^>]+assets\/firebase-config\.js/.test(fs.readFileSync(path.join(REPO, 'app/schedule/index.html'), 'utf8')));
});
test('every door page loads config.js before the snapshot reader and the boot module', () => {
  const pages = [path.join(REPO, 'app/index.html'), ...Object.values(DOORS).filter((d) => d.path).map((d) => path.join(REPO, 'app', d.path, 'index.html'))];
  for (const f of pages) {
    const h = fs.readFileSync(f, 'utf8'), at = (re) => h.search(re);
    const c = at(/<script src="(\.\.\/)?config\.js"><\/script>/); assert.ok(c > -1, f + ' loads config.js');
    assert.ok(c < at(/doors\/snap\.js/) && c < at(/doors\/boot\.js/), f + ': config.js first');
    const src = /<script src="((?:\.\.\/)?config\.js)">/.exec(h)[1]; assert.ok(fs.existsSync(path.resolve(path.dirname(f), src)), f + ' -> ' + src);
  }
});
