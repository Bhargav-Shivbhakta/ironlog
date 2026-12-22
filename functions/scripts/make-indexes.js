'use strict';
// Builds /firestore.indexes.json from what the code actually queries. Run: node functions/scripts/make-indexes.js [--check]
// Why these (every client query is ANDed with deleted == false by data/store/store.js `toQuery`, so a range filter needs a composite index):
//   1. (deleted, updatedAt)   collection scope  every kind that syncs (data/sync/sync.js watches `updatedAt > mark`)
//   2. (deleted, date)        collection scope  engines that read a date range: diary, checkins, workouts, cardio, water, choreLog, reminders, skinCheckins, skinDone
//   2b. (deleted, <field>)      collection scope  every other range read (RANGE below), plus checkins by date then weight
//   3. (deleted, updatedAt)   collection GROUP  the purge (functions/data-rights/purge.js), one per kind it clears
//   4. circles (state, closeAt)                 the reaper (functions/sharing/circles.js reap)
// Single-field collection-group overrides for the purge of changes/inbox/jobs, and TTL policies on `expireAt`.
// Equality-only queries (where uid ==, grantee ==, createdBy ==) need no composite index: Firestore merges single-field indexes.
const fs = require('node:fs'); const path = require('node:path'); const { pathToFileURL } = require('node:url');
const catalog = require('../lib/catalog'); const { RULES } = require('../data-rights/purge');
const DATE_KINDS = ['diary', 'checkins', 'workouts', 'cardio', 'water', 'choreLog', 'reminders', 'skinCheckins', 'skinDone'];
// Every other (kind, field) a client reads with a range filter. data/store/indexes.test.js scans the source and fails when a query is missing here.
const RANGE = [['tasks', 'completedOn'], ['tasks', 'doneAt'], ['events', 'start.date'], ['events', 'repeat.freq'], ['shopLines', 'week'], ['shopLines', 'boughtAt'],
  ['transactions', 'date'], ['focusSessions', 'startedAt'], ['healthInbox', 'start'], ['blockDone', 'date'], ['blockDone', 'moveTo']];
const TTL = ['billingEvents', 'idem', 'caches', 'jobs', 'deletions', 'invites', 'healthInbox', 'bankFeed', 'reminders', 'proposals', 'weatherCache', 'foodCache', 'ipLimits', 'signupTickets'];
async function build() {
  const { KINDS } = await import(pathToFileURL(path.join(__dirname, '../../data/kinds.js')).href);
  const synced = Object.values(KINDS).filter((k) => ['window', 'all'].includes(k.sync)).map((k) => k.kind).sort();
  const idx = (group, fields, scope) => ({ collectionGroup: group, queryScope: scope, fields: fields.map(([fieldPath, order]) => ({ fieldPath, order })) });
  const indexes = [];
  for (const k of synced) indexes.push(idx(k, [['deleted', 'ASCENDING'], ['updatedAt', 'ASCENDING']], 'COLLECTION'));
  for (const k of DATE_KINDS) indexes.push(idx(k, [['deleted', 'ASCENDING'], ['date', 'ASCENDING']], 'COLLECTION'));
  for (const [k, f] of RANGE) indexes.push(idx(k, [['deleted', 'ASCENDING'], [f, 'ASCENDING']], 'COLLECTION'));
  // Training's "latest weigh-in": weight > 0, newest date first (equality, then the order field, then the other range field)
  indexes.push(idx('checkins', [['deleted', 'ASCENDING'], ['date', 'DESCENDING'], ['weight', 'DESCENDING']], 'COLLECTION'));
  const skip = new Set(RULES.map((r) => r.group)); const all = [...new Set([...catalog.lists.BODY, ...catalog.lists.DAY, ...catalog.lists.HOME, ...catalog.lists.FREE])].filter((k) => !skip.has(k)).sort();
  for (const k of all) indexes.push(idx(k, [['deleted', 'ASCENDING'], ['updatedAt', 'ASCENDING']], 'COLLECTION_GROUP'));
  indexes.push(idx('circles', [['state', 'ASCENDING'], ['closeAt', 'ASCENDING']], 'COLLECTION'));
  // A field override REPLACES Firestore's automatic single-field indexes for that field, so every override keeps all three collection-scope
  // ones (ascending, descending, array-contains) and only ADDS what the server needs. Without this the old Training "Recently deleted" list
  // (trash orderBy deletedAt desc, gym/index.html) would lose its index (release review H1; tools/release/legacy-paths.test.js checks it).
  const AUTO = [{ order: 'ASCENDING', queryScope: 'COLLECTION' }, { order: 'DESCENDING', queryScope: 'COLLECTION' }, { arrayConfig: 'CONTAINS', queryScope: 'COLLECTION' }];
  const fieldOverrides = RULES.map((r) => ({ collectionGroup: r.group, fieldPath: r.field, indexes: [...AUTO, { order: 'ASCENDING', queryScope: 'COLLECTION_GROUP' }] }));
  for (const g of TTL) fieldOverrides.push({ collectionGroup: g, fieldPath: 'expireAt', ttl: true, indexes: AUTO.slice() });
  return { indexes, fieldOverrides };
}
module.exports = { build };
if (require.main === module) build().then((o) => {
  const file = path.join(__dirname, '../../firestore.indexes.json'); const text = `${JSON.stringify(o, null, 2)}\n`;
  if (process.argv.includes('--check')) { if (fs.readFileSync(file, 'utf8') !== text) { console.error('firestore.indexes.json is out of date: run node functions/scripts/make-indexes.js'); process.exit(1); } console.log(`ok: ${o.indexes.length} composite indexes (limit 200)`); } else { fs.writeFileSync(file, text); console.log(`wrote ${o.indexes.length} composite indexes`); }
});
