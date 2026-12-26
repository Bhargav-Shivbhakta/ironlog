'use strict';
// The ONE list of Firestore TTL policies (field expireAt), release hardening 2026-12-26 (K-10 H2). Used by functions/scripts/make-indexes.js
// (firestore.indexes.json fieldOverrides, deployed with `firebase deploy --only firestore:indexes`) and by tools/release/ttl-policies.js
// (gcloud, to set or check them by hand). tools/release/ttl-policies.test.js checks: ACTIVE == every collection the code gives an expireAt,
// and firestore.indexes.json holds exactly ACTIVE + RETIRED.
// RETIRED: groups the code no longer writes. Their policies stay in the file on purpose: removing an override that is live makes the CLI
// offer to delete it, and tools/release/release-ops.js `indexes` (release.yml) stops a release on any such offer. They cost nothing.
const ACTIVE = Object.freeze(['bankStates', 'billingEvents', 'caches', 'calendarShares', 'calendarStates', 'choreHelpers', 'deletions', 'groceryKrogerStates',
  'healthInbox', 'helperTicks', 'idem', 'invites', 'ipLimits', 'jobs', 'opsErrors', 'opsRate', 'proposals', 'reminders', 'signupTickets', 'skinShares']);
const RETIRED = Object.freeze(['bankFeed', 'foodCache', 'weatherCache']);
const ALL = Object.freeze([...ACTIVE, ...RETIRED]);
module.exports = { ACTIVE, RETIRED, ALL, FIELD: 'expireAt' };
