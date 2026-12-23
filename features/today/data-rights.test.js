// "Export my data" (features/today/data-rights.js): the states of users/{uid}/account/export, including a failed run (launch audit B6).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDataRights } from './data-rights.js';

const withRec = async (rec) => { const d = createDataRights({ identity: { me: () => ({ uid: 'u1' }) } }); await d.load({ store: { system: { getDoc: async () => rec } } }); return d.exportBlock(1000); };
test('export block: ready shows the link, queued says it is being made, failed says so plainly and offers to try again', async () => {
  assert.match(await withRec({ status: 'ready', url: 'https://x.example/f', expiresAt: 2000, mailed: false }), /Download your file/);
  assert.match(await withRec({ status: 'queued' }), /being made/);
  const failed = await withRec({ status: 'failed', code: 'storage.signingRefused' });
  assert.match(failed, /could not make your file/i); assert.match(failed, /data-act="a\.export"/); assert.doesNotMatch(failed, /Download your file/);
});
