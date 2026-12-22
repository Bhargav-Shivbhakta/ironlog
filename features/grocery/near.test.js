import test from 'node:test';
import assert from 'node:assert/strict';
import { dueStore, metres } from './near-plugin.js';

test('a reminder only at a saved store, in reach, with something to buy, once in three hours', () => {
  const spots = { Costco: { lat: 40.0, lng: -74.0 }, Kroger: { lat: 40.001, lng: -74.0 } }, at = { lat: 40.0001, lng: -74.0, accuracy: 30 }, now = 1e10, all = () => 2;
  assert.ok(Math.abs(metres(spots.Costco, spots.Kroger) - 111) < 2);
  assert.deepEqual(dueStore({ on: true, spots }, at, now, all), { store: 'Costco', n: 2 });
  assert.equal(dueStore({ on: false, spots }, at, now, all), null);
  assert.equal(dueStore({ on: true, spots }, { ...at, lat: 40.1 }, now, all), null);
  assert.equal(dueStore({ on: true, spots }, { ...at, accuracy: 2000 }, now, all), null);
  assert.equal(dueStore({ on: true, spots, said: { Costco: now - 60000, Kroger: now - 60000 } }, at, now, all), null);
  assert.equal(dueStore({ on: true, spots }, at, now, (s) => (s === 'Kroger' ? 1 : 0)).store, 'Kroger');
});
