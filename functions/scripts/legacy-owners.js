#!/usr/bin/env node
'use strict';
// Writes the old-Hub write allowlist (config/legacyHub) from the accounts that already hold old Home Hub data. Run it BEFORE deploying
// firestore.rules (the new rule lets nobody write the old folders while the document is missing). Dry run unless --apply.
//   cd functions && node scripts/legacy-owners.js [--apply]      (Admin SDK with your own Google login: gcloud auth application-default login)
// LEGACY_EXPECT=<uid>[,<uid>] (the release workflow: the old login's uid from the OWNER_UIDS secret, never from the repo): fails unless
// each of them holds old-Hub data and ends up on the list (dry run: would be on it), so the old Hub can still save after the rules deploy.
// Prints counts only: no uid, name or email.
const core = require('../lib/legacy-owners');
const { makeContext } = require('../lib/context');
(async () => {
  const applyIt = process.argv.includes('--apply');
  const expect = String(process.env.LEGACY_EXPECT || '').split(',').map((s) => s.trim()).filter(Boolean);
  const app = require('firebase-admin/app'); if (!app.getApps().length) app.initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'iron-log-bfc55' });
  const ctx = makeContext({ db: require('firebase-admin/firestore').getFirestore() });
  const before = ((await ctx.db.doc(core.PATH).get()).data() || {}).owners || {};
  const r = applyIt ? await core.apply(ctx) : await core.plan(ctx);
  console.log(`${applyIt ? 'applied' : 'dry run'}: ${r.found} account(s) hold old-Hub data; ${r.listed} already listed; ${r.add.length} ${applyIt ? 'added' : 'to add'}`);
  if (expect.length) {
    const after = applyIt ? ((await ctx.db.doc(core.PATH).get()).data() || {}).owners || {} : { ...before, ...Object.fromEntries(r.add.map((u) => [u, true])) };
    const covered = expect.filter((u) => after[u] === true).length;
    console.log(`expected owner(s) on the list${applyIt ? '' : ' after --apply'}: ${covered} of ${expect.length}`);
    if (covered < expect.length) { console.log('STOP: the old login holds no old-Hub data or is not listed: check OWNER_UIDS (the old login first) before the rules deploy'); process.exit(1); }
  }
})().catch((e) => { console.error('failed:', e && e.code ? e.code : 'error'); process.exit(1); });
