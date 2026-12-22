import test from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../core/bus/bus.js';
import { createBackends, pickMode, loadSdk, SDK_FILES } from './backends.js';

const CFG = { mode: 'firebase', firebase: { projectId: 'demo-x', apiKey: 'k' }, sdkBase: 'https://sdk.test/', region: 'europe-west1', appCheck: { siteKey: 'site-key', debugToken: true } };
function fakeSdk() {
  const log = [], mods = {
    'firebase-app.js': { initializeApp: (c, n) => (log.push(['initializeApp', c.projectId, n]), { name: n || 'app' }) },
    'firebase-app-check.js': { ReCaptchaEnterpriseProvider: class { constructor(k) { this.k = k; } }, initializeAppCheck: (a, o) => log.push(['appCheck', o.provider.k, o.isTokenAutoRefreshEnabled]) },
    'firebase-auth.js': { getAuth: () => (log.push(['getAuth']), { currentUser: null }), onIdTokenChanged() { return () => {}; }, signInWithEmailAndPassword: async () => ({ user: { uid: 'u1' } }), createUserWithEmailAndPassword: async () => ({ user: { uid: 'u1' } }), signOut: async () => {} },
    'firebase-firestore.js': { initializeFirestore: (a, o) => (log.push(['firestore']), { app: a, o }), persistentLocalCache: (x) => x, persistentMultipleTabManager: () => ({}), serverTimestamp: () => ({}), increment: () => ({}), arrayUnion: () => ({}), arrayRemove: () => ({}), deleteField: () => ({}), doc() {}, collection() {} },
    'firebase-functions.js': { getFunctions: (a, r) => (log.push(['getFunctions', r]), { r }), httpsCallable: (f, n) => async (d) => (log.push(['call', n, d]), { data: { ok: n } }) },
  };
  return { log, mods, importer: async (u) => { const m = mods[u.replace(/^.*\//, '')]; if (!m) throw new Error('unexpected module ' + u); return m; } };
}

test('mode: dev unless the config says firebase with a project; ?backend=dev forces dev', () => {
  assert.equal(pickMode('', {}), 'dev'); assert.equal(pickMode('', { mode: 'firebase' }), 'dev', 'no project: dev'); assert.equal(pickMode('', CFG), 'firebase'); assert.equal(pickMode('?backend=dev', CFG), 'dev');
});
test('dev: a memory store and the made-up household, no SDK loaded', async () => {
  const win = { location: { search: '' } }, bk = await createBackends({ win, bus: createBus({ strict: false }), importer: async () => { throw new Error('no SDK in dev'); } });
  assert.equal(bk.mode, 'dev'); assert.equal(bk.devSeed, true); assert.ok(bk.dataStore.create && bk.identityParts.auth && bk.identityParts.store.system); assert.equal(bk.call, undefined);
});
test('firebase: loads every SDK module, starts App Check BEFORE the other services, uses the config region, and sets the debug token only when asked', async () => {
  const f = fakeSdk(), win = { location: { search: '' } }, bk = await createBackends({ win, config: CFG, bus: createBus({ strict: false }), importer: f.importer });
  assert.equal(bk.mode, 'firebase'); assert.equal(bk.devSeed, false); assert.equal(win.FIREBASE_APPCHECK_DEBUG_TOKEN, true);
  const names = f.log.map((x) => x[0]); assert.ok(names.indexOf('appCheck') < names.indexOf('getAuth') && names.indexOf('appCheck') < names.indexOf('firestore') && names.indexOf('appCheck') < names.indexOf('getFunctions'), names.join());
  assert.deepEqual(f.log.find((x) => x[0] === 'appCheck'), ['appCheck', 'site-key', true]); assert.deepEqual(f.log.find((x) => x[0] === 'getFunctions'), ['getFunctions', 'europe-west1']);
  assert.equal(f.log.filter((x) => x[0] === 'initializeApp').length, 1, 'one app');
  const w2 = { location: { search: '' } }; await createBackends({ win: w2, config: { ...CFG, appCheck: { siteKey: 's' } }, bus: createBus({ strict: false }), importer: fakeSdk().importer }); assert.equal(w2.FIREBASE_APPCHECK_DEBUG_TOKEN, undefined, 'no debug token in production');
});
test('firebase: call() goes through the server names; the Data store is the real store over the Firestore backend; plug gives it the session', async () => {
  const f = fakeSdk(), bk = await createBackends({ win: { location: { search: '' } }, config: CFG, bus: createBus({ strict: false }), importer: f.importer });
  assert.deepEqual(await bk.call('bank.exchange', { publicToken: 't' }), { ok: 'bankExchange' }); assert.deepEqual(f.log.find((x) => x[0] === 'call'), ['call', 'bankExchange', { publicToken: 't' }]);
  await assert.rejects(bk.call('push.schedule', {}), { code: 'unavailable' });
  assert.deepEqual(await bk.identityParts.functions.call('createInvite', {}), { ok: 'createInvite' });
  assert.equal(typeof bk.dataStore.system.getDoc, 'function'); assert.equal(typeof bk.dataStore.watch, 'function');
  bk.plug({ session: () => ({ uid: 'u1', hid: 'h1' }), me: () => ({ uid: 'u1' }), partner: () => null }); assert.equal(bk.dataStore.me(), 'u1');
  assert.throws(() => bk.plug({ session: () => null, me: () => null, partner: () => null }), /once/);
});
test('a missing SDK base or module is a clear error', async () => {
  await assert.rejects(loadSdk({}, async () => { throw new Error('404'); }), /404/); assert.equal(Object.keys(SDK_FILES).length, 5);
});
test('the Firebase SDK is our own pinned copy: the default base is vendor/firebase/<version>/, every file matches SDK_HASHES, a changed file is refused before import', async () => {
  const { SDK_HASHES, SDK_VERSION, verifySdk } = await import('./backends.js'); const fs = await import('node:fs'), crypto = await import('node:crypto');
  for (const f of Object.values(SDK_FILES)) { const b = fs.readFileSync(new URL(`../vendor/firebase/${SDK_VERSION}/${f}`, import.meta.url)); assert.equal('sha384-' + crypto.createHash('sha384').update(b).digest('base64'), SDK_HASHES[f], f); assert.doesNotMatch(b.toString(), /from\s*"https:/, f + ' imports nothing from another site'); }
  const ok = async (u) => ({ ok: true, arrayBuffer: async () => fs.readFileSync(new URL(`../vendor/firebase/${SDK_VERSION}/${u.replace(/^.*\//, '')}`, import.meta.url)) });
  await verifySdk('x/', ok);
  const bad = async (u) => (u.endsWith('firebase-auth.js') ? { ok: true, arrayBuffer: async () => Buffer.from('tampered') } : ok(u)); await assert.rejects(verifySdk('x/', bad), /changed: firebase-auth\.js/);
  let imported = 0; await assert.rejects(loadSdk({}, null, { base: 'x/', verify: (b) => verifySdk(b, bad) }), /changed/); assert.equal(imported, 0);
});
test('firebase: the release config (app/config.js) names its own app, so the new app keeps its own sign-in apart from the old Hub; it waits for HUB_CONFIG_READY', async () => {
  const f = fakeSdk(), win = { location: { search: '' }, HUB_CONFIG: { mode: 'firebase', pending: true }, HUB_CONFIG_READY: Promise.resolve({ ...CFG, appCheck: undefined, appName: 'home-hub' }) };
  const bk = await createBackends({ win, bus: createBus({ strict: false }), importer: f.importer });
  assert.equal(bk.mode, 'firebase'); assert.deepEqual(f.log.find((x) => x[0] === 'initializeApp'), ['initializeApp', 'demo-x', 'home-hub']);
  const f2 = fakeSdk(); await createBackends({ win: { location: { search: '' } }, config: { ...CFG, appCheck: undefined }, bus: createBus({ strict: false }), importer: f2.importer });
  assert.deepEqual(f2.log.find((x) => x[0] === 'initializeApp'), ['initializeApp', 'demo-x', undefined], 'no name: the default app');
  await assert.rejects(createBackends({ win: { location: { search: '' }, HUB_CONFIG_READY: Promise.reject(new Error('Firebase settings missing (404)')) }, bus: createBus({ strict: false }), importer: fakeSdk().importer }), /settings missing/);
});
test('firebase: Sign out everywhere calls revokeSessions on the server, then signs out here (functions/account/account.js)', async () => {
  const f = fakeSdk(), one = { currentUser: { uid: 'u1' } }; f.mods['firebase-auth.js'].getAuth = () => one; f.mods['firebase-auth.js'].signOut = async () => { f.log.push(['signOut']); one.currentUser = null; };
  const bk = await createBackends({ win: { location: { search: '' } }, config: CFG, bus: createBus({ strict: false }), importer: f.importer });
  f.log.length = 0; await bk.identityParts.auth.signOut({ everywhere: true });
  assert.deepEqual(f.log, [['call', 'revokeSessions', {}], ['signOut']]);
  one.currentUser = { uid: 'u1' }; f.log.length = 0; await bk.identityParts.auth.signOut(); assert.deepEqual(f.log, [['signOut']], 'a normal sign-out calls nothing');
});
