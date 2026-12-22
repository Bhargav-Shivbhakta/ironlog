#!/usr/bin/env node
'use strict';
// docs/RELEASE.md A3 step 1 without a copy-paste: reads the PUBLISHED Firestore rules of the project (Firebase Rules API) and compares
// them with the rollback file and with this checkout's firestore.rules (tools/release/rules-diff.js normalisation).
//   ACCESS_TOKEN=$(gcloud auth print-access-token) node tools/release/live-rules.js --project iron-log-bfc55
// Exit 0 = live is the rollback rule (first deploy) or already this firestore.rules (a repeat); 1 = something else is live: do not deploy.
// Prints the verdict only, never the rules text.
const fs = require('fs'), path = require('path');
const { norm } = require('./rules-diff');
const ROOT = path.join(__dirname, '..', '..');

async function liveRules(project, token, fetchFn = fetch) {
  const api = 'https://firebaserules.googleapis.com/v1/', h = { authorization: 'Bearer ' + token };
  const rel = await fetchFn(api + 'projects/' + project + '/releases/cloud.firestore', { headers: h });
  if (rel.status === 404) return { none: true };
  if (!rel.ok) throw new Error('rules release: HTTP ' + rel.status);
  const { rulesetName } = await rel.json(); if (!/^projects\/[^/]+\/rulesets\/[^/]+$/.test(String(rulesetName))) throw new Error('rules release has no ruleset');
  const rs = await fetchFn(api + rulesetName, { headers: h }); if (!rs.ok) throw new Error('ruleset: HTTP ' + rs.status);
  const files = ((await rs.json()).source || {}).files || [];
  return { text: files.map((f) => f.content || '').join('\n') };
}
function verdict(live, rollback, repo) {
  if (live.none) return { ok: true, say: 'NO RULES PUBLISHED: nothing to roll back to except the console history' };
  if (norm(live.text) === norm(rollback)) return { ok: true, say: 'SAME AS ROLLBACK: the live rules are tools/release/rollback/firestore.rules (first deploy)' };
  if (norm(live.text) === norm(repo)) return { ok: true, say: 'ALREADY DEPLOYED: the live rules are this firestore.rules (a repeat deploy changes nothing)' };
  return { ok: false, say: 'DIFFERENT: the live rules are neither the rollback file nor this firestore.rules. Do NOT deploy: the CTO saves the live text (console > Firestore > Rules) as tools/release/rollback/firestore.rules first' };
}
async function main(argv, env = process.env) {
  const i = argv.indexOf('--project'), project = i > -1 ? argv[i + 1] : ''; if (!/^[a-z][a-z0-9-]{4,29}$/.test(project)) throw new Error('--project <id> required');
  if (!env.ACCESS_TOKEN) throw new Error('ACCESS_TOKEN (gcloud auth print-access-token) required');
  const v = verdict(await liveRules(project, env.ACCESS_TOKEN), fs.readFileSync(path.join(__dirname, 'rollback/firestore.rules'), 'utf8'), fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8'));
  console.log(v.say); return v.ok ? 0 : 1;
}
if (require.main === module) main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error('error: ' + e.message); process.exit(2); });
module.exports = { liveRules, verdict };
