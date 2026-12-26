#!/usr/bin/env node
// Release hardening 2026-12-26, on the Auth + Firestore + Storage emulators with the REAL production wiring (functions/runtime/ctx.js build()
// -> firebase-admin). Made-up accounts only. Three phases, each its own `firebase emulators:exec` (README: tools/release/emulator/README.md):
//   --phase backup    seeds a small database and writes its counts (restore-drill countAll) to $RESTORE_COUNTS; run with --export-on-exit
//   --phase restore   started with --import of that export: the counts must match (restore-drill compare), then restore-copy puts one damaged
//                     person's tree back from a scratch database, and account deletion is run end to end
//   --phase all       restore-copy + deletion only (no export/import)
'use strict';
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../../..'), F = path.join(ROOT, 'functions');
const need = (m) => require(require.resolve(m, { paths: [F] }));
process.env.GCLOUD_PROJECT = process.env.GCLOUD_PROJECT || 'demo-hub';
process.env.FIREBASE_CONFIG = JSON.stringify({ projectId: process.env.GCLOUD_PROJECT, storageBucket: process.env.GCLOUD_PROJECT + '.appspot.com' });
const phase = (process.argv[process.argv.indexOf('--phase') + 1]) || 'all';
const COUNTS = process.env.RESTORE_COUNTS || '/tmp/hard-restore-counts.json';
let fails = 0; const ok = (c, m, d) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || d === undefined ? '' : ' | ' + JSON.stringify(d))); if (!c) fails++; };

const { build } = require(path.join(F, 'runtime/ctx'));
const { countAll } = require(path.join(F, 'ops/backup'));
const drill = require(path.join(ROOT, 'tools/release/restore-drill'));
const copy = require(path.join(ROOT, 'tools/release/restore-copy'));
const del = require(path.join(F, 'data-rights/deletion'));
const { sha256 } = require(path.join(F, 'lib/crypto'));

async function seedSmall(db) {
  for (const u of ['u1', 'u2']) {
    await db.doc(`users/${u}`).set({ displayName: 'Person ' + u, householdId: '' });
    for (let i = 0; i < 3; i++) await db.doc(`users/${u}/todo/t${i}`).set({ title: 'made-up ' + i, deleted: false, v: 1, at: new Date(Date.UTC(2026, 11, i + 1)) });
    await db.doc(`users/${u}/diet/days/items/d1`).set({ kcal: 100, deleted: false });          // under a parent with no fields
  }
  await db.doc('households/h1').set({ createdBy: 'u1' }); await db.doc('households/h1/members/u1').set({});
}

async function backupPhase(ctx) {
  await seedSmall(ctx.db); const counts = await countAll(ctx.db); fs.writeFileSync(COUNTS, JSON.stringify(counts));
  ok(counts.top.users === 2 && counts.groups.todo === 6, 'backup: seeded and counted', counts);
}

async function restoreFromExport(ctx) {
  const recorded = JSON.parse(fs.readFileSync(COUNTS, 'utf8')); const restored = await countAll(ctx.db);
  const out = drill.compare(recorded, restored); console.log(drill.table(out.rows));
  ok(out.pass, 'restore: the imported export has the recorded counts (restore-drill compare: DRILL PASS)');
  ok(!!(await ctx.db.doc('users/u1/diet/days/items/d1').get()).exists, 'restore: a document under a field-less parent came back');
}

async function copyBack(ctx, admin) {
  const live = ctx.db; let src; let how;
  try { src = admin.fs.getFirestore(admin.app, 'restore-e2e'); await src.doc('probe/x').set({ a: 1 }); await src.doc('probe/x').delete(); how = 'named database restore-e2e'; }
  catch (e) { const app2 = admin.initializeApp({ projectId: process.env.GCLOUD_PROJECT + '-scratch' }, 'scratch'); src = admin.fs.getFirestore(app2); how = 'second emulator project (named databases refused: ' + String(e.message).slice(0, 60) + ')'; }
  console.log('scratch copy: ' + how);
  // the "backup": u3's tree as it was
  const put = async (db) => { await db.doc('users/u3').set({ displayName: 'Person u3' }); for (let i = 0; i < 4; i++) await db.doc(`users/u3/notes/n${i}`).set({ text: 'note ' + i, v: 1 }); await db.doc('users/u3/diet/days/items/d1').set({ kcal: 5 }); };
  await put(src); await put(live); await live.doc('users/u4').set({ displayName: 'Person u4' });
  // the damage: two documents lost (one under a field-less parent), one changed; one written after the backup
  await live.doc('users/u3/notes/n1').delete(); await live.doc('users/u3/diet/days/items/d1').delete(); await live.doc('users/u3/notes/n2').set({ text: 'broken', v: 9 }); await live.doc('users/u3/notes/n9').set({ text: 'new since the backup' });
  const p1 = await copy.plan(src, live, 'users/u3');
  ok(p1.backup === 6 && p1.missing.length === 2 && p1.different.length === 1 && p1.same === 3 && p1.liveOnly === 1, 'copy-back dry run counts: 2 missing, 1 different, 3 same, 1 only in live', { b: p1.backup, m: p1.missing.length, d: p1.different.length, s: p1.same, l: p1.liveOnly });
  const r1 = await copy.apply(live, p1); ok(r1.created === 2 && r1.replaced === 0, 'mode missing: the 2 lost documents are created, the changed one is left', r1);
  const p2 = await copy.plan(src, live, 'users/u3'); ok(p2.missing.length === 0 && p2.different.length === 1, 'after mode missing: nothing missing, 1 still different');
  const r2 = await copy.apply(live, p2, { mode: 'overwrite' }); ok(r2.replaced === 1, 'mode overwrite: the changed document is put back', r2);
  const p3 = await copy.plan(src, live, 'users/u3'); ok(p3.missing.length + p3.different.length === 0 && p3.same === 6, 'CHECK PASS: live holds every document of the backup under users/u3');
  ok((await live.doc('users/u3/notes/n9').get()).exists && (await live.doc('users/u4').get()).exists, 'a document written after the backup, and another person, are left alone');
  ok(!(await src.doc('users/u3/notes/n9').get()).exists, 'the scratch copy was never written');
  // a document that appears between the plan and the copy is kept, not replaced
  await live.doc('users/u3/notes/n1').delete(); const p4 = await copy.plan(src, live, 'users/u3'); await live.doc('users/u3/notes/n1').set({ text: 'typed meanwhile' });
  const r4 = await copy.apply(live, p4); ok(r4.skipped === 1 && (await live.doc('users/u3/notes/n1').get()).data().text === 'typed meanwhile', 'a document that appeared meanwhile is kept (create-only)', r4);
  // K-10 H3: a document edited after the backup (later updatedAt) is never replaced, nor one edited after the dry run
  await src.doc('users/u5/notes/a').set({ t: 'old', updatedAt: 1000 }); await live.doc('users/u5/notes/a').set({ t: 'NEWER', updatedAt: 9000 });
  await src.doc('users/u5/notes/b').set({ t: 'good', updatedAt: admin.fs.Timestamp.fromMillis(5000) }); await live.doc('users/u5/notes/b').set({ t: 'broken', updatedAt: admin.fs.Timestamp.fromMillis(4000) });
  await src.doc('users/u5/notes/c').set({ t: 'good c' }); await live.doc('users/u5/notes/c').set({ t: 'broken c' });
  const p5 = await copy.plan(src, live, 'users/u5'); await live.doc('users/u5/notes/c').set({ t: 'typed after the dry run' });
  const r5 = await copy.apply(live, p5, { mode: 'overwrite' });
  ok(p5.newer.length === 1 && r5.replaced === 1 && r5.changed === 1 && (await live.doc('users/u5/notes/a').get()).data().t === 'NEWER' && (await live.doc('users/u5/notes/b').get()).data().t === 'good' && (await live.doc('users/u5/notes/c').get()).data().t === 'typed after the dry run',
    'overwrite: newer (number or Timestamp updatedAt) and changed-since-the-dry-run documents are kept; only the older broken one is put back', { newer: p5.newer.length, ...r5 });
  let refused = null; try { await copy.plan(src, live, '../users'); } catch (e) { refused = e.message; } ok(/--path/.test(String(refused)), 'a strange path is refused');
}

async function deletion(ctx, admin) {
  const auth = admin.auth.getAuth(); const db = ctx.db; const bucket = admin.st.getStorage().bucket(); const queued = []; ctx.tasks = { enqueue: async (t) => { queued.push(t); } };
  const nowS = () => Math.floor(Date.now() / 1000) + 2;
  const req = (uid, data, age = 60) => ({ app: { appId: '1:1:web:1' }, auth: { uid, token: { uid, iat: nowS(), auth_time: nowS() - 2 - age, email_verified: false, firebase: { sign_in_provider: 'password' } } }, data });
  const EMAIL = 'Delete.Me@Example.test';
  const a = (await auth.createUser({ email: EMAIL, password: 'x-' + require('crypto').randomUUID() })).uid;
  const b = (await auth.createUser({ email: 'partner@example.test', password: 'x-' + require('crypto').randomUUID() })).uid;
  // A in a household with B (B stays), plus every server-side kind of record
  await db.doc(`users/${a}`).set({ displayName: 'A', householdId: 'hA' }); await db.doc(`users/${b}`).set({ displayName: 'B', householdId: 'hA' });
  await db.doc('households/hA').set({ createdBy: b }); await db.doc(`households/hA/members/${a}`).set({}); await db.doc(`households/hA/members/${b}`).set({});
  await db.doc(`users/${a}/todo/t1`).set({ title: 'x' }); await db.doc(`users/${a}/diet/days/items/d1`).set({ kcal: 1 }); await db.doc(`users/${b}/todo/t1`).set({ title: 'keep' });
  for (const c of del.BY_UID) { await db.doc(`${c}/a-${c}`).set({ uid: a }); await db.doc(`${c}/b-${c}`).set({ uid: b }); }
  for (const c of del.BY_DOC) { await db.doc(`${c}/${a}`).set({ x: 1 }); await db.doc(`${c}/${b}`).set({ x: 1 }); }
  await db.doc('invites/ia').set({ createdBy: a, type: 'household' }); await db.doc('invites/iu').set({ createdBy: b, usedBy: a, type: 'household' });
  // a household A left earlier (K-10 H5): its files stay for that household until A's account goes
  await db.doc(`users/${a}`).set({ displayName: 'A', householdId: 'hOld' }); await db.doc('households/hOld').set({ createdBy: 'someone' }); await db.doc(`households/hOld/members/${a}`).set({}); await db.doc('households/hOld/members/someone').set({});
  await require(path.join(F, 'sharing/household')).detach(ctx, a);
  await bucket.file(`households/hOld/files/${a}/old.txt`).save('made-up', { resumable: false }); await bucket.file('households/hOld/files/someone/theirs.txt').save('made-up', { resumable: false });
  await db.doc(`users/${a}`).set({ displayName: 'A', householdId: 'hA' }, { merge: true }); await db.doc('groceryKrogerStates/ka').set({ uid: a });
  await db.doc(`idem/ai_${a}_abc`).set({ state: 'done', result: { text: 'an AI answer' } }); await db.doc(`idem/ai_${b}_abc`).set({ state: 'done' });
  await db.doc(`waitlist/${sha256(EMAIL.toLowerCase())}`).set({ email: EMAIL.toLowerCase() }); await db.doc(`waitlist/${sha256('other@example.test')}`).set({ email: 'other@example.test' });
  await db.doc('community/owners/items/rA').set({ uid: a, kind: 'routines' }); await db.doc('community/routines/items/rA').set({ by: 'A', state: 'live' });
  for (const f of [`users/${a}/files/x.txt`, `exports/${a}/e.json`, `skinPhotos/${a}/s.bin`, `households/hA/files/${a}/n.txt`, `households/hA/files/${b}/keep.txt`]) await bucket.file(f).save('made-up', { resumable: false });

  const r = await del.requestDeletion(ctx, req(a, { immediate: true })); const run = await del.runDeletion(ctx, { uid: a, runAt: r.runAt });
  ok(run.done === true, 'deletion: the immediate run finishes', run);
  const userLeft = (await db.doc(`users/${a}`).listCollections()).length + ((await db.doc(`users/${a}`).get()).exists ? 1 : 0); ok(userLeft === 0, 'deletion: users/<uid> and every subcollection are gone');
  const leftover = [];
  for (const c of del.BY_UID) if ((await db.doc(`${c}/a-${c}`).get()).exists) leftover.push(c);
  for (const c of del.BY_DOC) if ((await db.doc(`${c}/${a}`).get()).exists) leftover.push(c);
  for (const p of ['invites/ia', 'invites/iu', 'groceryKrogerStates/ka', `idem/ai_${a}_abc`, `waitlist/${sha256(EMAIL.toLowerCase())}`, 'community/owners/items/rA', 'community/routines/items/rA', `households/hA/members/${a}`]) if ((await db.doc(p).get()).exists) leftover.push(p.replace(a, '<uid>'));
  ok(!leftover.length, 'deletion: nothing of the person is left in Firestore (server records, invites, Kroger state, stored AI answers, waitlist address, community, membership)', leftover);
  const kept = [];
  for (const p of [`users/${b}/todo/t1`, `households/hA/members/${b}`, `idem/ai_${b}_abc`, `waitlist/${sha256('other@example.test')}`, ...del.BY_UID.map((c) => `${c}/b-${c}`), ...del.BY_DOC.map((c) => `${c}/${b}`)]) if (!(await db.doc(p).get()).exists) kept.push(p.replace(b, '<partner>'));
  ok(!kept.length, 'deletion: the partner and other people keep everything', kept);
  const files = []; for (const pre of [`users/${a}/`, `exports/${a}/`, `skinPhotos/${a}/`, `households/hA/files/${a}/`]) files.push(...(await bucket.getFiles({ prefix: pre }))[0].map((f) => f.name.replace(a, '<uid>')));
  ok(!files.length, 'deletion: Storage users/, exports/, skinPhotos/ and the household folder of the person are empty', files);
  ok((await bucket.getFiles({ prefix: `households/hA/files/${b}/` }))[0].length === 1, 'deletion: the partner\'s household files stay');
  ok((await bucket.getFiles({ prefix: `households/hOld/files/${a}/` }))[0].length === 0 && (await bucket.getFiles({ prefix: 'households/hOld/files/someone/' }))[0].length === 1, 'deletion: files in a household the person left earlier go; that household\'s other files stay');
  let gone = false; try { await auth.getUser(a); } catch (e) { gone = e.code === 'auth/user-not-found'; } ok(gone, 'deletion: the Auth user is gone');
  const tomb = (await db.doc(`deletions/${a}`).get()).data() || {}; ok(tomb.status === 'done' && Object.keys(tomb).every((k) => ['status', 'doneAt', 'expireAt'].includes(k)), 'deletion: the tombstone holds no personal data', Object.keys(tomb));
}

(async () => {
  const ctx = build({ secrets: {}, region: 'us-central1' });
  const admin = { app: need('firebase-admin/app').getApp(), initializeApp: need('firebase-admin/app').initializeApp, fs: need('firebase-admin/firestore'), auth: need('firebase-admin/auth'), st: need('firebase-admin/storage') };
  try {
    if (phase === 'backup') await backupPhase(ctx);
    else { if (phase === 'restore') await restoreFromExport(ctx); await copyBack(ctx, admin); if (process.env.FIREBASE_AUTH_EMULATOR_HOST) await deletion(ctx, admin); else console.log('SKIP deletion: no Auth emulator in this run'); }
  } catch (e) { ok(false, 'threw: ' + (e.code || '') + ' ' + e.message + ' ' + String(e.stack || '').split('\n')[1]); }
  console.log(fails ? `E2E (${phase}): ${fails} FAIL` : `E2E (${phase}): ALL PASS`); process.exit(fails ? 1 : 0);
})();
