import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTodayStore, cleanLayout } from './store.js';
import { memoryKv } from '../../data/sync/kv.js';
import { defaultLayout, applyPreset } from './layout-model.js';

test('first load gives the default for that size class; save then load returns what was saved', async () => {
  const s = createTodayStore(memoryKv());
  const a = await s.load('compact'); assert.equal(a.saved, false); assert.equal(a.layout.length, 17);
  const mine = applyPreset(a.layout, 'focus'); await s.save('compact', { layout: mine, xpages: 2 });
  const b = await s.load('compact'); assert.equal(b.saved, true); assert.deepEqual(b.layout, mine); assert.equal(b.xpages, 2);
});
test('each size class keeps its own layout; large shares expanded', async () => {
  const s = createTodayStore(memoryKv()); await s.save('medium', { layout: [{ id: 'a-1', type: 'a', size: 'S' }] });
  assert.equal((await s.load('medium')).layout.length, 1); assert.equal((await s.load('compact')).layout.length, 17);
  await s.save('expanded', { layout: [{ id: 'b-1', type: 'b', size: 'M' }] }); assert.equal((await s.load('large')).layout[0].type, 'b');
});
test('a corrupt or hand-edited record falls back to the default instead of breaking Today', async () => {
  const kv = memoryKv(); const s = createTodayStore(kv);
  await kv.set('today.layout.compact', 'garbage'); assert.equal((await s.load('compact')).saved, false);
  await kv.set('today.layout.compact', { layout: 5 }); assert.equal((await s.load('compact')).layout.length, 17);
});
test('cleanLayout drops bad items, fixes duplicate ids, keeps breaks and settings', () => {
  const out = cleanLayout([{ type: 'a', size: 'S' }, { id: 'a-1', type: 'a', size: 'M', br: true, settings: { x: 1 } }, { type: 'b', size: 'XL' }, null, { size: 'S' }, { id: 'a-1', type: 'a', size: 'L' }]);
  assert.deepEqual(out.map((w) => w.id), ['a-1', 'a-2', 'a-3']); assert.equal(out[1].br, true); assert.deepEqual(out[1].settings, { x: 1 });
});
test('reset forgets the saved layout; preferences have defaults', async () => {
  const s = createTodayStore(memoryKv()); await s.save('compact', { layout: [{ type: 'a', size: 'S' }] }); await s.reset('compact'); assert.equal((await s.load('compact')).saved, false);
  assert.equal(await s.pref('pages', true), true); await s.setPref('pages', false); assert.equal(await s.pref('pages', true), false);
});
