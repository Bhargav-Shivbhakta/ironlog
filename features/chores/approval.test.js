// Parent approval and badges (rating 2026-12-25, Chores gap 10): a helper's tick waits for a yes or no; yes marks the chore done by the helper's name and can be
// undone, no marks nothing; the port writes only the fields the rules allow; badges come from the history and go away with an Undo. Made-up names only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { helperTicksPort } from '../integration/helper-ticks.js';
import { badgesOf, BADGES } from '../../engines/chores/badges.js';
import { okCard } from './widget-views-core.js';

const fakeBackend = (rows) => { const writes = []; return { writes, query: async (coll, q) => { assert.equal(coll, 'helperTicks'); assert.deepEqual(q.where, [['hid', '==', 'h1'], ['state', '==', 'pending']]); return rows; }, commit: (ops) => { writes.push(...ops); return { acked: Promise.resolve() }; } }; };

test('the port: pending ticks of my household, oldest first; yes and no write only state, decidedBy and decidedAt (then applied)', async () => {
  const b = fakeBackend([{ id: 'L__c2__d', data: { hid: 'h1', linkId: 'L', choreId: 'c2', label: 'Mia', at: 20, state: 'pending' } }, { id: 'L__c1__d', data: { hid: 'h1', linkId: 'L', choreId: 'c1', label: 'Mia', at: 10, state: 'pending' } }]);
  const p = helperTicksPort({ backend: () => b, hid: () => 'h1', me: () => 'u1' });
  assert.deepEqual((await p.pending()).map((t) => t.choreId), ['c1', 'c2']);
  await p.decide('L__c1__d', 'confirmed'); await p.applied('L__c1__d'); await p.decide('L__c2__d', 'whatever');
  assert.deepEqual(b.writes.map((w) => [w.op, w.path, Object.keys(w.data).sort().join(',')]), [['update', 'helperTicks/L__c1__d', 'decidedAt,decidedBy,state'], ['update', 'helperTicks/L__c1__d', 'applied,appliedAt'], ['update', 'helperTicks/L__c2__d', 'decidedAt,decidedBy,state']]);
  assert.equal(b.writes[0].data.state, 'confirmed'); assert.equal(b.writes[0].data.decidedBy, 'u1'); assert.deepEqual(b.writes[0].data.decidedAt, { __fv: 'serverTime' }); assert.equal(b.writes[2].data.state, 'dismissed', 'anything but yes is a no');
  assert.deepEqual(await helperTicksPort({ backend: () => b, hid: () => null, me: () => 'u1' }).pending(), [], 'no household: nothing');
  assert.deepEqual(await helperTicksPort({ backend: () => null, hid: () => 'h1', me: () => 'u1' }).pending(), []);
});
test('the card: the oldest tick, who did what, Not done and Approve, and how many more', () => {
  assert.equal(okCard({ waiting: [] }), '');
  const h = okCard({ waiting: [{ id: 'a', label: 'Mia', chore: 'Tidy the toys' }, { id: 'b', label: 'Mia', chore: 'Feed the cat' }] });
  assert.match(h, /aria-label="Waiting for your OK"/); assert.match(h, /Mia did <b>Tidy the toys<\/b>/); assert.match(h, /1 more/); assert.match(h, /data-act="c.hok\|a"/); assert.match(h, /data-act="c.hno\|a"/);
});
test('badges: counted from the history, the next one is the closest, an undone tick counts for nothing', () => {
  const chores = [{ id: 'k', room: 'Kitchen' }, { id: 'b', room: 'Bathroom' }, { id: 'l', room: 'Living room' }, { id: 'h', room: 'Hall' }, { id: 'o', room: 'Office' }];
  const H = []; for (let i = 0; i < 7; i++) H.push({ choreId: chores[i % 5].id, date: '2026-12-' + String(10 + i).padStart(2, '0'), doers: i < 5 ? ['alex', 'sam'] : ['alex'] });
  const a = badgesOf(H, chores, 'alex'); assert.deepEqual(a.got.map((x) => x.id), ['first', 'week', 'rooms', 'team']); assert.equal(a.next.id, 'ten'); assert.equal(a.next.have, 7);
  assert.deepEqual(badgesOf(H, chores, 'sam').got.map((x) => x.id), ['first', 'rooms', 'team']);
  assert.deepEqual(badgesOf([{ choreId: 'k', date: '2026-12-01', doers: ['mia'], undone: true }, { choreId: 'k', date: '2026-12-01', doers: ['mia'], kind: 'skip' }], chores, 'mia').got, []);
  assert.ok(BADGES.length >= 8);
});
