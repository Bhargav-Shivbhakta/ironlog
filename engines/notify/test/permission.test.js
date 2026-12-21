import test from 'node:test'; import assert from 'node:assert/strict';
import { requestPermission, permissionState } from '../permission.js';
test('plugin first, then the browser, else none', async () => {
  assert.equal(await requestPermission({ plugin: { requestPermissions: async () => ({ display: 'granted' }) }, win: {} }), 'granted');
  assert.equal(await requestPermission({ plugin: { requestPermissions: async () => ({ display: 'denied' }) }, win: {} }), 'denied');
  let asked = 0; const win = { Notification: { permission: 'default', requestPermission: async () => { asked++; return 'granted'; } } };
  assert.equal(await requestPermission({ win }), 'granted'); assert.equal(asked, 1);
  assert.equal(await requestPermission({ win: { Notification: { permission: 'denied', requestPermission: async () => 'granted' } } }), 'denied');
  assert.equal(await requestPermission({ win: {} }), 'none');
  assert.equal(permissionState({ win }), 'ask'); assert.equal(permissionState({ win: {} }), 'none');
});
