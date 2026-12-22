'use strict';
// The Skin community's server side: account deletion and export find what a person shared; the moderation queue lists, approves and clears reports.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const community = require('../data-rights/community');
const { queue, decide } = require('../scripts/community-queue');

function fakeDb(seed) {
  const docs = new Map(Object.entries(seed)), ref = (p) => ({ get: async () => ({ exists: docs.has(p), data: () => docs.get(p) }), delete: async () => { docs.delete(p); }, update: async (v) => { docs.set(p, { ...docs.get(p), ...v }); }, path: p });
  const coll = (c, where = []) => ({ where: (f, _, v) => coll(c, [...where, [f, v]]), get: async () => ({ docs: [...docs].filter(([p, d]) => p.startsWith(c + '/') && p.split('/').length === c.split('/').length + 1 && where.every(([f, v]) => d[f] === v)).map(([p, d]) => ({ id: p.split('/').pop(), data: () => d })) }) });
  return { docs, doc: ref, collection: coll, recursiveDelete: async (r) => { for (const p of [...docs.keys()]) if (p === r.path || p.startsWith(r.path + '/')) docs.delete(p); } };
}
const seed = () => fakeDb({
  'community/routines/items/r1': { state: 'pending', title: 'Mine' }, 'community/owners/items/r1': { uid: 'A', kind: 'routines' },
  'community/reviews/items/v1': { state: 'live', key: 'gel' }, 'community/owners/items/v1': { uid: 'B', kind: 'reviews' },
  'community/reports/items/v1_A': { item: 'v1', kind: 'reviews', reason: 'spam', by: 'A' },
  'community/people/users/A': { n: 1 }, 'community/people/users/A/reviewed/gel': { item: 'x' }, 'community/people/users/B': { n: 1 },
});

test('deleting an account takes what it shared, its reports and its counters, and nothing of others', async () => {
  const db = seed();
  assert.deepEqual((await community.mine(db, 'A')).map((x) => x.id), ['r1']);
  await community.erase({ db }, 'A');
  assert.deepEqual([...db.docs.keys()].sort(), ['community/owners/items/v1', 'community/people/users/B', 'community/reviews/items/v1']);
});
test('the queue lists what waits and what was reported; a decision sets the state and clears the reports', async () => {
  const db = seed(), q = await queue(db);
  assert.deepEqual(q.pending.map((x) => x.id), ['r1']); assert.deepEqual(q.reports, [{ kind: 'reviews', id: 'v1', reason: 'spam' }]);
  await decide(db, 'approve', 'routines', 'r1'); await decide(db, 'hide', 'reviews', 'v1');
  assert.equal(db.docs.get('community/routines/items/r1').state, 'live'); assert.equal(db.docs.get('community/reviews/items/v1').state, 'hidden');
  assert.equal(db.docs.has('community/reports/items/v1_A'), false);
  await assert.rejects(decide(db, 'approve', 'users', 'A'));
});
