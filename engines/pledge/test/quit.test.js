// Quit pledges (rating gap 5): days since the last slip, money and time back. Made-up pledges only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quitTally, cleanSave, minutesText } from '../quit.js';
import { device, mk } from './helpers.js';

test('the tally counts kept days, the days since the last slip, and what they gave back', () => {
  const v = { quit: true, start: '2026-12-01', slips: { '2026-12-05': 1 }, log: { '2026-12-01': 1, '2026-12-02': 1, '2026-12-03': 1, '2026-12-04': 1, '2026-12-06': 1, '2026-12-07': 1 }, save: { money: 4.5, minutes: 30 } };
  assert.deepEqual(quitTally(v, '2026-12-08'), { since: 3, fromStart: false, slips: 1, kept: 6, money: 27, minutes: 180 });
  assert.equal(quitTally({ ...v, slips: {} }, '2026-12-08').since, 7);
  assert.equal(quitTally({ ...v, slips: {} }, '2026-12-08').fromStart, true);
  assert.equal(quitTally({ ...v, save: null }, '2026-12-08').money, null);
  assert.equal(quitTally({ quit: false }, '2026-12-08'), null);
  // a slip after today (a wrong clock) is not the last slip
  assert.equal(quitTally({ ...v, slips: { '2026-12-20': 1 } }, '2026-12-08').fromStart, true);
});
test('the form values are cleaned: blanks, commas, negatives and huge numbers', () => {
  assert.equal(cleanSave({ money: '', minutes: '' }), null); assert.equal(cleanSave(null), null);
  assert.deepEqual(cleanSave({ money: '3,50', minutes: '20.4' }), { money: 3.5, minutes: 20 });
  assert.deepEqual(cleanSave({ money: '-2', minutes: '99999' }), { minutes: 1440 });
  assert.equal(minutesText(45), '45 min'); assert.equal(minutesText(95), '1 h 35 min'); assert.equal(minutesText(600), '10 h'); assert.equal(minutesText(0), '0 min');
});
test('the engine keeps the cost on quit pledges only, and Undo puts it back', async () => {
  const d = device({ state: { date: '2026-12-14', min: 600 } }), e = d.engine; await e.load();
  const a = await e.add(mk({ title: 'No takeaway', quit: true, save: { money: '6', minutes: '' } })); assert.deepEqual(e.raw(a.id).save, { money: 6 });
  const t = quitTally(e.get(a.id), '2026-12-14'); assert.equal(t.kept, 6); assert.equal(t.money, 36); assert.equal(t.since, 6);
  const ed = await e.edit(a.id, { save: { money: '', minutes: '' } }); assert.equal(e.raw(a.id).save, null); await ed.undo(); assert.deepEqual(e.raw(a.id).save, { money: 6 });
  const b = await e.add(mk({ title: 'Read', save: { money: 5 } })); assert.equal('save' in e.raw(b.id), false);
});
