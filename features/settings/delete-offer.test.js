import test from 'node:test';
import assert from 'node:assert/strict';
import { offerExport, OFFER } from './delete-offer.js';
test('delete account: the data is offered first; downloading stops the deletion, continuing goes on to the final question', async () => {
  const asked = []; let exported = 0;
  assert.equal(await offerExport({ ask: async (d) => { asked.push(d); return true; }, exportData: async () => { exported++; } }), false);
  assert.equal(exported, 1); assert.deepEqual(asked[0], { title: OFFER.title(), body: OFFER.body(), confirm: 'Download my data', cancel: 'Continue to delete' });
  assert.equal(await offerExport({ ask: async () => false, exportData: async () => { exported++; } }), true); assert.equal(exported, 1);
});
