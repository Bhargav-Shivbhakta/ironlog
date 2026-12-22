#!/usr/bin/env node
'use strict';
// The CEO's release commands end to end, on the Auth + Firestore emulators with the REAL firestore.rules (run by
// `firebase emulators:exec --only auth,firestore --project demo-hub-e2e "node tools/release/e2e-emulator.js && node tools/release/door-probe.js"`, see docs/RELEASE.md
// "How this was tested"). Made-up accounts and data only. Steps: two accounts, the old tree seeded under the first; owner-setup dry run
// (writes nothing) then --apply; for every ready app migrate-app dry run (writes nothing), --run, --verify; the old tree is unchanged;
// an app without a converter is refused. Then the same with `--admin` (Admin SDK, no passwords; the release workflow) for a second pair of
// made-up owners: every app's dry run, COPY (--confirm), verify, second dry run, the old tree unchanged, and every copied record equal to
// what the signed-in copy (through the real rules) wrote for the first pair.
const { spawnSync } = require('child_process');
const path = require('path');
const assert = require('assert');
if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) { console.error('run inside firebase emulators:exec (auth, firestore)'); process.exit(2); }
const ROOT = path.join(__dirname, '..', '..'), FN = path.join(ROOT, 'functions'), PROJECT = 'demo-hub-e2e';
process.env.GOOGLE_CLOUD_PROJECT = process.env.GCLOUD_PROJECT = PROJECT;
const need = (m) => require(require.resolve(m, { paths: [FN] }));
const admin = need('firebase-admin/app'); admin.initializeApp({ projectId: PROJECT });
const db = need('firebase-admin/firestore').getFirestore(), auth = need('firebase-admin/auth').getAuth();
const { APPS } = require('./apps');
const { canon, plain } = require('./migrate-core');
const { releaseSample } = require('../../test/migration/release-sample');

const PEOPLE = { alex: { email: 'alex@example.test', pw: 'example-pw-alex' }, sam: { email: 'sam@example.test', pw: 'example-pw-sam' } };
const ADMIN_PEOPLE = { carl: { email: 'carl@example.test', pw: 'example-pw-carl' }, dana: { email: 'dana@example.test', pw: 'example-pw-dana' } };
const results = []; const ok = (c, m) => { results.push([c, m]); console.log((c ? 'PASS ' : 'FAIL ') + m); };
function cli(script, args, stdin) {
  const r = spawnSync(process.execPath, [path.join(__dirname, script), ...args], { input: stdin, encoding: 'utf8', env: process.env, timeout: 180000 });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}
// every NEW record of one pair (personal kinds of both owners and their household), uids and the household id replaced by placeholders
// and the server times dropped, so two pairs' copies can be compared record by record
const OLD_COLS = /^(apps|profiles|[a-z]+-profiles|todo-shared|budget-shared|shares|members|people)$/;
const T0 = new Date().toISOString();                     // a copy stamps migratedTime with the run's own time where the old record had none
async function newRecords(pair) {
  pair = { ...pair }; (await db.collection(`households/${pair.hid}/people`).get()).forEach((d) => { pair['person:' + d.data().name] = d.id; });
  const out = {}, swap = (t) => Object.entries(pair).reduce((a, [k, v]) => a.split(v).join('<' + k + '>'), t);
  const roots = [`users/${pair.owner}`, `users/${pair.partner}`, `households/${pair.hid}`];
  for (const r of roots) for (const col of await db.doc(r).listCollections()) {
    if (OLD_COLS.test(col.id)) continue;
    for (const d of (await col.get()).docs) { const v = d.data(); if (!v.migratedFrom) continue; delete v.createdAt; delete v.updatedAt; if (String(v.migratedTime) >= T0) delete v.migratedTime; out[swap(d.ref.path)] = swap(canon(plain(v))).replace(/"mig_[0-9a-f]{16}"/g, '"<id derived from the uid>"'); }      // e.g. Water sips: hashed from a path that holds the uid
  }
  return out;
}
async function oldTree(uid) {
  const out = []; for (const p of Object.keys(releaseSample()).sort()) { const s = await db.doc(`users/${uid}/${p}`).get(); out.push(p + '=' + JSON.stringify(s.data())); } return out.join('\n');
}
// sum of the "To copy" column of the dry-run table (| Kind | Space | To copy | Already | ...)
const toCopy = (out) => out.split('\n').map((l) => l.split('|').map((c) => c.trim())).filter((c) => c.length >= 10 && /^\d+$/.test(c[3])).reduce((n, c) => n + Number(c[3]), 0);
const count = async (col) => (await db.collection(col).get()).size;

(async () => {
  const uid = {}; for (const n of Object.keys(PEOPLE)) uid[n] = (await auth.createUser({ email: PEOPLE[n].email, password: PEOPLE[n].pw, displayName: n })).uid;
  for (const [p, v] of Object.entries(releaseSample())) await db.doc(`users/${uid.alex}/${p}`).set(v);
  const before = await oldTree(uid.alex);
  const people = `alex=${uid.alex},sam=${uid.sam}`, login = (...ns) => ns.map((n) => PEOPLE[n].email + '\n' + PEOPLE[n].pw + '\n').join('');

  // owner setup
  let r = cli('owner-setup.js', ['--owner', uid.alex, '--partner', uid.sam, '--person', 'Jo', '--project', PROJECT, '--mark-verified'], '');
  ok(r.code === 0 && /DRY RUN/.test(r.out), 'owner-setup dry run');
  ok(!(await db.doc(`users/${uid.alex}`).get()).exists, 'owner-setup dry run wrote nothing');
  await auth.setCustomUserClaims(uid.alex, { admin: true });                       // a claim set by hand earlier must survive (review L2)
  r = cli('owner-setup.js', ['--owner', uid.alex, '--partner', uid.sam, '--person', 'Jo', '--project', PROJECT, '--mark-verified', '--apply'], 'no\n');
  ok(r.code === 1 && !(await auth.getUser(uid.alex)).emailVerified && !(await db.doc(`users/${uid.alex}`).get()).exists, 'owner-setup: without APPLY nothing is written and no email is marked verified (review L1)');
  r = cli('owner-setup.js', ['--owner', uid.alex, '--partner', uid.sam, '--person', 'Jo', '--project', PROJECT, '--mark-verified', '--apply'], 'APPLY\n');
  ok(r.code === 0 && /OWNER SETUP COMPLETE/.test(r.out), 'owner-setup --apply' + (r.code ? '\n' + r.out : ''));
  const ca = (await auth.getUser(uid.alex)).customClaims || {};
  ok(ca.admin === true && ca.ent && ca.ent.h > 0 && (await auth.getUser(uid.sam)).emailVerified, 'after APPLY: emails verified, plan claim written, the other claim kept');
  const hid = (await db.doc(`users/${uid.alex}`).get()).data().householdId;
  ok(hid && (await db.doc(`users/${uid.sam}`).get()).data().householdId === hid, 'both owners in one household');
  ok((await count(`households/${hid}/people`)) === 1, 'the person without a login added once');
  r = cli('owner-setup.js', ['--owner', uid.alex, '--partner', uid.sam, '--person', 'Jo', '--project', PROJECT, '--apply'], 'APPLY\n');
  ok(r.code === 0 && (await count(`households/${hid}/people`)) === 1, 'owner-setup again: nothing new');
  const emu = ['--people', people, '--emulator', process.env.FIRESTORE_EMULATOR_HOST, '--project', PROJECT];

  // per app
  for (const app of Object.keys(APPS)) {
    r = cli('migrate-app.js', [app, ...emu], login('alex'));
    ok(r.code === 0 && /DRY RUN/.test(r.out), `${app}: dry run` + (r.code ? '\n' + r.out : ''));
    r = cli('migrate-app.js', [app, ...emu, '--run'], login('alex', 'sam') + 'COPY\n');
    ok(r.code === 1 && /gaps/.test(r.out), `${app}: --run without --accept-gaps stops`);
    r = cli('migrate-app.js', [app, ...emu, '--run', '--accept-gaps'], login('alex', 'sam') + 'COPY\n');
    ok(r.code === 0 && /VERIFY PASS/.test(r.out), `${app}: --run copies and verifies` + (r.code ? '\n' + r.out.slice(-1500) : ''));
    r = cli('migrate-app.js', [app, ...emu, '--verify'], login('alex', 'sam'));
    ok(r.code === 0 && /VERIFY PASS/.test(r.out) && (!APPS[app].view || /\| App view: /.test(r.out)), `${app}: --verify again` + (APPS[app].view ? ' (incl. what the app shows, through its own read code: ' + (r.out.match(/\| App view: /g) || []).length + ' checks)' : ''));
    r = cli('migrate-app.js', [app, ...emu], login('alex'));
    ok(r.code === 0 && toCopy(r.out) === 0 && /\| \d+ \| [1-9]/.test(r.out), `${app}: a second dry run has nothing left to copy (all "already copied")`);
  }
  ok((await oldTree(uid.alex)) === before, 'the old tree is exactly as before');
  const notReady = Object.keys(require('./apps').NOT_READY)[0] || 'nosuchapp';           // every app has a copier now: an unknown one is refused the same way
  r = cli('migrate-app.js', [notReady, ...emu], login('alex')); ok(r.code === 2 && /not ready|unknown app/.test(r.out), 'an app without a converter is refused before sign-in (' + notReady + ')');
  r = cli('migrate-app.js', ['schedule', ...emu], login('sam')); ok(r.code === 2 && /different account/.test(r.out), 'signing in as the wrong person stops');

  // ---- the same release with --admin (no passwords), for a second made-up pair ----
  const au = {}; for (const n of Object.keys(ADMIN_PEOPLE)) au[n] = (await auth.createUser({ email: ADMIN_PEOPLE[n].email, password: ADMIN_PEOPLE[n].pw, displayName: n })).uid;
  for (const [p, v] of Object.entries(releaseSample())) await db.doc(`users/${au.carl}/${p}`).set(v);
  const beforeA = await oldTree(au.carl);
  r = cli('migrate-app.js', ['todo', '--admin', '--people', `alex=${au.carl},sam=${au.dana}`, '--project', PROJECT], '');
  ok(r.code === 2 && /owner-setup/.test(r.out), '--admin before the owner setup: refused (no household)');
  r = cli('owner-setup.js', ['--owner', au.carl, '--partner', au.dana, '--person', 'Jo', '--project', PROJECT, '--mark-verified', '--apply'], 'APPLY\n');
  ok(r.code === 0 && /OWNER SETUP COMPLETE/.test(r.out), '--admin pair: owner-setup --apply');
  const hidA = (await db.doc(`users/${au.carl}`).get()).data().householdId;
  const adm = ['--admin', '--people', `alex=${au.carl},sam=${au.dana}`, '--project', PROJECT];
  const stranger = (await auth.createUser({ email: 'kim@example.test', password: 'example-pw-kim' })).uid;
  r = cli('migrate-app.js', ['todo', '--admin', '--people', `alex=${au.carl},kim=${stranger}`, '--project', PROJECT], '');
  ok(r.code === 2 && /not in the owners' household: kim/.test(r.out), '--admin: an account outside the household is refused before anything is read');
  for (const app of Object.keys(APPS)) {
    const zone = app === 'clock' ? ['--zone', Intl.DateTimeFormat().resolvedOptions().timeZone] : [];
    const n0 = Object.keys(await newRecords({ owner: au.carl, partner: au.dana, hid: hidA })).length;
    r = cli('migrate-app.js', [app, ...adm, ...zone], '');
    ok(r.code === 0 && /DRY RUN/.test(r.out) && Object.keys(await newRecords({ owner: au.carl, partner: au.dana, hid: hidA })).length === n0, `${app} --admin: dry run, nothing written` + (r.code ? '\n' + r.out.slice(-1500) : ''));
    r = cli('migrate-app.js', [app, ...adm, ...zone, '--run', '--confirm', 'COPY'], '');
    ok(r.code === 1 && /gaps/.test(r.out), `${app} --admin: --run without --accept-gaps stops`);
    r = cli('migrate-app.js', [app, ...adm, ...zone, '--run', '--accept-gaps', '--confirm', 'COPY'], '');
    ok(r.code === 0 && /COPY \(--confirm\)/.test(r.out) && /VERIFY PASS/.test(r.out), `${app} --admin: COPY (no prompt) copies and verifies` + (r.code ? '\n' + r.out.slice(-1500) : ''));
    r = cli('migrate-app.js', [app, ...adm, ...zone, '--verify'], '');
    ok(r.code === 0 && /VERIFY PASS/.test(r.out), `${app} --admin: --verify again (field check included)`);
    r = cli('migrate-app.js', [app, ...adm, ...zone], '');
    ok(r.code === 0 && toCopy(r.out) === 0, `${app} --admin: a second dry run has nothing left to copy`);
  }
  ok((await oldTree(au.carl)) === beforeA, '--admin: the old tree is exactly as before');
  const webSet = await newRecords({ owner: uid.alex, partner: uid.sam, hid }), adminSet = await newRecords({ owner: au.carl, partner: au.dana, hid: hidA });
  const differ = Object.keys({ ...webSet, ...adminSet }).filter((k) => webSet[k] !== adminSet[k]);
  // made-up data only: the first differing record's fields are printed to find the cause
  const fieldsDiffer = (k) => { if (!webSet[k] || !adminSet[k]) return webSet[k] ? 'only in the signed-in copy' : 'only in the admin copy'; const x = JSON.parse(webSet[k]), y = JSON.parse(adminSet[k]); return [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((f) => JSON.stringify(x[f]) !== JSON.stringify(y[f])).map((f) => f + ': ' + JSON.stringify(x[f]).slice(0, 80) + ' vs ' + JSON.stringify(y[f]).slice(0, 80)).join('; '); };
  ok(Object.keys(adminSet).length > 0 && differ.length === 0, `--admin wrote exactly the records the signed-in copy wrote through the rules (${Object.keys(adminSet).length} records` + (differ.length ? `; ${differ.length} differ, e.g. ${differ.slice(0, 3).map((k) => k + ' (' + fieldsDiffer(k) + ')').join(', ')}` : '') + ')');
  const fails = results.filter((x) => !x[0]).length;
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
void assert;
