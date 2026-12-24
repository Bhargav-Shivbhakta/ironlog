// Rating gap 5 (2026-12-23): Today's list shows the time now. A line above the next thing when nothing is on; a filling bar under the block on now.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dayList } from './widget-views.js';

const B = (id, start, end, state, o = {}) => ({ id, date: '2026-12-14', title: id, type: 'block', cat: 'work', start, end, startHM: '', endHM: '', state, ...o });
const model = (now, items) => ({ b: { now, today: '2026-12-14', settings: {}, days: [{ date: '2026-12-14', items }] }, items: () => items, linkedOf: () => ({}) });

test('between two blocks: one line, above the next one', () => {
  const its = [B('Study', 480, 525, 'missed'), B('Deep', 540, 660, 'next'), B('Lunch', 750, 795, 'next')], h = dayList(model(530, its), 0, 8);
  assert.equal((h.match(/nowedge/g) || []).length, 1); assert.match(h, /class="wl [^"]*nowedge[^"]*"><[^]*?Deep/);
  assert.doesNotMatch(h, / prog/);
});
test('a block on now: a bar that shows how far it has gone, and no line', () => {
  const its = [B('Study', 480, 525, 'done', { done: true }), B('Deep', 540, 660, 'now'), B('Lunch', 750, 795, 'next')], h = dayList(model(570, its), 0, 8);
  assert.match(h, /now[^"]* prog" style="--p:0\.250"/); assert.doesNotMatch(h, /nowedge/);
});
test('before the first or after the last block, and on other days: no line', () => {
  const its = [B('Deep', 540, 660, 'next'), B('Lunch', 750, 795, 'next')];
  assert.doesNotMatch(dayList(model(300, its), 0, 8), /nowedge/, 'the first row is already the next thing');
  assert.doesNotMatch(dayList(model(900, [B('Deep', 540, 660, 'past'), B('Lunch', 750, 795, 'past')]), 0, 8), /nowedge/);
  assert.doesNotMatch(dayList(model(700, its), 1, 8), /nowedge/, 'tomorrow has no now');
});
test('timed steps (rating gap 8): the row says which step is on and how long is left; the sheet draws a ring for it', async () => {
  const { stepRing } = await import('./sheets.js'), { stepAt } = await import('../../engines/schedule/remind.js');
  const steps = [{ title: 'Shower', minutes: 10 }, { title: 'Get dressed', minutes: 10 }, { title: 'Coffee', minutes: 10 }];
  const its = [B('Morning', 420, 450, 'now', { steps })], h = dayList(model(433, its), 0, 8);
  assert.match(h, /Now · Get dressed · 7 min left/);
  const ring = stepRing(stepAt(steps, 13)); assert.match(ring, /Step 2 of 3: Get dressed, 7 min left/); assert.match(ring, /stroke-dashoffset="(\d+\.\d)"/);
  const off = +ring.match(/stroke-dashoffset="(\d+\.\d)"/)[1], full = 2 * Math.PI * 26; assert.ok(Math.abs(off - full * 0.3) < 0.2, 'the ring is 70% full with 7 of 10 min left');
  assert.match(dayList(model(460, [B('Morning', 420, 480, 'now', { steps })]), 0, 8), /Now · 20 min left/, 'after the last step: the block\'s own time');
});
