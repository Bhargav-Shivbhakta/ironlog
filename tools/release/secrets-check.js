#!/usr/bin/env node
'use strict';
// Which Secret Manager secrets the Cloud Functions need before `firebase deploy --only functions` (each one must EXIST; "off" = service
// not switched on yet, functions/README.md). Reads only NAMES, never values:
//   gcloud secrets list --project iron-log-bfc55 --format='value(name)' | node tools/release/secrets-check.js
// Prints the missing names and the exact command for each; exit 1 while any is missing.
const { SECRETS } = require('../../functions/runtime/groups');
const need = [...new Set(Object.values(SECRETS).flat())].sort();
function check(listed) {
  const have = new Set(String(listed || '').split(/\s+/).map((s) => s.trim().split('/').pop()).filter(Boolean));
  return { need, missing: need.filter((n) => !have.has(n)) };
}
if (require.main === module) {
  let input = ''; process.stdin.setEncoding('utf8');
  process.stdin.on('data', (c) => { input += c; });
  process.stdin.on('end', () => {
    const r = check(input);
    console.log(`${r.need.length} secrets needed, ${r.need.length - r.missing.length} exist, ${r.missing.length} missing`);
    if (r.missing.length) {
      console.log('\nCreate each missing one (type `off` when asked, unless you have the real key now):');
      for (const n of r.missing) console.log('  firebase functions:secrets:set ' + n + ' --project iron-log-bfc55');
    }
    process.exit(r.missing.length ? 1 : 0);
  });
}
module.exports = { check, need };
