import test from 'node:test';
import assert from 'node:assert/strict';
import { clean, temp, wind, why, codeOf, defaultUnit } from './weather.js';

test('weather settings are cleaned, units follow the place of the person', () => {
  assert.deepEqual(clean(null, 'en-GB'), { on: true, unit: 'C', places: [null, null] });
  assert.equal(clean(null, 'en-US').unit, 'F');
  assert.equal(clean({ on: false, unit: 'C' }, 'en-US').on, false);
  assert.deepEqual(clean({ places: [{ lat: 95, lon: 0 }, { lat: 10, lon: 20, label: 'Sample town' }] }, 'en-GB').places, [null, { lat: 10, lon: 20, label: 'Sample town' }]);
  assert.equal(defaultUnit('fr-FR'), 'C');
});
test('numbers and errors read plainly', () => {
  assert.equal(temp(20, 'C'), '20°'); assert.equal(temp(20, 'F'), '68°'); assert.equal(temp(undefined, 'C'), '—');
  assert.equal(wind(10, 'F'), '6 mph'); assert.equal(wind(10, 'C'), '10 km/h');
  assert.equal(why({ code: 'weather.off' }), 'Weather is not switched on yet.');
  assert.match(why({ message: 'Failed to fetch' }), /No connection/);
  assert.match(why({ message: 'boom' }), /did not answer/);
  assert.deepEqual(codeOf(63), ['cloud-rain', 'Rain']);
});
