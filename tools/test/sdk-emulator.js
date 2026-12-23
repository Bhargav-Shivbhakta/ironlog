#!/usr/bin/env node
// The pinned Firebase SDK on the Auth + Firestore emulators (launch audit B7): before a new pin (doors/sdk-pins.js, vendor/firebase/<v>/)
// goes to main, check in a real browser that the vendored files load (SHA-384 as the doors check them), sign-up, sign-out, sign-in, a
// Firestore write and read, and the release tools' web SDK in Node (tools/release, compat API as migrate-app.js uses it) do the same.
//   node tools/test/sdk-emulator.js       starts the emulators itself (firebase-tools and Java needed: GitHub's runner has both)
//   node tools/ci/submit.js --name sdk --cmd "npm ci --prefix tools/release --ignore-scripts && node tools/test/sdk-emulator.js"
// Exit 0 when every check passes. Open rules (any signed-in user) on a throwaway demo project: this checks the SDK, not our rules.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'); const { spawnSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../..');
const pin = () => /export const SDK_VERSION = '([\d.]+)'/.exec(fs.readFileSync(path.join(ROOT, 'doors/sdk-pins.js'), 'utf8'))[1];

if (!process.env.FIRESTORE_EMULATOR_HOST) {            // outer run: start the emulators around this same file
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdk-emu-'));
  fs.writeFileSync(path.join(dir, 'open.rules'), "rules_version = '2';\nservice cloud.firestore { match /databases/{db}/documents { match /{doc=**} { allow read, write: if request.auth != null; } } }\n");
  fs.writeFileSync(path.join(dir, 'firebase.json'), JSON.stringify({ firestore: { rules: 'open.rules' }, emulators: { auth: { host: '127.0.0.1', port: 9099 }, firestore: { host: '127.0.0.1', port: 8080 }, ui: { enabled: false } } }));
  const r = spawnSync('firebase', ['emulators:exec', '--config', path.join(dir, 'firebase.json'), '--only', 'auth,firestore', '--project', 'demo-sdk', `node ${JSON.stringify(__filename)}`], { stdio: 'inherit', cwd: ROOT });
  process.exit(r.status == null ? 1 : r.status);
}

let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const PAGE = (v) => `<!doctype html><meta charset="utf-8"><title>sdk</title><script type="module">
import { SDK_HASHES, verifyFile } from '/doors/sdk-pins.js';
const base = '/vendor/firebase/${v}/', out = {};
try {
  for (const f of ['firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js', 'firebase-functions.js', 'firebase-app-check.js']) await verifyFile(base, f);
  out.hashes = Object.keys(SDK_HASHES).length;
  const A = await import(base + 'firebase-app.js'), U = await import(base + 'firebase-auth.js'), F = await import(base + 'firebase-firestore.js');
  await import(base + 'firebase-functions.js'); await import(base + 'firebase-app-check.js');
  out.version = A.SDK_VERSION;
  const app = A.initializeApp({ apiKey: 'demo-key', projectId: 'demo-sdk', authDomain: 'demo-sdk.firebaseapp.com', appId: '1:1:web:1' });
  const auth = U.getAuth(app); U.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = F.getFirestore(app); F.connectFirestoreEmulator(db, '127.0.0.1', 8080);
  const email = 'sdk-' + Date.now() + '@example.test';
  const c = await U.createUserWithEmailAndPassword(auth, email, 'made-up-pass-123'); out.signup = !!c.user.uid;
  await U.signOut(auth); out.signedOut = auth.currentUser === null;
  const s = await U.signInWithEmailAndPassword(auth, email, 'made-up-pass-123'); out.signin = s.user.uid === c.user.uid;
  const ref = F.doc(db, 'users/' + s.user.uid + '/todo/t1');
  await F.setDoc(ref, { title: 'made-up task', n: 1 }); const got = await F.getDoc(ref); out.read = got.exists() && got.data().title === 'made-up task';
  await U.signOut(auth); let refused = false; try { await F.getDoc(F.doc(db, 'users/x/todo/t1')); } catch (e) { refused = /permission/i.test(e.code + e.message); } out.rulesApply = refused;
} catch (e) { out.error = String(e && (e.code || '') + ' ' + (e.message || e)); }
window.__sdk = out;
</script>`;

(async () => {
  const v = pin();
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/__sdk.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(PAGE(v)); }
    const f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const port = srv.address().port;
  // 1. the browser: the vendored files of the pin
  try {
    const { chromium } = require('playwright'); const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://127.0.0.1:${port}/__sdk.html`); await p.waitForFunction(() => window.__sdk, null, { timeout: 60000 });
    const o = await p.evaluate(() => window.__sdk); await b.close();
    ok(!o.error, 'browser: no error' + (o.error ? ' (' + o.error + ')' : ''));
    ok(o.hashes === 5 && o.version === v, `browser: the five vendored files match their SHA-384 and report SDK ${o.version} (pin ${v})`);
    ok(o.signup && o.signedOut && o.signin, 'browser: sign-up, sign-out and sign-in with email and password on the Auth emulator');
    ok(o.read, 'browser: a Firestore write and read back as the signed-in user'); ok(o.rulesApply, 'browser: signed out, the same read is refused (rules apply)');
    ok(!errs.length, 'browser: no page errors ' + errs.slice(0, 2).join(' / '));
  } catch (e) { ok(false, 'browser run: ' + e.message); }
  srv.close();
  // 2. Node: the release tools' web SDK (tools/release/node_modules, compat API like migrate-app.js)
  try {
    const need = (m) => require(require.resolve(m, { paths: [path.join(ROOT, 'tools/release')] }));
    const firebase = need('firebase/compat/app'); need('firebase/compat/auth'); need('firebase/compat/firestore');
    const app = firebase.initializeApp({ apiKey: 'demo-key', projectId: 'demo-sdk', appId: '1:1:web:2' }, 'node-' + Date.now());
    app.auth().useEmulator('http://127.0.0.1:9099'); app.firestore().useEmulator('127.0.0.1', 8080);
    const email = 'node-' + Date.now() + '@example.test';
    const c = await app.auth().createUserWithEmailAndPassword(email, 'made-up-pass-123'); await app.auth().signOut();
    const s = await app.auth().signInWithEmailAndPassword(email, 'made-up-pass-123');
    await app.firestore().doc(`users/${s.user.uid}/todo/t1`).set({ title: 'made-up' }); const got = await app.firestore().doc(`users/${s.user.uid}/todo/t1`).get();
    ok(c.user.uid === s.user.uid && got.exists && got.data().title === 'made-up', `node: release tools SDK ${firebase.SDK_VERSION} signs in and reads its write on the emulators`);
    await app.delete();
  } catch (e) { ok(false, 'node (tools/release): ' + e.message); }
  console.log(fails ? `SDK EMULATOR: ${fails} FAIL` : 'SDK EMULATOR: ALL PASS'); process.exit(fails ? 1 : 0);
})();
