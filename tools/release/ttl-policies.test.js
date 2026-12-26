'use strict';
// One TTL list (functions/config/ttl.js) for both firestore.indexes.json and ttl-policies.js (K-10 H2). Every record the server gives an
// `expireAt` is in an ACTIVE group; the indexes file holds exactly ACTIVE + RETIRED; no policy that was ever in the file is dropped, so
// release.yml's "would the CLI delete something?" step (release-ops.js indexes) never stops on a TTL override.
const test = require('node:test'); const assert = require('node:assert');
const fs = require('fs'); const path = require('path');
const { GROUPS, ACTIVE, RETIRED, scan, commands } = require('./ttl-policies');
const R = require('./release-ops');
const FILE = JSON.parse(fs.readFileSync(path.join(__dirname, '../../firestore.indexes.json'), 'utf8'));
// the TTL groups firestore.indexes.json held before this list existed (main @ c6a23e0036): a live project may have any of them
const EVER = ['billingEvents', 'idem', 'caches', 'jobs', 'deletions', 'invites', 'healthInbox', 'bankFeed', 'reminders', 'proposals', 'weatherCache', 'foodCache', 'ipLimits', 'signupTickets'];

test('every expireAt the functions write is in an ACTIVE group, and every ACTIVE group is still written', () => {
  const found = scan(); assert.ok(found.length >= 20, 'the scan finds the expireAt writes (' + found.length + ')');
  assert.deepEqual(found.filter((x) => !x.group), [], 'expireAt with no collection found: add the file to FILE_GROUP');
  assert.deepEqual(found.filter((x) => !ACTIVE.includes(x.group)), [], 'add these to ACTIVE in functions/config/ttl.js');
  assert.deepEqual(ACTIVE.filter((g) => !found.some((x) => x.group === g)), [], 'no code writes expireAt here any more: move it to RETIRED');
  assert.deepEqual(RETIRED.filter((g) => ACTIVE.includes(g)), []);
});
test('the scan also sees the shorthand { expireAt }', () => {
  const dir = fs.mkdtempSync('/tmp/ttl-scan-'); fs.writeFileSync(path.join(dir, 'x.js'), "const expireAt = 1;\nawait ctx.db.doc(`newThings/${id}`).set({ a: 1, expireAt });\n");
  assert.deepEqual(scan(dir).map((x) => x.group), ['newThings']);
});
test('firestore.indexes.json holds exactly the list, with the field expireAt, and keeps every policy it ever had', () => {
  const ttl = (FILE.fieldOverrides || []).filter((o) => o.ttl); assert.ok(ttl.every((o) => o.fieldPath === 'expireAt'));
  assert.deepEqual(ttl.map((o) => o.collectionGroup).sort(), [...GROUPS].sort(), 'run node functions/scripts/make-indexes.js');
  assert.deepEqual(EVER.filter((g) => !GROUPS.includes(g)), [], 'a policy that may be live was dropped: the release would stop');
  const liveBefore = { indexes: FILE.indexes, fieldOverrides: EVER.map((g) => ({ collectionGroup: g, fieldPath: 'expireAt', ttl: true })) };
  assert.deepEqual(R.indexesToDelete(liveBefore, FILE), { indexes: 0, fieldOverrides: 0 });
});
test('the privacy promises that depend on TTL are covered; the commands are per group, one project', () => {
  for (const g of ['ipLimits', 'billingEvents', 'signupTickets', 'deletions', 'opsErrors', 'opsRate', 'invites', 'idem']) assert.ok(ACTIVE.includes(g), g);
  const c = commands('demo-p'); assert.equal(c.length, GROUPS.length);
  for (const [bin, a] of c) { assert.equal(bin, 'gcloud'); assert.deepEqual(a.slice(0, 5), ['firestore', 'fields', 'ttls', 'update', 'expireAt']); assert.ok(a.includes('--enable-ttl') && a.includes('--project=demo-p')); }
});
