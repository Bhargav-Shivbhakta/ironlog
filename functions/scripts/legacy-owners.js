#!/usr/bin/env node
'use strict';
// Writes the old-Hub write allowlist (config/legacyHub) from the accounts that already hold old Home Hub data. Run it BEFORE deploying
// firestore.rules (the new rule lets nobody write the old folders while the document is missing). Dry run unless --apply.
//   cd functions && node scripts/legacy-owners.js [--apply]      (Admin SDK with your own Google login: gcloud auth application-default login)
// Prints counts only: no uid, name or email.
const core = require('../lib/legacy-owners');
const { makeContext } = require('../lib/context');
(async () => {
  const applyIt = process.argv.includes('--apply');
  const app = require('firebase-admin/app'); if (!app.getApps().length) app.initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'iron-log-bfc55' });
  const ctx = makeContext({ db: require('firebase-admin/firestore').getFirestore() });
  const r = applyIt ? await core.apply(ctx) : await core.plan(ctx);
  console.log(`${applyIt ? 'applied' : 'dry run'}: ${r.found} account(s) hold old-Hub data; ${r.listed} already listed; ${r.add.length} ${applyIt ? 'added' : 'to add'}`);
})().catch((e) => { console.error('failed:', e && e.code ? e.code : 'error'); process.exit(1); });
