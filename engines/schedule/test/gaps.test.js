// Rating gaps 2026-12-23: an icon per category (gap 10); the time now on Today's list (gap 5) and short timeline blocks (gap 13) are drawn by
// features/schedule (checked in a browser by tools/test/jobs/schedule-l.json); their pure parts are tested here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULTS, ICONS, ICON_CHOICES, APP_ICONS, iconOf, categorize } from '../categories.js';

test('icons: every built-in category has one, from the kit sprite', () => {
  const sprite = readFileSync(new URL('../../../design/kit/icons.svg', import.meta.url), 'utf8');
  for (const c of DEFAULTS) { assert.ok(ICONS[c.key], c.key); assert.ok(sprite.includes(`id="i-${iconOf(c)}"`), iconOf(c) + ' is in the sprite'); }
  assert.ok(sprite.includes('id="i-tag"'));
  for (const k of Object.keys(APP_ICONS)) assert.ok(sprite.includes(`id="i-${APP_ICONS[k]}"`), k);
});
test('icons: your own category gets "tag", or a choice it made from the list; junk is ignored', () => {
  assert.equal(iconOf({ key: 'c_piano', label: 'Piano' }), 'tag');
  assert.equal(iconOf({ key: 'c_piano', icon: 'notebook-pen' }), 'notebook-pen');
  assert.equal(iconOf({ key: 'work', icon: '<svg>' }), 'target');
  assert.equal(iconOf(null), 'tag');
  assert.equal(iconOf({ key: 'chores' }), 'spray-can', 'a row from Chores'); assert.equal(iconOf({ key: 'budget' }), 'receipt');
  assert.equal(new Set(ICON_CHOICES).size, ICON_CHOICES.length);
});
test('categories: "Breakfast" is a meal, not free time; a plain "Break" still is', () => {
  assert.equal(categorize('Breakfast', DEFAULTS), 'meal');
  assert.equal(categorize('Break', DEFAULTS), 'free');
  assert.equal(categorize('Coffee break', DEFAULTS), 'free');
});
import { ripple } from '../timeline.js';
import { setup } from './wiring.js';
const blk = (id, start, end, o = {}) => ({ id, title: id, type: 'block', start, end, movable: true, ...o });
test('ripple: later blocks slide just enough, a gap absorbs it, a locked block or an event stops it', () => {
  const day = [blk('A', 540, 600), blk('B', 600, 660), blk('C', 660, 690), blk('D', 750, 780)];
  const r = ripple({ id: 'A', start: 570, end: 630 }, day);
  assert.deepEqual(r.pushes.map((p) => [p.id, p.to.start, p.to.end]), [['B', 630, 690], ['C', 690, 720]]); assert.equal(r.blockedBy, null, 'D is clear: the gap took the rest');
  assert.equal(ripple({ id: 'A', start: 570, end: 630 }, [blk('A', 540, 600), blk('B', 600, 660, { fixed: true })]).blockedBy, 'B');
  assert.equal(ripple({ id: 'A', start: 570, end: 630 }, [blk('A', 540, 600), { id: 'E', title: 'Dentist', type: 'event', start: 600, end: 630 }]).blockedBy, 'Dentist');
  assert.equal(ripple({ id: 'A', start: 1380, end: 1430 }, [blk('A', 1300, 1350), blk('B', 1400, 1439)]).blockedBy, 'the end of the day');
  assert.deepEqual(ripple({ id: 'A', start: 540, end: 600 }, day).pushes, [], 'nothing overlaps: nothing moves');
});
test('move and push: one call, one Undo for every block it moved; a locked block is never moved', async () => {
  const S = setup(); await S.saveDay('Monday', [{ start: '10:00', end: '11:00', activity: 'Deep work' }, { start: '11:00', end: '12:00', activity: 'Study' }, { start: '12:00', end: '12:30', activity: 'Laundry' }]);
  const D = '2026-12-14', get = async (t) => (await S.day(D)).blocks.find((b) => b.title === t);
  const deep = await get('Deep work'), r = await S.moveAndPush(D, deep.id, { start: 630, end: 690 });
  assert.match(r.msg, /2 blocks later/); assert.deepEqual([(await get('Study')).startHM, (await get('Laundry')).startHM], ['11:30', '12:30']);
  await r.undo(); assert.deepEqual([(await get('Deep work')).startHM, (await get('Study')).startHM, (await get('Laundry')).startHM], ['10:00', '11:00', '12:00']);
  await S.saveDay('Monday', [{ start: '10:00', end: '11:00', activity: 'Deep work' }, { start: '11:00', end: '12:00', activity: 'Study', fixed: true }]);
  const d2 = await get('Deep work'), n = await S.moveAndPush(D, d2.id, { start: 630, end: 690 }); assert.equal(n.error, 'nothing'); assert.match(n.message, /Study stays put/);
  assert.equal((await get('Study')).startHM, '11:00');
});
test('category icon: your choice is saved, read back, and junk is refused (rating gap 10)', async () => {
  const S = setup(); const r = await S.catSave({ label: 'Piano', color: (await import('../extras.js')).PALETTE[0][1], words: 'piano', icon: 'notebook-pen' }); assert.ok(!r.error, r.message);
  const c = (await S.categories()).cats.find((x) => x.label === 'Piano'); assert.equal(iconOf(c), 'notebook-pen');
  await S.catSave({ key: 'work', label: 'Work', color: (await import('../extras.js')).PALETTE[1][1], words: 'work', icon: '<script>' });
  assert.equal(iconOf((await S.categories()).cats.find((x) => x.key === 'work')), 'target');
});
