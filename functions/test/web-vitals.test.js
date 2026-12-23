'use strict';
// ops/web-vitals.js (launch audit B4): real-user speed (LCP, INP, CLS, TTFB) per door, through the feature-count endpoint, as histogram
// counts only (no id, no raw value, no time of day), our off switch, and the admin view (p75 per door).
const test = require('node:test'); const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { testCtx } = require('./support/ctx');
const F = require('../ops/feature-count'); const V = require('../ops/web-vitals');
const post = (b) => ({ method: 'POST', rawBody: typeof b === 'string' ? b : JSON.stringify(b) });
const reset = () => { F._burst.minute = 0; F._burst.n = 0; };

test('web vitals: one page load adds one count to a bin per metric; only day, shard, the bins and the last write time are stored', async () => {
  reset(); const ctx = testCtx(); let i = 0; const rnd = () => (i++ % 10) / 10;
  for (let k = 0; k < 8; k++) assert.equal((await F.handle(ctx, post({ vitals: { door: 'training', lcp: 1200, inp: 80, cls: 0.02, ttfb: 300 } }), { rnd })).status, 204);
  for (let k = 0; k < 4; k++) await F.handle(ctx, post({ vitals: { door: 'training', lcp: 4100, inp: 520, cls: 0.3, ttfb: 1900 } }), { rnd });
  await F.handle(ctx, post({ vitals: { door: 'diet', lcp: 900 } }), { rnd });
  const paths = ctx._.db.paths('vitalStats/'); assert.ok(paths.length > 1 && paths.every((p) => /^vitalStats\/2026-12-17_\d$/.test(p)), paths.join());
  const docs = paths.map((p) => ctx._.db.read(p));
  for (const d of docs) { assert.deepEqual(Object.keys(d).sort(), ['day', 'hist', 'shard', 'updatedAt']); for (const door of Object.keys(d.hist)) assert.ok(V.DOORS.includes(door), door); }
  assert.equal(ctx._.db.paths('featureStats/').length, 0, 'vitals alone write no screen counts');
  const s = V.summary(docs);
  const tr = s.find((r) => r.door === 'training'), di = s.find((r) => r.door === 'diet');
  assert.equal(tr.n.lcp, 12); assert.equal(tr.p75.lcp, 4500, 'p75 of 8 fast and 4 slow loads is in the slow bin (its upper edge)');
  assert.equal(tr.p75.inp, 600); assert.equal(tr.p75.cls, 0.3); assert.equal(tr.p75.ttfb, 2000);
  assert.equal(tr.rating.lcp, 'poor'); assert.equal(di.n.lcp, 1); assert.equal(di.p75.lcp, 1000); assert.equal(di.rating.lcp, 'good'); assert.equal(di.n.inp, 0); assert.equal(di.p75.inp, null);
});
test('web vitals: bins are the only values kept, and the Core Web Vitals thresholds are bin edges, so good / needs work / poor is exact', () => {
  for (const [m, good, poor] of [['lcp', 2500, 4000], ['inp', 200, 500], ['cls', 0.1, 0.25], ['ttfb', 800, 1800]]) {
    assert.ok(V.BINS[m].includes(good) && V.BINS[m].includes(poor), m); assert.deepEqual(V.GOOD[m], [good, poor], m);
  }
  assert.equal(V.binOf('lcp', 0), 0); assert.equal(V.binOf('lcp', 2500), V.BINS.lcp.indexOf(2500)); assert.equal(V.binOf('lcp', 2501), V.BINS.lcp.indexOf(2500) + 1);
});
test('web vitals: refuses anything but a known door and numbers in range; extra keys or ids are refused, a wrong value is dropped', async () => {
  reset(); const ctx = testCtx();
  for (const b of [{ vitals: { door: 'training', lcp: 1, uid: 'u1' } }, { vitals: { door: 'nope', lcp: 1 } }, { vitals: 'x' }, { vitals: [1] }, { vitals: { door: 'training', lcp: 1 }, id: 'x' }])
    assert.equal((await F.handle(ctx, post(b))).status, 400, JSON.stringify(b));
  assert.equal((await F.handle(ctx, post({ vitals: { door: 'training', lcp: -5, inp: 'fast', cls: 99, ttfb: 1e9 } }))).status, 204);
  assert.equal(ctx._.db.paths('vitalStats/').length, 0, 'no value in range, nothing written');
  assert.equal((await F.handle(ctx, post({ counts: { 'open.today': 1 }, vitals: { door: 'today', ttfb: 120 } }))).status, 204);
  assert.equal(ctx._.db.paths('featureStats/').length, 1); assert.equal(ctx._.db.paths('vitalStats/').length, 1, 'counts and vitals can share one request');
});
test('web vitals: our off switch (config/flags.killSwitch.webVitals) keeps nothing, and leaves screen counts alone; the admin site can flip it', async () => {
  reset(); const ctx = testCtx({ flags: { killSwitch: { webVitals: true } } });
  assert.equal((await F.handle(ctx, post({ counts: { 'open.today': 1 }, vitals: { door: 'today', lcp: 900 } }))).status, 204);
  assert.equal(ctx._.db.paths('vitalStats/').length, 0); assert.equal(ctx._.db.paths('featureStats/').length, 1);
  assert.ok(require('../admin/flags').byId.has('killSwitch.webVitals'));
});
test('web vitals: the doors are the app\'s doors (doors/doors.config.js), and the admin Health page gets p75 per door', async () => {
  const { DOORS } = await import('../../doors/doors.config.js');
  assert.deepEqual([...V.DOORS].sort(), Object.keys(DOORS).sort(), 'add the door to functions/ops/web-vitals.js');
  const stats = fs.readFileSync(path.join(__dirname, '..', 'admin', 'stats.js'), 'utf8'); assert.match(stats, /collection\('vitalStats'\)/); assert.match(stats, /vitals: /);
  const ops = fs.readFileSync(path.join(__dirname, '..', '..', 'admin', 'pages', 'ops.js'), 'utf8'); assert.match(ops, /vitalsCard\(h\.vitals\)/);
});
