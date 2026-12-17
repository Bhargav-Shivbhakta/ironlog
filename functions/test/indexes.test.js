'use strict';
const test = require('node:test'); const assert = require('node:assert/strict'); const fs = require('node:fs'); const path = require('node:path');
const { build } = require('../scripts/make-indexes');
test('firestore.indexes.json is what the code needs (regenerate with node functions/scripts/make-indexes.js) and stays under the 200-index limit', async () => {
  const want = await build(); const file = path.join(__dirname, '../../firestore.indexes.json'); const have = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.deepEqual(have, JSON.parse(JSON.stringify(want))); assert.ok(have.indexes.length < 200, `${have.indexes.length} composite indexes`);
});
test('every kind the client syncs or reads by date has its composite index (the store adds deleted == false to every query)', async () => {
  const { build: b } = require('../scripts/make-indexes'); const o = await b(); const has = (g, f2, scope = 'COLLECTION') => o.indexes.some((i) => i.collectionGroup === g && i.queryScope === scope && i.fields.map((x) => x.fieldPath).join() === `deleted,${f2}`);
  for (const k of ['workouts', 'checkins', 'diary', 'water', 'cardio', 'choreLog', 'reminders']) assert.ok(has(k, 'date'), `${k} date`);
  for (const k of ['workouts', 'tasks', 'bills', 'pantry', 'events']) { assert.ok(has(k, 'updatedAt'), `${k} sync`); assert.ok(has(k, 'updatedAt', 'COLLECTION_GROUP'), `${k} purge`); }
  assert.ok(o.indexes.some((i) => i.collectionGroup === 'circles' && i.fields[0].fieldPath === 'state'));
  assert.ok(o.fieldOverrides.some((f) => f.ttl && f.collectionGroup === 'billingEvents' && f.fieldPath === 'expireAt'));
});
