import test from 'node:test';
import assert from 'node:assert/strict';
import { createRegistry } from './registry.js';

const def = { type: 'diet', app: 'diet', title: 'Diet', icon: 'utensils', load: async size => '<p>' + size + '</p>' };

test('register, get and list', () => {
  const r = createRegistry(); r.register(def);
  assert.equal(r.get('diet').title, 'Diet'); assert.deepEqual(r.list().map(d => d.type), ['diet']);
});
test('a widget must name its type, app, title, icon and a load function', () => {
  const r = createRegistry();
  for (const bad of [{}, { ...def, type: '' }, { ...def, app: undefined }, { ...def, load: 'x' }, { ...def, icon: undefined }]) assert.throws(() => r.register(bad));
});
test('no second widget with the same type', () => {
  const r = createRegistry(); r.register(def); assert.throws(() => r.register(def), /already/);
});
test('sizes default to all five and are checked', () => {
  const r = createRegistry(); r.register(def); assert.deepEqual(r.get('diet').sizes, ['S', 'M', 'L', 'W', 'T']);
  assert.throws(() => createRegistry().register({ ...def, sizes: ['S', 'Q'] }));
  const r2 = createRegistry(); r2.register({ ...def, sizes: ['S', 'M'] }); assert.equal(r2.supports('diet', 'L'), false); assert.equal(r2.supports('diet', 'M'), true);
});
test('load returns the body for a size; an unknown type rejects', async () => {
  const r = createRegistry(); r.register(def);
  assert.equal(await r.load('diet', 'M'), '<p>M</p>');
  await assert.rejects(() => r.load('nope', 'M'), /Unknown widget/);
});
