#!/usr/bin/env node
'use strict';
// ONE-TIME owner setup before the first release (docs/RELEASE.md step 2). Admin SDK, signed in with YOUR OWN Google account
// (Application Default Credentials: `gcloud auth application-default login`), no key file. Dry run unless --apply.
//   node tools/release/owner-setup.js --owner <uid> --partner <uid> [--person <name>]... [--until 2099-12-31] [--no-partner-edit] [--mark-verified] [--apply]
// --owner   the account that holds the old Home Hub data (its uid stays the same in the new app)
// --partner the second owner's own account (create it in the Firebase console first: Authentication > Add user)
// --person  a household member without a login (Chores), once per name; names are only typed here, never stored in the repo
// Steps (each only if missing; tools/release/owner-setup-core.js): users/{uid} docs, one household with both, share docs, per-app partner
// edit (today's two-owner household keeps what it has), the owner grant (every app) and the household plan, people without a login.
// Prints counts and step names only: no emails, no data.
const path = require('path');
const readline = require('readline');
const core = require('./owner-setup-core');
const FUNCTIONS = path.join(__dirname, '..', '..', 'functions');
const PROJECT = 'iron-log-bfc55';

function args(argv) {
  const o = { people: [], until: '2099-12-31', partnerEdit: true, apply: false, markVerified: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], v = () => argv[++i];
    if (a === '--owner') o.owner = v(); else if (a === '--partner') o.partner = v(); else if (a === '--person') o.people.push(v());
    else if (a === '--until') o.until = v(); else if (a === '--no-partner-edit') o.partnerEdit = false; else if (a === '--apply') o.apply = true;
    else if (a === '--mark-verified') o.markVerified = true; else if (a === '--project') o.project = v();
    else throw new Error('unknown option ' + a);
  }
  if (!o.owner || !o.partner) throw new Error('usage: node tools/release/owner-setup.js --owner <uid> --partner <uid> [--person <name>]... [--apply]');
  o.untilMs = Date.parse(o.until + 'T23:59:59Z'); if (!Number.isFinite(o.untilMs)) throw new Error('--until must be YYYY-MM-DD');
  return o;
}
const ask = (q) => new Promise((res) => { const rl = readline.createInterface({ input: process.stdin, output: process.stdout }); rl.question(q, (a) => { rl.close(); res(a.trim()); }); });

async function main(argv) {
  const o = args(argv);
  const project = o.project || PROJECT, emulator = !!process.env.FIRESTORE_EMULATOR_HOST;
  if (project !== PROJECT && !(emulator && /^demo-/.test(project))) throw new Error('refusing: project must be ' + PROJECT + ' (or a demo-* project on the emulator)');
  process.env.GOOGLE_CLOUD_PROJECT = process.env.GCLOUD_PROJECT = project;
  const need = (m) => require(require.resolve(m, { paths: [FUNCTIONS] }));
  let ctx, auth;
  try { ctx = require(path.join(FUNCTIONS, 'runtime/ctx')).build({ secrets: {}, region: 'us-central1' }); auth = need('firebase-admin/auth').getAuth(); }
  catch (e) { throw new Error('admin SDK not ready (' + e.message + '). Run `cd functions && npm ci`, then `gcloud auth application-default login`.'); }
  const who = { owner: o.owner, partner: o.partner }, verified = {}, names = {}, claimsOf = {};
  for (const k of Object.keys(who)) {
    let u; try { u = await auth.getUser(who[k]); } catch (e) { throw new Error(k + ': no such account in Firebase Authentication (' + (e.code || e.message) + ')'); }
    verified[k] = u.emailVerified === true; names[k] = (u.displayName || '').split(' ')[0]; claimsOf[k] = u.customClaims || {};
    console.log(`${k}: account found, email verified: ${verified[k] ? 'yes' : 'NO'}`);
  }
  const toMark = o.markVerified ? Object.keys(who).filter((k) => !verified[k]) : [];
  for (const k of toMark) console.log(`${k}: email will be marked verified (after you type APPLY)`);
  if (!o.markVerified && (!verified.owner || !verified.partner)) console.log('An unverified email blocks the server functions (auth.emailUnverified). Verify it, or add --mark-verified (your own accounts only).');
  for (const k of Object.keys(who)) { const extra = Object.keys(claimsOf[k]).filter((c) => c !== 'ent' && c !== 'ev'); if (extra.length) console.log(`${k}: has other sign-in claims (${extra.join(', ')}): they are kept when the plan claim is written`); }
  const opts = { owner: o.owner, partner: o.partner, untilMs: o.untilMs, people: o.people, partnerEdit: o.partnerEdit, verified, names };
  const p = await core.plan(ctx, opts);
  console.log(`\nhousehold: ${p.household} (${p.members} member(s)); people without a login to add: ${p.peopleMissing}`);
  console.log('steps:' + (p.steps.length ? '' : ' none') + '\n' + p.steps.map((s) => `  - ${s.do}${s.app ? ' ' + s.app : ''} (${s.who})`).join('\n'));
  if (!o.apply) { console.log('\nDRY RUN: nothing written. Add --apply to do these steps.'); return 0; }
  if ((await ask('\nType APPLY to write these records to ' + project + ': ')) !== 'APPLY') { console.log('stopped, nothing written'); return 1; }
  for (const k of toMark) { await auth.updateUser(who[k], { emailVerified: true }); verified[k] = true; console.log(`${k}: email marked verified`); }      // only after APPLY (review L1)
  const r = await core.apply(ctx, opts);
  console.log('\ndone:\n' + r.done.map((d) => '  - ' + d).join('\n'));
  console.log(r.ok ? '\nOWNER SETUP COMPLETE' : '\nNOT COMPLETE, still missing: ' + r.left.map((s) => s.do).join(', '));
  console.log('Both owners: sign out and in again in the new app (or wait up to an hour) so the new plan claim reaches the phone.');
  return r.ok ? 0 : 1;
}
if (require.main === module) main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error('error: ' + e.message); process.exit(2); });
module.exports = { args };
