// doors/snap.js in a vm with a fake IndexedDB: on a signed-in (firebase) door the kept screen is painted only while THIS app's own
// saved sign-in (firebase:authUser:<key>:<HUB_APP_NAME>) is for the same account. The old Hub's [DEFAULT] session with the same uid
// does not count (release review L4).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const SRC = fs.readFileSync(new URL('./snap.js', import.meta.url), 'utf8');
function fakeIdb(stores) {         // stores: { dbName: { storeName: { get(key) | getAll() } } }
  const req = (result) => { const r = { result }; setTimeout(() => r.onsuccess && r.onsuccess(), 0); return r; };
  return { open: (name) => { const st = stores[name]; const r = { result: { objectStoreNames: { contains: (n) => !!(st && st[n]) }, close() {}, transaction: (n) => ({ objectStore: () => ({ get: (k) => req(st[n].get(k)), getAll: () => req(st[n].getAll()) }) }) } }; setTimeout(() => (st ? r.onsuccess && r.onsuccess() : r.onupgradeneeded && (r.transaction = { abort() {} }, r.onupgradeneeded())), 0); return r; } };
}
async function run({ authKeys, appName = 'home-hub', mode = 'firebase' }) {
  const root = { firstChild: null, innerHTML: '', setAttribute(k, v) { this[k] = v; } };
  const snap = JSON.stringify({ v: '__SNAP_V__', u: 'uidA', html: '<p>kept</p>' });
  const win = { innerWidth: 390 }; if (appName) win.HUB_APP_NAME = appName;
  const ctx = {
    window: win, performance: { now: () => 1 },
    document: { documentElement: { getAttribute: (k) => (k === 'data-door' ? 'schedule' : null) }, getElementById: () => root },
    localStorage: { getItem: (k) => ({ 'hub.owner': 'uidA', 'hub.auth': mode })[k] || null },
    indexedDB: fakeIdb({ 'home-hub-device': { kv: { get: () => snap } }, firebaseLocalStorageDb: { firebaseLocalStorage: { getAll: () => authKeys.map(([k, uid]) => ({ fbase_key: k, value: { uid } })) } } }),
  };
  vm.runInNewContext(SRC, ctx); await new Promise((r) => setTimeout(r, 30));
  return root.innerHTML === '<p>kept</p>';
}

test('this app\'s own saved sign-in for the same account: the kept screen paints', async () => {
  assert.equal(await run({ authKeys: [['firebase:authUser:KEY:home-hub', 'uidA']] }), true);
});
test('only the old Hub\'s [DEFAULT] session (same uid, new app signed out): nothing is painted', async () => {
  assert.equal(await run({ authKeys: [['firebase:authUser:KEY:[DEFAULT]', 'uidA']] }), false);
});
test('another account in this app: nothing is painted', async () => {
  assert.equal(await run({ authKeys: [['firebase:authUser:KEY:home-hub', 'uidB'], ['firebase:authUser:KEY:[DEFAULT]', 'uidA']] }), false);
});
test('a door without an app name (before the release switch existed) keeps matching the default app', async () => {
  assert.equal(await run({ authKeys: [['firebase:authUser:KEY:[DEFAULT]', 'uidA']], appName: null }), true);
});
