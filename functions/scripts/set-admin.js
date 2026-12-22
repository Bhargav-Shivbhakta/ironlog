#!/usr/bin/env node
'use strict';
// Give (or take away) the admin claim. Run by the CEO on their own computer, once, with their own uid (Firebase console, Authentication,
// "User UID"). No uid or email is stored in the repository.
//   gcloud auth application-default login            (once)
//   node functions/scripts/set-admin.js <uid> --project <project-id>            set admin
//   node functions/scripts/set-admin.js <uid> --project <project-id> --remove   take it away (also signs that account out everywhere)
// Other claims on the account (the paid plan) are kept.
async function run(auth, uid, { remove = false } = {}) {
  const user = await auth.getUser(uid);
  const claims = { ...(user.customClaims || {}) };
  if (remove) delete claims.admin; else claims.admin = true;
  await auth.setCustomUserClaims(uid, claims);
  if (remove) await auth.revokeRefreshTokens(uid);
  return claims;
}
async function main(argv) {
  const at = argv.indexOf('--project'); const project = at >= 0 ? argv[at + 1] : null;
  const uid = argv.find((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1));
  if (!uid || !project || !/^[A-Za-z0-9_-]{1,128}$/.test(uid)) { console.error('usage: node functions/scripts/set-admin.js <uid> --project <project-id> [--remove]'); process.exit(2); }
  const { initializeApp } = require('firebase-admin/app'); const { getAuth } = require('firebase-admin/auth');
  initializeApp({ projectId: project });
  const remove = argv.includes('--remove');
  await run(getAuth(), uid, { remove });
  console.log(remove ? 'Admin removed. That account is signed out everywhere.' : 'Admin set. Sign out of the admin site and sign in again.');
}
if (require.main === module) main(process.argv.slice(2)).catch((e) => { console.error(e && e.code ? e.code : 'failed: ' + (e && e.message)); process.exit(1); });
module.exports = { run };
