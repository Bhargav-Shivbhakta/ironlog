import test from "node:test";
import assert from 'node:assert/strict';
import { isoWeek, bandOf, dateWords, bannerHTML, ringsHTML, nowHTML, stackHTML } from './units.js';
import { placeholderRegistry, SUGGESTED } from './catalog.js';

test('one time band gives the greeting (05:00 morning, 12:00 afternoon, 18:00 evening, 22:00 night)', () => {
  const g = (h, m = 0) => bandOf(h * 60 + m).greet;
  assert.equal(g(7, 40), 'Good morning'); assert.equal(g(12), 'Good afternoon'); assert.equal(g(17, 50), 'Good afternoon');
  assert.equal(g(18), 'Good evening'); assert.equal(g(19, 10), 'Good evening'); assert.equal(g(22, 15), 'Good night'); assert.equal(g(2), 'Good night'); assert.equal(g(5), 'Good morning'); assert.equal(g(4, 59), 'Good night');
});
test('date words come from the date key and the weekday the Time engine gives', () => {
  assert.deepEqual(dateWords('2026-12-17', 4), { day: 'Thursday', dm: '17 December' });
  assert.deepEqual(dateWords('2026-01-05', 1), { day: 'Monday', dm: '5 January' });
});
test('the banner is set per look, shows the greeting without the name, and escapes what it is given', () => {
  const o = { name: 'Alex', minutes: 460, date: '2026-12-17', weekday: 4, big: false, panelOn: true };
  assert.match(bannerHTML({ ...o, look: 'precision' }), /class="p-top".*Good morning/s);
  assert.match(bannerHTML({ ...o, look: 'almanac' }), /class="mast grain banner-slot".*Thursday/s);
  assert.match(bannerHTML({ ...o, look: 'daylight' }), /banner-slot"><div class="hero-c".*c-rings/s);
  assert.match(bannerHTML({ ...o, look: 'precision' }), /class="thr-w".*class="thr"/s);                     // the day thread
  assert.match(bannerHTML({ ...o, look: 'almanac' }), /class="wk">Week 51</);
  assert.ok(!bannerHTML({ ...o, look: 'almanac' }).includes('class="arc"'));                                 // no place, no made-up sun times
  assert.match(bannerHTML({ ...o, look: 'almanac', sun: { rise: 418, set: 1005 } }), /Sunrise 6:58.*Sunset 16:45/s);
  assert.ok(!bannerHTML({ ...o, look: 'almanac' }).includes('top-tools'));                                    // tools live in the top bar, not the masthead
  const evil = bannerHTML({ ...o, look: 'precision', name: '<img onerror=x>' }); assert.ok(!evil.includes('<img'));
  assert.match(bannerHTML({ ...o, look: 'precision', big: true }), /panel\.toggle/); assert.ok(!bannerHTML({ ...o, look: 'precision' }).includes('panel.toggle'));
  for (const a of ['lay.edit', 'banner.menu']) assert.ok(bannerHTML({ ...o, look: 'precision' }).includes(a), a);
  for (const look of ['precision', 'almanac', 'daylight']) assert.ok(!/class="avatar|p-sum|class="sum"|class="mood|p-mood/.test(bannerHTML({ ...o, look })), look);      // no double information
  const all = new Set(['schedule', 'todo', 'diet', 'water', 'training']);
  assert.ok(!bannerHTML({ ...o, look: 'daylight', shown: all }).includes('c-rings')); assert.ok(!bannerHTML({ ...o, look: 'precision', shown: all, paged: false }).includes('thr-w'));
  assert.equal(ringsHTML(132, all), ''); assert.equal((ringsHTML(132, new Set(['diet'])).match(/<circle/g) || []).length, 3);
});
test('Now and day rings: no invented personal data', () => {
  assert.match(nowHTML({ minutes: 460 }), /Now · 7:40/); assert.equal((ringsHTML().match(/<circle/g) || []).length, 4);
});
test('the Smart Stack shows the three kinds suggested for the time of day, one at a time', () => {
  const registry = placeholderRegistry();
  for (const band of Object.keys(SUGGESTED)) for (let i = 0; i < 4; i++) { const h = stackHTML({ band, idx: i, registry }); assert.equal((h.match(/stack\.go\|/g) || []).length, 3); assert.ok(h.includes(`data-type="${SUGGESTED[band][i % 3]}"`)); }
  assert.ok(stackHTML({ band: 'morning', idx: -1, registry }).includes(`data-type="${SUGGESTED.morning[2]}"`));
});
test('Precision has no Now card (the thread holds it); Almanac and Daylight have their own', () => {
  assert.equal(nowHTML({ look: 'precision', minutes: 460 }), '');
  assert.match(nowHTML({ look: 'almanac', minutes: 460 }), /now-b/); assert.match(nowHTML({ look: 'daylight', minutes: 460 }), /now-c/);
});
test('ISO week number from the date key', () => { assert.equal(isoWeek('2026-12-14'), 51); assert.equal(isoWeek('2026-01-01'), 1); });
