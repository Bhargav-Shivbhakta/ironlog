import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openLibrary, PRESETS } from './library.js';

const lib = openLibrary(JSON.parse(readFileSync(new URL('./library/exercises.json', import.meta.url), 'utf8')));
test('the library is the free-exercise-db data with its licence', () => { assert.ok(lib.size > 800); assert.match(lib.licence, /public domain/); });
test('names in a plan find their entry', () => { assert.equal(lib.match('Barbell Bench Press - Medium Grip').primary[0], 'chest'); assert.ok(lib.match('Bench press')); assert.equal(lib.match('zzzz nothing'), null); });
test('search by words, muscle and equipment', () => {
  assert.ok(lib.search('squat').length > 3); assert.ok(lib.search('', { muscle: 'biceps', equipment: ['dumbbell'] }).every((x) => x.primary.includes('biceps') && x.equipment === 'dumbbell'));
});
test('like-for-like swaps: same muscle, only owned equipment, best first, never itself', () => {
  const bench = lib.match('Barbell Bench Press - Medium Grip'), alt = lib.alternatives(bench, PRESETS.home);
  assert.equal(alt.length, 5); assert.ok(alt.every((x) => x.id !== bench.id && PRESETS.home.includes(x.equipment) && x.primary.some((m) => bench.primary.includes(m))));
  assert.ok(lib.alternatives(bench, PRESETS.none).every((x) => x.equipment === 'body only'));
  assert.ok(lib.alternatives(bench, ['barbell']).every((x) => x.equipment === 'barbell'));
});
test('images are only linked when the media setting is on', () => { const x = lib.match('Barbell Bench Press - Medium Grip'); assert.deepEqual(lib.imageUrls(x, false), []); assert.match(lib.imageUrls(x, true)[0], /^https:\/\/raw\.githubusercontent\.com\/yuhonas\/free-exercise-db\/.*0\.jpg$/); });
