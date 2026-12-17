import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryKv } from '../../data/sync/kv.js';
import { snapshotKey, saveSnapshot, clearSnapshots, snapshotWriter } from './snapshot.js';

const root = (html) => ({ innerHTML: html, querySelector: (s) => (s === '.shell' && /class="shell/.test(html) ? {} : null) });
test('the key names the door, the size class and the look', () => {
  assert.equal(snapshotKey({ door: 'diet', width: 390, look: 'almanac' }), 'snap.diet.compact.almanac');
  assert.equal(snapshotKey({ door: 'today', width: 1440 }), 'snap.today.large.precision'); assert.equal(snapshotKey({ door: 'today', width: 1023 }), 'snap.today.medium.precision');
});
test('save stores the screen with the build version; an empty page or a huge one is not saved', async () => {
  const kv = memoryKv(); assert.equal(await saveSnapshot({ kv, root: root('<div></div>'), door: 'today', width: 390, look: 'precision', version: 'v1' }), false);
  assert.equal(await saveSnapshot({ kv, root: root('<div class="shell">x</div>'), door: 'today', width: 390, look: 'precision', version: 'v1', now: () => 5 }), true);
  assert.deepEqual(await kv.get('snap.today.compact.precision'), { v: 'v1', html: '<div class="shell">x</div>', t: 5 });
  assert.equal(await saveSnapshot({ kv, root: root('<div class="shell">' + 'x'.repeat(400001) + '</div>'), door: 'diet', width: 390, look: 'precision', version: 'v1' }), false);
});
test('clearSnapshots removes every snapshot and nothing else', async () => {
  const kv = memoryKv(); await kv.set('snap.a', 1); await kv.set('snap.b', 2); await kv.set('today.layout.compact', { layout: [] });
  await clearSnapshots(kv); assert.deepEqual(await kv.keys(''), ['today.layout.compact']);
});
test('the writer saves once after a quiet period, and at once when the page hides', async () => {
  const timers = []; let saved = 0; const listeners = {}, doc = { hidden: false, addEventListener: (n, f) => { listeners[n] = f; }, removeEventListener() {} };
  const w = snapshotWriter({ save: async () => { saved++; }, win: { document: doc }, setT: (f) => timers.push(f) - 1, clearT: (i) => { timers[i] = null; } });
  w.touch(); w.touch(); w.touch(); timers.filter(Boolean).forEach((f) => f()); assert.equal(saved, 1);
  w.touch(); doc.hidden = true; listeners.visibilitychange(); assert.equal(saved, 2); w.flush(); assert.equal(saved, 2, 'nothing dirty, nothing saved');
});
