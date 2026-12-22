#!/usr/bin/env node
'use strict';
// Copy ONE app's data from the old Home Hub paths into the new app, for the two owners and their household (docs/RELEASE.md step 4).
//   node tools/release/migrate-app.js <app> --people <name>=<uid>,<name>=<uid> [--old <name>]            dry run (default): counts only
//   node tools/release/migrate-app.js <app> --people ... --run [--accept-gaps]                          copy, then verify
//   node tools/release/migrate-app.js <app> --people ... --verify                                       compare old vs new again
// <name> = the old app's profile name (lower case), <uid> = that person's account in the NEW app. --old = whose login holds the old
// data (default: the first name). Apps: training, today, diet, chores, todo, schedule (tools/release/apps.js; others are refused).
// Runs AS THE SIGNED-IN OWNERS with the normal web SDK (asks each one's email and password here, keeps nothing): the security rules
// check every write, so it can only write the owners' own new records and their household's, never the old tree, never anything else.
// Copies, never moves, overwrites or deletes. Safe to run again: copied records are skipped. Prints counts and pass/fail only.
// --admin: the same copy with the Admin SDK (Application Default Credentials; the release workflow), no passwords. The limits the rules put
// on each owner are checked on every write instead (tools/release/migrate-admin.js). --confirm COPY answers the COPY question (no terminal).
const fs = require('fs'), path = require('path');
const core = require('./migrate-core');
const ROOT = path.join(__dirname, '..', '..');
const PROJECT = 'iron-log-bfc55';

function args(argv) {
  const o = { app: argv[0], run: false, verify: false, acceptGaps: false, admin: false, people: {} };
  if (!o.app || o.app.startsWith('--')) throw new Error('usage: node tools/release/migrate-app.js <app> --people <name>=<uid>,<name>=<uid> [--old <name>] [--run [--accept-gaps] | --verify]');
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i], v = () => argv[++i];
    if (a === '--people') for (const kv of String(v() || '').split(',').filter(Boolean)) { const [k, u] = kv.split('='); if (!k || !u) throw new Error('--people takes name=uid pairs'); o.people[k.trim().toLowerCase()] = u.trim(); }
    else if (a === '--old') o.old = String(v()).toLowerCase(); else if (a === '--run') o.run = true; else if (a === '--verify') o.verify = true;
    else if (a === '--accept-gaps') o.acceptGaps = true; else if (a === '--emulator') o.emulator = v(); else if (a === '--project') o.project = v(); else if (a === '--zone') o.zone = v();
    else if (a === '--admin') o.admin = true; else if (a === '--confirm') o.confirm = String(v() || '');
    else throw new Error('unknown option ' + a);
  }
  if (!Object.keys(o.people).length) throw new Error('--people is required (the old profile names and the new accounts)');
  o.old = o.old || Object.keys(o.people)[0]; if (!o.people[o.old]) throw new Error('--old must be one of the --people names');
  if (o.run && o.verify) throw new Error('--run already verifies; use one of them');
  if (o.confirm !== undefined && (o.confirm !== 'COPY' || !o.run)) throw new Error('--confirm takes the word COPY, with --run');
  if (o.admin && o.emulator) throw new Error('--admin reaches the emulator through FIRESTORE_EMULATOR_HOST, not --emulator');
  return o;
}
// the public web settings, read from the one config file (not run)
function webConfig() {
  const t = fs.readFileSync(path.join(ROOT, 'assets/firebase-config.js'), 'utf8'), body = /IRONLOG_FIREBASE\s*=\s*\{([\s\S]*?)\}/.exec(t)[1], c = {};
  for (const k of ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId']) { const m = new RegExp('\\b' + k + '\\s*:\\s*"([^"]+)"').exec(body); if (m) c[k] = m[1]; }
  return c;
}
// one line reader for the whole run (several readers on one piped stdin would lose lines)
let lines = null;
function nextLine() {
  if (!lines) { lines = { q: [], wait: [] }; const rl = require('readline').createInterface({ input: process.stdin, terminal: false }); rl.on('line', (l) => { const w = lines.wait.shift(); if (w) w(l); else lines.q.push(l); }); rl.on('close', () => { while (lines.wait.length) lines.wait.shift()(''); lines.closed = true; }); }
  return new Promise((res) => { if (lines.q.length) res(lines.q.shift()); else if (lines.closed) res(''); else lines.wait.push(res); });
}
function prompt(q, hidden) {
  const out = process.stdout, inp = process.stdin; out.write(q);
  if (!inp.isTTY) return nextLine().then((l) => { if (hidden) out.write('\n'); return String(l).trim(); });      // piped (tests): one shared reader
  if (!hidden) return new Promise((res) => { const rl = require('readline').createInterface({ input: inp, output: out, terminal: false }); rl.once('line', (l) => { rl.close(); res(l.trim()); }); });
  return new Promise((res) => {                                                                                    // a terminal: no echo
    let s = ''; inp.setRawMode(true); inp.resume(); inp.setEncoding('utf8');
    const on = (ch) => { for (const c of ch) { if (c === '\r' || c === '\n' || c === '\u0004') { inp.setRawMode(false); inp.pause(); inp.removeListener('data', on); out.write('\n'); return res(s); } if (c === '\u0003') process.exit(130); if (c === '\u007f') s = s.slice(0, -1); else s += c; } };
    inp.on('data', on);
  });
}
async function signIn(firebase, cfg, o, name) {
  const app = firebase.initializeApp(cfg, 'migrate-' + name), auth = app.auth(), db = app.firestore();
  if (o.emulator) { const [h, p] = o.emulator.split(':'); db.useEmulator(h, +p); auth.useEmulator('http://' + h + ':9099'); }
  db.settings({ ignoreUndefinedProperties: true, merge: true });
  const email = await prompt(`Email for ${name} (new app account): `), pass = await prompt('Password (not shown, not kept): ', true);
  const u = (await auth.signInWithEmailAndPassword(email, pass)).user;
  if (u.uid !== o.people[name]) throw new Error(`signed in as a different account than --people ${name}=… : stop`);
  await u.getIdToken(true);                                                   // fresh token: carries the plan claim (owner setup)
  return { db, uid: u.uid };
}
const pad = (s, n) => String(s).padEnd(n);
function printPlan(p) {
  console.log(`\n${p.name}: ${p.items.length} new records planned from ${Object.keys(p.old).length} old documents\n`);
  console.log('| Kind | Space | To copy | Already copied | In the way (kept) | Too big | Bad id | Not checked |\n|---|---|--:|--:|--:|--:|--:|--:|');
  for (const r of core.table(p)) console.log(`| ${r.kind} | ${r.space} | ${r.copy} | ${r.already} | ${r.inTheWay} | ${r.tooBig} | ${r.badId} | ${r.unknown} |`);
  const rep = Object.keys(p.reported); console.log('\nReported, not converted exactly (counts): ' + (rep.length ? rep.map((k) => k + ' ' + p.reported[k]).join(', ') : 'none'));
  console.log('Not copied by this script (gaps):' + (p.gaps.length ? '\n' + p.gaps.map((g) => '  - ' + g).join('\n') : ' none'));
}
function printVerify(v) {
  console.log('\n| Check | Old | New | Result |\n|---|--:|--:|---|');
  for (const r of v.rows) console.log(`| ${r.name} | ${r.old} | ${r.new} | ${r.info ? 'info' : r.pass ? 'PASS' : 'FAIL'} |`);
  console.log(v.pass ? '\nVERIFY PASS' : '\nVERIFY FAIL: do not release this app; the old app is untouched (docs/RELEASE.md "If something is wrong")');
}

// --admin: one Admin SDK client (functions/node_modules), guarded sessions per owner, the same household and people-without-a-login lookups
async function adminStart(o, project) {
  if (project !== PROJECT && !(process.env.FIRESTORE_EMULATOR_HOST && /^demo-/.test(project))) throw new Error('refusing: project must be ' + PROJECT + ' (or a demo-* project on the emulator)');
  process.env.GOOGLE_CLOUD_PROJECT = process.env.GCLOUD_PROJECT = project;
  const FN = path.join(ROOT, 'functions'), need = (m) => require(require.resolve(m, { paths: [FN] }));
  let A, adb, auth, FieldValue;
  try { A = need('firebase-admin/app'); const F = need('firebase-admin/firestore'); FieldValue = F.FieldValue; if (!A.getApps().length) A.initializeApp({ projectId: project }); adb = F.getFirestore(); auth = need('firebase-admin/auth').getAuth(); }
  catch (e) { throw new Error('admin SDK not ready (' + e.message + '): run `cd functions && npm ci`'); }
  const M = require('./migrate-admin'), base = { people: o.people, oldUid: o.people[o.old] };
  const { hid, members } = await M.preflight({ auth, adb }, base);
  const noLogin = {}; (await adb.collection('households/' + hid + '/people').get()).forEach((d) => { noLogin[String(d.data().name || '').toLowerCase()] = d.id; });
  return { sessions: M.adminSessions(adb, o.app, { ...base, hid, members }), hid, noLogin, ts: () => FieldValue.serverTimestamp() };
}

async function main(argv) {
  const o = args(argv); core.appOf(o.app);                                 // refuses apps that are not ready, before any sign-in
  const project = o.project || PROJECT; if (project !== PROJECT && !(o.emulator && /^demo-/.test(project)) && !o.admin) throw new Error('refusing: project must be ' + PROJECT);
  if (o.admin) {
    const s = await adminStart(o, project);
    return finish(o, project, s.sessions, { hid: s.hid, noLogin: s.noLogin }, s.ts);
  }
  let firebase; try { firebase = require('firebase/compat/app'); require('firebase/compat/auth'); require('firebase/compat/firestore'); }
  catch (e) { throw new Error('web SDK missing: run `npm ci --prefix tools/release` once'); }
  const cfg = { ...webConfig(), ...(o.emulator ? { projectId: project } : {}) };
  if (cfg.projectId !== project) throw new Error('assets/firebase-config.js is not for ' + project);
  const sessions = {}, oldUid = o.people[o.old];
  sessions[oldUid] = await signIn(firebase, cfg, o, o.old);
  const me = await sessions[oldUid].db.doc('users/' + oldUid).get(), hid = me.exists ? me.data().householdId : '';
  if (!hid) throw new Error('no household for this account yet: run tools/release/owner-setup.js first (docs/RELEASE.md step 2)');
  const noLogin = {}; (await sessions[oldUid].db.collection('households/' + hid + '/people').get()).forEach((d) => { noLogin[String(d.data().name || '').toLowerCase()] = d.id; });
  if (o.run || o.verify) for (const n of Object.keys(o.people)) if (!sessions[o.people[n]]) sessions[o.people[n]] = await signIn(firebase, cfg, o, n);
  return finish(o, project, sessions, { hid, noLogin }, () => firebase.firestore.FieldValue.serverTimestamp());
}
// the shared part of both modes: plan (dry run), COPY, look again, create-only write, verify
async function finish(o, project, sessions, { hid, noLogin }, ts) {
  const oldUid = o.people[o.old];
  const run = { hid, time: new Date().toISOString(), people: o.people, noLogin, oldUid, zone: o.zone || Intl.DateTimeFormat().resolvedOptions().timeZone };   // --zone: the owners' time zone (Clock focus days); default this machine's
  if (o.verify) { const v = await core.verify(o.app, sessions, run); printVerify(v); return v.pass ? 0 : 1; }
  const p = await core.plan(o.app, sessions, run); printPlan(p);
  if (!o.run) { console.log('\nDRY RUN: nothing written. Add --run to copy' + (p.gaps.length ? ' (with --accept-gaps: the items above stay in the old app only)' : '') + '.'); return 0; }
  if (p.gaps.length && !o.acceptGaps) { console.log('\nStopped: this app has gaps (above). Add --accept-gaps if that is OK for this release.'); return 1; }
  const question = '\nType COPY to copy ' + p.items.filter((i) => i.state === 'copy').length + ' records into ' + project + ': ';
  const answer = o.confirm === 'COPY' ? (console.log(question + 'COPY (--confirm)'), 'COPY') : await prompt(question);
  if (answer !== 'COPY') { console.log('stopped, nothing written'); return 1; }
  // look again now (the prompt may have waited): only what is still missing is copied; each write also re-checks inside its transaction
  const p2 = await core.plan(o.app, sessions, run), changed = p2.items.filter((i) => i.state !== 'copy' && (p.items.find((x) => x.path === i.path) || {}).state === 'copy').length;
  if (changed) console.log(`${changed} record(s) appeared since the dry run: kept as they are, not copied`);
  const w = await core.write(p2, sessions, ts, { log: (m) => process.stdout.write('\r  written ' + m + '   ') });
  console.log(`\nwritten: ${w.written} records in ${w.batches} transactions` + (w.appeared ? `; ${w.appeared} appeared meanwhile and were kept` : ''));
  const v = await core.verify(o.app, sessions, run); printVerify(v); return v.pass ? 0 : 1;
}
if (require.main === module) main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error('\nerror: ' + e.message); process.exit(2); });
module.exports = { args, webConfig, pad, finish };
