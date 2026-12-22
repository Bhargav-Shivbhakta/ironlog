import test from 'node:test';
import assert from 'node:assert/strict';
import { createDevStore } from '../integration/dev-store.js';
import * as P from './settings-prefs.js';
import { startLookSync } from './look-sync.js';

const wipe = () => { for (const k of [...Object.values(P.SYNCED).flat(), 'lookOwner', 'dirty.look', 'dirty.look-icons', 'dirty.look-photo']) P.adopt(k, null); P.onLookChange(null); };
const rec = (store, id) => store.get({ kind: 'settings', id });

test('the device choices go to the account, changes follow, and another device takes them', async () => {
  wipe(); const { store } = createDevStore({ permit: () => false });
  P.set('theme', 'dark'); P.setJSON('icons', { diet: { icon: 'apple' } });
  const s = await startLookSync({ store, uid: 'a' });
  assert.equal((await rec(store, 'look')).theme, 'dark'); assert.match((await rec(store, 'look-icons')).icons, /apple/);
  P.set('wallpaper', 'tide'); await s.settled(); assert.equal((await rec(store, 'look')).wallpaper, 'tide'); assert.equal(P.get('dirty.look'), null);
  wipe(); const other = await startLookSync({ store, uid: 'a' });                                   // a second device: nothing saved on it
  assert.equal(other.changed, true); assert.equal(P.get('theme'), 'dark'); assert.equal(P.get('wallpaper'), 'tide');
});
test('the account wins over a stale copy; a change made here and not yet saved wins over the account', async () => {
  wipe(); const { store } = createDevStore({ permit: () => false });
  await store.create('settings', { theme: 'auto' }, { id: 'look' });
  P.adopt('theme', 'light'); P.adopt('lookOwner', 'a'); await startLookSync({ store, uid: 'a' }); assert.equal(P.get('theme'), 'auto');
  P.onLookChange(null); P.set('theme', 'dark'); await startLookSync({ store, uid: 'a' }); assert.equal((await rec(store, 'look')).theme, 'dark');
});
test('another account never receives the last one’s choices', async () => {
  wipe(); const { store } = createDevStore({ permit: () => false });
  P.set('theme', 'dark'); P.set('photo', 'data:image/jpeg;base64,AA'); P.adopt('lookOwner', 'a');
  const s = await startLookSync({ store, uid: 'b' });
  assert.equal(s.cleared, true); assert.equal(P.get('theme'), null); assert.equal(P.get('photo'), null); assert.equal(await rec(store, 'look'), null);
});
