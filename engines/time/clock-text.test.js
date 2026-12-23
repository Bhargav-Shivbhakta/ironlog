import test from 'node:test';
import assert from 'node:assert/strict';
import { toMinutes, clockText, uses24, localeUses24 } from './clock-text.js';
import { timesInText } from './clock-sentences.js';

test('clock-text: reads every way the apps store a time', () => {
  for (const [t, m] of [['07:30', 450], ['7:30', 450], ['19:05', 1145], ['8:00 AM', 480], ['8:00 am', 480], ['6 pm', 1080], ['6:30pm', 1110], ['12:00 AM', 0], ['12:15 PM', 735], [90, 90], [1500, 60]]) assert.equal(toMinutes(t), m, String(t));
  for (const t of ['', null, 'soon', '25:00', '7:75', '13 pm', '0 am', '7']) assert.equal(toMinutes(t), null, String(t));
});
test('clock-text: one format, from the locale or the chosen hours', () => {
  assert.equal(clockText('07:30', { locale: 'en-US' }), '7:30 AM');
  assert.equal(clockText('8:00 AM', { locale: 'en-US' }), '8:00 AM');
  assert.equal(clockText('19:05', { locale: 'en-US' }), '7:05 PM');
  assert.equal(clockText('07:30', { locale: 'en-GB' }), '07:30');
  assert.equal(clockText('8:00 AM', { locale: 'en-GB' }), '08:00');
  assert.equal(clockText('8:00 AM', { locale: 'en-US', hours: '24' }), '08:00');
  assert.equal(clockText('19:05', { locale: 'en-GB', hours: '12' }), '7:05 pm');
  assert.equal(clockText('nonsense', { locale: 'en-US' }), '');
  assert.equal(uses24({ locale: 'en-US', hours: 'auto' }), false);
  assert.equal(uses24({ locale: 'de-DE' }), true);
  assert.equal(localeUses24('en-GB'), true);
});
test('clock-text: times inside sentences, both stored shapes, end up the same', () => {
  const o = { locale: 'en-US' };
  assert.equal(timesInText('Next at 12:30', o), 'Next at 12:30 PM');
  assert.equal(timesInText('Breakfast · 8:00 AM', o), 'Breakfast · 8:00 AM');
  assert.equal(timesInText('until 07:30 · by 6:00 PM', o), 'until 7:30 AM · by 6:00 PM');
  assert.equal(timesInText('Then 7:30 Morning skin', { locale: 'en-GB' }), 'Then 07:30 Morning skin');
  assert.equal(timesInText('3 of 11 done, 2.5 L, 12:30:15', o), '3 of 11 done, 2.5 L, 12:30:15');      // clock readings with seconds and numbers stay
  assert.equal(timesInText('6 pm', { locale: 'en-GB' }), '18:00');
});
