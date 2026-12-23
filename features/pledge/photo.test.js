// PLG-029: the prize photo has a preview and a Remove button, in the form and for a saved pledge, with Undo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../core/bus/bus.js';
import { createDevPledge } from './dev.js';
import { SHEETS, blank, fromRow } from './sheets-edit.js';

const IMG = 'data:image/jpeg;base64,AAAA';
test('the form shows the photo with a Remove button, and none without a photo', async () => {
  const d = await createDevPledge({ bus: createBus({ strict: false }), today: () => '2026-12-13', nowMin: () => 600 }), m = d.model;
  const f = { ...blank('2026-12-13'), title: 'Read' }; f.prize.image = IMG;
  const withPhoto = SHEETS.new(m, { form: f }).b; assert.match(withPhoto, /class="prize-img"/); assert.match(withPhoto, /p\.f\.rmphoto/); assert.match(withPhoto, /Change photo/);
  f.prize.image = ''; const without = SHEETS.new(m, { form: f, more: true }).b; assert.ok(!/p\.f\.rmphoto/.test(without)); assert.match(without, /Add a photo/);
});
test('Remove photo on a saved pledge clears it, and Undo brings it back', async () => {
  const d = await createDevPledge({ bus: createBus({ strict: false }), today: () => '2026-12-13', nowMin: () => 600 }), e = d.engine;
  const a = await e.add({ title: 'Photo pledge', kind: 'own', days: [0, 1, 2, 3, 4, 5, 6], length: 14, start: '2026-12-13', prize: { name: 'Shoes', image: IMG } }); assert.equal(e.raw(a.id).prize.image, IMG);
  const r = await e.clearPhoto(a.id); assert.ok(!r.error); assert.equal(e.raw(a.id).prize.image, ''); assert.equal(e.raw(a.id).prize.name, 'Shoes'); assert.equal(fromRow(e.raw(a.id)).prize.image, '');
  await r.undo(); assert.equal(e.raw(a.id).prize.image, IMG);
});
