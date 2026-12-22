#!/usr/bin/env node
'use strict';
// Before any step: which permissions the release service account LACKS for the chosen steps, with the role that gives each
// (docs/RELEASE-BROWSER.md step 3). Uses the project's testIamPermissions, which every caller may ask about itself. A warning only:
// a missing permission makes its step fail later with Google's own message.
//   ACCESS_TOKEN=$(gcloud auth print-access-token) node tools/release/sa-preflight.js --project <id> --steps backup,rules,...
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
module.exports = { NEED, needFor, test };
