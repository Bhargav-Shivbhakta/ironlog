// Sign out everywhere end to end through the shell's own Settings ctx (features/app-sheets.js createSheets -> features/today/settings.js
// openSetting('account') -> settings-account.js -> doors/account.js accountAct -> the door's sign-out, doors/session.js -> identity ->
// core/identity/firebase-adapters.js -> the revokeSessions call), with a stand-in for Firebase Auth. Taps the real Account sheet at 390 and 1440:
// "Sign out everywhere", then "Yes, sign out everywhere". Checks revokeSessions is called (once, before Firebase signs out), the tab is not
// taken for a sign-out from elsewhere, and the clears finish before the reload.
// NODE_PATH=$(npm root -g) bash tools/ci/lock.sh node tools/test/signout-everywhere.js
const srv = require('./srv'); const A = require('assert/strict');
(async () => {
  for (const width of [390, 1440]) {
    const r = await srv({ page: 'app/index.html?seed=0', viewport: { width, height: 900 }, wait: 1500 }), p = r.p;
    await p.evaluate(async () => {
      const { createSheets } = await import('/features/app-sheets.js'); const { createFirebaseAuth, createFirebaseFunctions } = await import('/core/identity/firebase-adapters.js');
      const { createIdentity } = await import('/core/identity/identity.js'); const session = await import('/doors/session.js');
      const log = []; window.__log = log; const listeners = new Set();
      const user = { uid: 'u1', email: 'sam@example.test', emailVerified: true, getIdTokenResult: async () => ({ claims: {} }) }; const auth = { currentUser: user };
      const sdk = { onIdTokenChanged: (_, cb) => { listeners.add(cb); queueMicrotask(() => cb(auth.currentUser)); return () => listeners.delete(cb); },
        signOut: async () => { await Promise.resolve(); auth.currentUser = null; for (const cb of listeners) Promise.resolve().then(() => cb(null)); await Promise.resolve(); log.push('firebase signOut'); } };
      const functions = createFirebaseFunctions({ sdk: { httpsCallable: (_, name) => async () => { log.push('call ' + name); return { data: {} }; } }, functions: {} });
      const fa = createFirebaseAuth({ sdk, auth, revokeEverywhere: () => functions.call('revokeSessions', {}) });
      const handlers = []; const bus = { emit: (n, e) => handlers.forEach((h) => h(n, { data: e })), on: () => () => {} };
      const identity = createIdentity({ auth: fa, functions, store: { system: { watchDoc: (path, cb) => { queueMicrotask(() => cb({ displayName: 'Sam', color: 'blue' })); return () => {}; }, setProfile: async () => {} } }, bus });
      await identity.ready;
      const fakeWin = { document, location: { reload: () => log.push('RELOAD') } };
      // the door (doors/door.js): its session.changed rule and its signOut wrapper, as written there
      handlers.push((n, env) => { if (n === 'session.changed' && !(env.data && env.data.uid) && !fakeWin.__hubSigningOut) log.push('ENDED ELSEWHERE (wrong)'); });
      const doorSignOut = (o) => session.signOut({ win: fakeWin, writer: null, identity, kv: { keys: async () => [], del: async () => {} }, ls: null, setOwner: () => {}, clearCache: async () => { log.push('cache cleared'); },
        force: !!(o && o.force === true), everywhere: !!(o && o.everywhere === true), showSignIn: async () => { log.push('sign-in screen'); } });
      const store = { get: async () => null, me: () => 'u1' };
      const sheets = createSheets({ root: document.body, account: identity, people: null, owned: () => true, style: {}, refresh: () => {}, today: () => '2026-12-26', hub: async () => ({ store, now: () => Date.now() }), router: { go() {} }, act() {}, render: async () => {}, signOut: doorSignOut, notify: () => {}, nameOf: () => '', win: fakeWin });
      window.__open = () => sheets.setting('account');
    });
    const tap = async (sel) => { await p.waitForSelector(sel, { timeout: 8000 }); await p.click(sel); };
    await p.evaluate(() => window.__open());
    await tap('[role=dialog] [data-act="acc.everywhere"]'); await tap('[role=dialog] [data-act="acc.everywhere.yes"]');
    await p.waitForFunction(() => window.__log.includes('RELOAD'), null, { timeout: 8000 });
    const log = await p.evaluate(() => window.__log);
    A.equal(log.filter((x) => x === 'call revokeSessions').length, 1, JSON.stringify(log));
    A.ok(log.indexOf('call revokeSessions') < log.indexOf('firebase signOut'), 'revoked on the server before this device signs out');
    A.ok(!log.includes('ENDED ELSEWHERE (wrong)'), 'not taken for a sign-out from elsewhere');
    A.deepEqual(log.slice(-3), ['cache cleared', 'sign-in screen', 'RELOAD'], JSON.stringify(log));
    A.deepEqual(r.errs, [], 'no page errors');
    console.log(`PASS Sign out everywhere through the shell ctx at ${width}`, JSON.stringify(log)); await r.b.close();
  }
})().catch((e) => { console.log('FAIL', e.message.split('\n').slice(0, 6).join(' | ')); process.exit(1); });
