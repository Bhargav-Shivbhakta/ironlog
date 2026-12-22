// The exercise demos: the 40 most used exercises of the ready programmes each have a figure; every moving part moves between two poses of the same
// shape (so the browser can animate it); the reduced-motion still has no animation; names not in the list find a figure by their movement words.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEMOS, demoFor, demoSVG } from './demos.js';
import { readyProgrammes, readyDraft } from '../../engines/training/programmes.js';

test('the 40 most used exercises in the ready programmes have a figure', () => {
  const n = {}; for (const p of readyProgrammes()) for (const d of Object.values(readyDraft(p.id, '2026-12-22').days)) for (const e of d.exercises) n[e.name] = (n[e.name] || 0) + 1;
  const top = Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 40).map((x) => x[0]);
  assert.equal(Object.keys(DEMOS).length, 40); for (const name of top) assert.ok(DEMOS[name], name + ' has a figure');
});
test('every figure moves in 2.4 s loops between same-shaped poses, and stands still with reduced motion', () => {
  for (const name of Object.keys(DEMOS)) {
    const s = demoSVG(name), still = demoSVG(name, { still: true });
    assert.doesNotMatch(s + still, /NaN|undefined|Infinity/, name); assert.match(s, /role="img" aria-label="[^"]+: how it moves"/);
    const anims = [...s.matchAll(/<animate attributeName="(\w+)" values="([^"]+)"/g)]; assert.ok(anims.length >= 6, name + ' moves');
    for (const [, attr, v] of anims) { const [a, b, c] = v.split(';'); assert.equal(a, c, name + ' loops back'); if (attr === 'points') assert.equal(a.split(' ').length, b.split(' ').length, name + ': same shape'); }
    assert.match(s, /dur="2.4s" repeatCount="indefinite"/); assert.doesNotMatch(still, /<animate/, name + ' still'); assert.match(still, /class="[a-z]+ ghost"/, name + ' still shows the end position faintly');
    assert.ok(s.length < 9000, name + ' stays small: ' + s.length);
  }
});
test('names outside the list: by movement words, or no figure', () => {
  assert.deepEqual(demoFor('Bench press'), ['press', 'bar']); assert.deepEqual(demoFor('Back squat'), ['squat', 'bar']); assert.equal(demoFor('Overhead press')[0], 'ohp');
  assert.equal(demoFor('Pull-up')[0], 'pullup'); assert.equal(demoFor('Romanian deadlift')[0], 'hinge'); assert.equal(demoFor('Lat pulldown')[0], 'pulldown'); assert.equal(demoFor('Triceps pushdown')[0], 'pushdown');
  assert.equal(demoFor('Cable fly'), null); assert.equal(demoFor('Treadmill'), null); assert.equal(demoSVG('Treadmill'), '');
});
