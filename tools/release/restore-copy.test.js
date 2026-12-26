'use strict';
// restore-copy.js on the in-memory database (the emulator proof is tools/release/emulator/restore-and-delete.js): counts, create-only copy,
// overwrite on request, nothing outside the path, never a delete, strange paths refused.
const test = require('node:test'); const assert = require('node:assert/strict');
const { MemDb } = require('../../functions/test/support/memdb');
const { plan, apply, PATH_OK, report, msOf } = require('./restore-copy');
const { spawnSync } = require('child_process'); const path = require('path');

function pair() {
  const src = new MemDb(), live = new MemDb();
  for (const db of [src, live]) { db.seed('users/u3', { n: 'A' }); for (let i = 0; i < 3; i++) db.seed(`users/u3/notes/n${i}`, { t: i }); db.seed('users/u3/diet/days/items/d1', { k: 5 }); db.seed('users/u4', { n: 'B' }); }
  live.store.delete('users/u3/notes/n1'); live.store.delete('users/u3/diet/days/items/d1'); live.seed('users/u3/notes/n2', { t: 'broken' }); live.seed('users/u3/notes/n9', { t: 'new' });
  return { src, live };
}
test('plan: missing, different, same and only-in-live, under the path only (a field-less parent is walked)', async () => {
  const { src, live } = pair(); const p = await plan(src, live, 'users/u3');
  assert.equal(p.backup, 5); assert.deepEqual(p.missing.map(([k]) => k).sort(), ['users/u3/diet/days/items/d1', 'users/u3/notes/n1']);
  assert.deepEqual(p.different.map(([k]) => k), ['users/u3/notes/n2']); assert.equal(p.same, 2); assert.equal(p.liveOnly, 1);
  assert.doesNotMatch(report(p, 'missing'), /broken|"t"/, 'the report shows counts, not contents');
});
test('apply: creates the missing ones, replaces only with overwrite, never deletes, keeps a document that appeared meanwhile', async () => {
  const { src, live } = pair(); const p = await plan(src, live, 'users/u3');
  live.seed('users/u3/notes/n1', { t: 'typed meanwhile' });
  assert.deepEqual(await apply(live, p), { created: 1, replaced: 0, skipped: 1, changed: 0 });
  assert.equal(live.read('users/u3/notes/n1').t, 'typed meanwhile'); assert.equal(live.read('users/u3/notes/n2').t, 'broken');
  assert.deepEqual(await apply(live, await plan(src, live, 'users/u3'), { mode: 'overwrite' }), { created: 0, replaced: 2, skipped: 0, changed: 0 });
  assert.equal(live.read('users/u3/notes/n2').t, 2); assert.ok(live.read('users/u3/notes/n9'), 'newer than the backup: left alone'); assert.ok(live.read('users/u4'));
  assert.equal(src.read('users/u3/notes/n9'), undefined, 'the scratch copy is never written');
});
test('K-10 H3: overwrite never replaces a document edited after the backup (later updatedAt), nor one edited after the dry run', async () => {
  const src = new MemDb(), live = new MemDb();
  src.seed('users/u1/notes/a', { t: 'old', updatedAt: 1000 }); live.seed('users/u1/notes/a', { t: 'NEWER', updatedAt: 9000 });
  src.seed('users/u1/notes/b', { t: 'good', updatedAt: 5000 }); live.seed('users/u1/notes/b', { t: 'broken', updatedAt: 4000 });
  src.seed('users/u1/notes/c', { t: 'good c' }); live.seed('users/u1/notes/c', { t: 'broken c' });
  const p = await plan(src, live, 'users/u1');
  assert.deepEqual([p.newer.length, p.different.length], [1, 2]); assert.match(report(p, 'overwrite'), /newer in live \(never replaced\)\s+1/);
  live.seed('users/u1/notes/a', { t: 'EVEN NEWER', updatedAt: 9999 }); live.seed('users/u1/notes/c', { t: 'typed after the dry run' });
  assert.deepEqual(await apply(live, p, { mode: 'overwrite' }), { created: 0, replaced: 1, skipped: 0, changed: 1 });
  assert.equal(live.read('users/u1/notes/a').t, 'EVEN NEWER'); assert.equal(live.read('users/u1/notes/b').t, 'good'); assert.equal(live.read('users/u1/notes/c').t, 'typed after the dry run');
  assert.deepEqual([msOf({ toMillis: () => 20 }), msOf(7), msOf(new Date(5)), msOf(undefined), msOf('x')], [20, 7, 5, null, null], 'a Timestamp, a number or a Date');
});
test('the live project needs --production (like zap-baseline.sh); staging and demo projects do not', () => {
  const run = (...a) => spawnSync(process.execPath, [path.join(__dirname, 'restore-copy.js'), ...a], { encoding: 'utf8' });
  const r = run('--project', 'iron-log-bfc55', '--from', 'restore-1', '--path', 'users/u1'); assert.equal(r.status, 1); assert.match(r.stderr, /looks like production: add --production/);
  const d = run('--project', 'iron-log-bfc55', '--from', '(default)', '--path', 'users/u1', '--production'); assert.match(d.stderr, /never \(default\)/);
});
test('paths: a document or a collection, never .., //, or a leading slash', async () => {
  for (const ok of ['users/u3', 'households/h1/events', 'users/u3/diet/days']) assert.ok(PATH_OK.test(ok), ok);
  for (const bad of ['../users', 'users//x', '/users/u3', '', 'users/u3/', 'a b']) assert.ok(!PATH_OK.test(bad), bad);
  await assert.rejects(plan(new MemDb(), new MemDb(), '../x'), /--path/);
});
