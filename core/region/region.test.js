// Language and region: recommended values per region, saved choices on top, and the one way to write dates, weights, money and units.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from './region.js';

test('every region has its own recommended choices; unknown saved values fall back to them', () => {
  assert.equal(R.resolve({}).region, R.deviceRegion());
  const us = R.resolve({ region: 'US' }), gb = R.resolve({ region: 'GB' }), de = R.resolve({ region: 'DE' });
  assert.deepEqual([us.system, us.currency, us.units.body, us.units.temp, us.dateFormat], ['us', 'USD', 'lb', '°F', 'med']);
  assert.deepEqual([gb.system, gb.currency, gb.units.body, gb.units.gym, gb.units.wind], ['uk', 'GBP', 'st', 'kg', 'mph']);
  assert.deepEqual([de.currency, de.number, de.units.temp], ['EUR', '1.234,56', '°C']);
  const odd = R.resolve({ region: 'XX', dateFormat: 'nope', weekStart: 'wed', system: 'moon', currency: 'ZZZ' });
  assert.deepEqual([odd.region, odd.dateFormat, odd.weekStart, odd.system, odd.currency], ['US', 'med', 'mon', 'us', 'USD']);
});

test('unit by unit: a chosen unit wins over the measurement system; a new system without choices sets every unit', () => {
  const r = R.resolve({ region: 'US', system: 'metric', units: { gym: 'lb', drink: 'nonsense' } });
  assert.deepEqual([r.units.body, r.units.gym, r.units.drink, r.units.dist], ['kg', 'lb', 'ml', 'km']);
  assert.equal(R.resolve({ region: 'US', system: 'metric', perUnit: false, units: { gym: 'lb' } }).units.gym, 'kg');
  assert.deepEqual(R.unitsOf('uk'), { body: 'st', gym: 'kg', dist: 'mi', energy: 'kcal', food: 'g', drink: 'ml', temp: '°C', wind: 'mph' });
});

test('dates in each format, from a date key or a Date, never from toISOString', () => {
  const f = (dateFormat, o) => R.dateText('2026-12-23', o, R.resolve({ dateFormat }));
  assert.equal(f('med'), 'Wed, Dec 23, 2026'); assert.equal(f('dmy-med'), 'Wed, 23 Dec 2026');
  assert.equal(f('mdy'), '12/23/2026'); assert.equal(f('dmy'), '23/12/2026'); assert.equal(f('iso'), '2026-12-23');
  assert.equal(f('med', { weekday: false, year: false }), 'Dec 23'); assert.equal(f('mdy', { year: false }), '12/23');
  assert.equal(R.dateText(new Date(2026, 0, 5), {}, R.resolve({ dateFormat: 'iso' })), '2026-01-05');
  assert.equal(R.dateText('not a date'), '');
});

test('numbers, money and units follow the person; nothing is converted on a currency change', () => {
  const us = R.resolve({ region: 'US' }), de = R.resolve({ region: 'DE' }), fr = R.resolve({ region: 'FR' });
  assert.equal(R.numberText(1234.5, 2, us), '1,234.50'); assert.equal(R.numberText(1234.5, 2, de), '1.234,50'); assert.equal(R.numberText(1234.5, 2, fr), '1 234,50');
  assert.equal(R.moneyText(1234.5, {}, us), '$1,234.50'); assert.equal(R.moneyText(-3, {}, us), '−$3.00'); assert.equal(R.moneyText(-0.001, {}, us), '$0.00');
  assert.equal(R.moneyText(10, { code: 'EUR' }, de), '€10,00'); assert.equal(R.moneyText(500, { code: 'JPY' }, us), '¥500');
  assert.equal(R.weightText(72.5, 'body', us), '160 lb'); assert.equal(R.weightText(72.5, 'body', R.resolve({ region: 'GB' })), '11 st 6 lb'); assert.equal(R.weightText(72.5, 'gym', de), '72,5 kg');
  assert.equal(R.drinkText(500, us), '17 fl oz'); assert.equal(R.drinkText(500, de), '500 ml');
  assert.equal(R.tempText(20, us), '68°'); assert.equal(R.tempText(20, de), '20°'); assert.equal(R.windText(10, us), '6 mph'); assert.equal(R.windText(10, de), '10 km/h');
  assert.equal(R.distanceText(5, us), '3.1 mi'); assert.equal(R.energyText(100, R.resolve({ perUnit: true, units: { energy: 'kJ' } })), '418 kJ');
  assert.equal(R.weightText(NaN), '—'); assert.equal(R.moneyText(undefined), '—');
});

test('the device copy: keep() saves, read() follows it, and the locale is written for the first paint', () => {
  const mem = new Map(); globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  try {
    assert.equal(R.keep({ region: 'GB', dateFormat: 'iso' }).dateFormat, 'iso');
    assert.equal(R.read().region, 'GB'); assert.equal(mem.get('hub.locale'), 'en-GB'); assert.deepEqual(R.saved(), { region: 'GB', dateFormat: 'iso' });
    R.keep({}); assert.equal(mem.has('hub.region'), false);
  } finally { delete globalThis.localStorage; }
});
