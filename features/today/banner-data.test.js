import test from 'node:test';
import assert from 'node:assert/strict';
import { placeInDay, sentence, ringRows } from './banner-data.js';
import { timeIn, cleanText } from './quick-add.js';
import { timeText } from '../../core/ui/time-text.js';

const day = (now) => ({ done: 1, total: 3, now, blocks: [{ title: 'Run', startHM: '06:00', start: 360, end: 420, done: true }, { title: 'Work', startHM: '09:00', start: 540, end: 1020 }, { title: 'Dinner', startHM: '19:00', start: 1140, end: 1200 }] });

test('the block on now ends when it ends; later ones come next', () => {
  assert.equal(placeInDay(day(600)).cur.title, 'Work'); assert.equal(placeInDay(day(600)).next[0].title, 'Dinner');
  assert.equal(placeInDay(day(1100)).cur, null); assert.equal(placeInDay(day(540)).cur.title, 'Work'); assert.equal(placeInDay(day(1020)).cur, null);
});
test('the banner sentence and rings show the numbers read, and no made-up target', () => {
  assert.equal(sentence({ schedule: day(600), tasks: { open: 1 } }), `1 of 3 blocks done · next Dinner at ${timeText('19:00')} · 1 task left today.`);
  assert.equal(sentence({}), 'Nothing planned today.');
  assert.equal(ringRows({ diet: { eaten: 0, goal: 0 } })[0][2], 'No target');
  assert.equal(ringRows({ diet: { eaten: 500, goal: 2000 } })[0][3], 0.25);
});
test('quick add reads the time from the words', () => {
  assert.equal(timeIn('call Sam 6pm'), '18:00'); assert.equal(timeIn('at 12am'), '00:00'); assert.equal(timeIn('12:30 pm lunch'), '12:30'); assert.equal(timeIn('pay rent 14:05'), '14:05');
  assert.equal(timeIn('buy 6 eggs'), ''); assert.equal(timeIn('at 13pm'), '');
  assert.equal(cleanText('Grocery', 'buy oat milk'), 'Oat milk');
});
