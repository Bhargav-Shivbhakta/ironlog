'use strict';
// ops/feature-count.js (LAUNCH-READINESS MK-5): anonymous screen counts by name and number, sharded per day, our off switch, and the admin view.
const test = require('node:test'); const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { testCtx } = require('./support/ctx');
const F = require('../ops/feature-count'); const { FEATURES } = require('../ops/feature-names');
const post = (b) => ({ method: 'POST', rawBody: typeof b === 'string' ? b : JSON.stringify(b) });
const reset = () => { F._burst.minute = 0; F._burst.n = 0; };

test('featureCount: known names add up per day across shards; nothing but day, shard, counts and the time of the last write is stored', async () => {
  reset(); const ctx = testCtx(); let i = 0; const rnd = () => (i++ % 10) / 10;
  for (let k = 0; k < 12; k++) assert.equal((await F.handle(ctx, post({ counts: { 'open.grocery': 2, 'open.today': 1 } }), { rnd })).status, 204);
  await F.handle(ctx, post({ counts: { 'open.diet-recipes': 1, 'open.made-up': 9, 'uid:u1': 1, 'open.today': 0, 'open.todo': 1.5, 'open.water': 999 } }), { rnd });
  const paths = ctx._.db.paths('featureStats/'); assert.ok(paths.length > 1 && paths.every((p) => /^featureStats\/2026-12-17_\d$/.test(p)), paths.join());
  const docs = paths.map((p) => ctx._.db.read(p));
  for (const d of docs) { assert.deepEqual(Object.keys(d).sort(), ['counts', 'day', 'shard', 'updatedAt']); for (const k of Object.keys(d.counts)) assert.ok(FEATURES.includes(k), k); }
  assert.deepEqual(F.sum(docs), [{ name: 'open.grocery', count: 24 }, { name: 'open.today', count: 12 }, { name: 'open.water', count: 50 }].sort((a, b) => b.count - a.count).concat([{ name: 'open.diet-recipes', count: 1 }]));
});
test('featureCount refuses anything but small JSON by POST with a counts object; an unknown name is dropped, never stored', async () => {
  reset(); const ctx = testCtx();
  for (const [r, code] of [[{ method: 'GET', rawBody: '' }, 405], [post('nope'), 400], [post([1]), 400], [post({ counts: [1] }), 400], [post({ counts: { 'open.today': 1 }, id: 'x' }), 400],
    [post({ counts: { 'open.today': 1 }, pad: 'x'.repeat(1100) }), 413]]) assert.equal((await F.handle(ctx, r)).status, code, JSON.stringify(r).slice(0, 60));
  assert.equal((await F.handle(ctx, post({ counts: { 'someone@example.test': 1 } }))).status, 204); assert.equal(ctx._.db.paths('featureStats/').length, 0, 'nothing known, nothing written');
});
test('featureCount: our off switch (config/flags.killSwitch.featureCounts) keeps nothing; the admin site can flip it', async () => {
  reset(); const ctx = testCtx({ flags: { killSwitch: { featureCounts: true } } });
  assert.equal((await F.handle(ctx, post({ counts: { 'open.today': 1 } }))).status, 204); assert.equal(ctx._.db.paths('featureStats/').length, 0);
  assert.ok(require('../admin/flags').byId.has('killSwitch.featureCounts'));
});
test('featureCount: the names are the app\'s route table, one per screen (core/router/routes.js)', async () => {
  const { ROUTES } = await import('../../core/router/routes.js');
  assert.deepEqual([...FEATURES].sort(), Object.keys(ROUTES).map((k) => 'open.' + k).sort(), 'add the route to functions/ops/feature-names.js');
});
test('featureCount is wired: the function, the hosting rewrite, and admins alone may read featureStats', () => {
  const root = path.join(__dirname, '..', '..');
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'index.js'), 'utf8'), /exports\.featureCount = landingHttp\('featureCount'/);
  const fj = JSON.parse(fs.readFileSync(path.join(root, 'firebase.json'), 'utf8'));
  for (const t of fj.hosting) assert.ok(t.rewrites.some((r) => r.source === '/api/feature-count' && r.function.functionId === 'featureCount'), t.target);
  assert.match(fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8'), /match \/featureStats\/\{doc\} \{\s*allow get, list: if landingAdmin\(\);\s*\}/);
});
