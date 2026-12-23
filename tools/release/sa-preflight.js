#!/usr/bin/env node
'use strict';
// Before any step: which permissions the release service account LACKS for the chosen steps, with the role that gives each
// (docs/RELEASE-BROWSER.md step 3). Uses the project's testIamPermissions, which every caller may ask about itself. A warning only:
// a missing permission makes its step fail later with Google's own message.
//   ACCESS_TOKEN=$(gcloud auth print-access-token) node tools/release/sa-preflight.js --project <id> --steps backup,rules,... [--signing] [--runtime-sa <email>]
// Signing (launch audit B6): with the functions step (or --signing) it also checks that the functions' RUNTIME service account (default
// <project number>-compute@developer.gserviceaccount.com, or --runtime-sa / RUNTIME_SA) holds roles/iam.serviceAccountTokenCreator on
// itself (or on the project). Without it every signed link (data export, storageGet) is refused (functions/lib/signing.js). The fix is
// one command: bash tools/release/grant-signing.sh <project> <runtime account> (docs/RELEASE-BROWSER.md §4).
const NEED = {
  backup: [['datastore.databases.export', 'Cloud Datastore Import Export Admin'], ['datastore.databases.update', 'Cloud Datastore Owner (point-in-time recovery switch; remove after)'], ['datastore.databases.get', 'Firebase Admin']],
  'legacy-owners': [['datastore.entities.list', 'Firebase Admin'], ['datastore.entities.create', 'Firebase Admin'], ['datastore.entities.update', 'Firebase Admin']],
  rules: [['firebaserules.rulesets.create', 'Firebase Admin'], ['firebaserules.releases.update', 'Firebase Admin'], ['firebaserules.releases.get', 'Firebase Admin'], ['firebaserules.rulesets.get', 'Firebase Admin']],
  indexes: [['datastore.indexes.list', 'Firebase Admin'], ['datastore.indexes.create', 'Firebase Admin']],
  functions: [['cloudfunctions.functions.create', 'Cloud Functions Admin'], ['cloudfunctions.functions.update', 'Cloud Functions Admin'], ['cloudfunctions.functions.setIamPolicy', 'Cloud Functions Admin'],
    ['iam.serviceAccounts.actAs', 'Service Account User'], ['secretmanager.secrets.list', 'Secret Manager Viewer'], ['secretmanager.secrets.create', 'Secret Manager Admin'],
    ['secretmanager.versions.add', 'Secret Manager Admin'], ['secretmanager.secrets.setIamPolicy', 'Secret Manager Admin'], ['run.services.setIamPolicy', 'Cloud Run Admin'],
    ['artifactregistry.repositories.update', 'Artifact Registry Administrator'], ['cloudscheduler.jobs.create', 'Cloud Scheduler Admin'], ['cloudtasks.queues.create', 'Cloud Tasks Admin'],
    ['eventarc.triggers.create', 'Eventarc Admin'], ['serviceusage.services.get', 'Service Usage Consumer']],
  'owner-setup': [['firebaseauth.users.get', 'Firebase Admin'], ['firebaseauth.users.update', 'Firebase Admin'], ['datastore.entities.create', 'Firebase Admin']],
  copy: [['firebaseauth.users.get', 'Firebase Admin'], ['datastore.entities.list', 'Firebase Admin'], ['datastore.entities.create', 'Firebase Admin']],
};
const GRANT = 'roles/iam.serviceAccountTokenCreator';
const needsSigning = (steps, argv = []) => steps.includes('functions') || argv.includes('--signing');
// {ok: true|false|null, sa, where, fix, note}: null = the policies could not be read (the release account lacks getIamPolicy), so not known
async function signingCheck(project, token, sa, fetchFn = fetch) {
  const H = { authorization: 'Bearer ' + token, 'content-type': 'application/json' };
  if (!sa) {
    const r = await fetchFn('https://cloudresourcemanager.googleapis.com/v1/projects/' + project, { headers: H });
    if (!r.ok) return { ok: null, sa: null, note: `could not read the project number (HTTP ${r.status}); give --runtime-sa` };
    sa = (await r.json()).projectNumber + '-compute@developer.gserviceaccount.com';
  }
  const fix = `bash tools/release/grant-signing.sh ${project} ${sa}`, member = 'serviceAccount:' + sa;
  const has = (pol) => ((pol && pol.bindings) || []).some((b) => b.role === GRANT && (b.members || []).includes(member));
  const pols = [['the account itself', 'https://iam.googleapis.com/v1/projects/' + project + '/serviceAccounts/' + encodeURIComponent(sa) + ':getIamPolicy'],
    ['the project', 'https://cloudresourcemanager.googleapis.com/v1/projects/' + project + ':getIamPolicy']];
  const unread = [];
  for (const [where, url] of pols) {
    const r = await fetchFn(url, { method: 'POST', headers: H, body: '{}' });
    if (!r.ok) { unread.push(where); continue; }
    if (has(await r.json())) return { ok: true, sa, where };
  }
  if (unread.length) return { ok: null, sa, fix, note: `could not read the IAM policies; check by hand: gcloud iam service-accounts get-iam-policy ${sa} --project ${project}` };
  return { ok: false, sa, fix };
}
function needFor(steps) { const m = new Map(); for (const s of steps) for (const [p, role] of NEED[s] || []) m.set(p, role); return m; }
async function test(project, token, perms, fetchFn = fetch) {
  const url = 'https://cloudresourcemanager.googleapis.com/v1/projects/' + project + ':testIamPermissions';
  const ask = async (list) => { const r = await fetchFn(url, { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({ permissions: list }) }); return { status: r.status, granted: r.ok ? (await r.json()).permissions || [] : null }; };
  const all = await ask(perms); if (all.granted) return { granted: new Set(all.granted), unknown: [] };
  if (all.status !== 400) throw new Error('testIamPermissions: HTTP ' + all.status);
  const granted = new Set(), unknown = [];                                       // one permission Google does not know here: ask one by one
  for (const p of perms) { const r = await ask([p]); if (r.granted) r.granted.forEach((g) => granted.add(g)); else unknown.push(p); }
  return { granted, unknown };
}
async function main(argv, env = process.env) {
  const get = (k) => { const i = argv.indexOf(k); return i > -1 ? argv[i + 1] : ''; };
  const steps = get('--steps').split(',').filter(Boolean), need = needFor(steps);
  if (needsSigning(steps, argv)) {
    const s = await signingCheck(get('--project'), env.ACCESS_TOKEN, get('--runtime-sa') || env.RUNTIME_SA || null).catch((e) => ({ ok: null, note: e.message }));
    const line = s.ok ? `signing: ${s.sa} may sign download links (${GRANT} on ${s.where})` : s.ok === false ? `signing: MISSING ${GRANT} for ${s.sa} on itself. Data export and file links will fail. Run: ${s.fix}` : `signing: not checked (${s.note})`;
    console.log(line); if (env.GITHUB_STEP_SUMMARY) require('fs').appendFileSync(env.GITHUB_STEP_SUMMARY, `### Signed links\n${line}\n\n`);
  }
  if (!need.size) { console.log('preflight: no cloud permissions needed for these steps'); return 0; }
  const r = await test(get('--project'), env.ACCESS_TOKEN, [...need.keys()]);
  const missing = [...need.keys()].filter((p) => !r.granted.has(p) && !r.unknown.includes(p)), roles = [...new Set(missing.map((p) => need.get(p)))];
  console.log(`preflight: ${need.size - missing.length - r.unknown.length} of ${need.size} permissions present` + (r.unknown.length ? `, ${r.unknown.length} not checkable here` : ''));
  for (const p of missing) console.log(`  missing ${p}  (role: ${need.get(p)})`);
  if (roles.length) console.log('Add to the service account (console > IAM): ' + roles.join(', '));
  if (env.GITHUB_STEP_SUMMARY) require('fs').appendFileSync(env.GITHUB_STEP_SUMMARY, missing.length ? `### Service account: ${missing.length} permission(s) missing\nAdd the role(s): ${roles.join(', ')}\n\n` : '### Service account: every needed permission is present\n\n');
  return 0;
}
if (require.main === module) main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error('preflight not run: ' + e.message); process.exit(0); });
module.exports = { NEED, needFor, test, signingCheck, needsSigning, GRANT };
