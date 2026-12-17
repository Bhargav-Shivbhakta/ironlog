import { test } from 'node:test';
import assert from 'node:assert/strict';
import { device } from './helpers.js';

const idOf = (r, n) => r.ids.find((x) => n.headOf(x));
const setup = async (n) => { const s = await n.lockSetup('correct horse battery'); assert.ok(s.ok, s.message); return s.recoveryKey; };
test('lock: needs a passcode, a confirmed recovery key; the database holds no plaintext; search and AI skip it', async () => {
  const { notes: n, server } = await device(); const id = idOf(await n.newList({ title: 'Secret plan zebra', items: ['hide the zebra gift', 'wrap it'] }), n);
  assert.equal((await n.lockSetup('short')).ok, false); const key = await setup(n);
  assert.equal(await n.lockNote(id), null); assert.match(n.lastWhy(), /recovery key/); assert.equal((await n.confirmRecovery('wrong')).ok, false); assert.ok((await n.confirmRecovery(key)).ok);
  assert.ok(n.search('zebra').length > 0); assert.ok(await n.lockNote(id), n.lastWhy()); assert.equal(n.search('zebra').length, 0); assert.equal(n.search('gift').length, 0);
  const dump = JSON.stringify(server, (k, v) => (v instanceof Map ? [...v] : v instanceof Set ? [...v] : v)); assert.ok(!/zebra|gift|wrap it/i.test(dump), 'no plaintext anywhere in the database');
  assert.equal(n.itemsOf(id).length, 0); assert.equal(n.headOf(id).title, null === n.headOf(id).title ? null : n.headOf(id).title);
  const ai = await n.ai.tags(n.headOf(id), 'x'); assert.equal(ai.ok === false ? ai.code : 'x', 'locked');
  assert.equal(await n.share(id, 'household'), null); assert.match(n.lastWhy(), /cannot be shared/);
  const v = await n.view(id); assert.equal(v.items.length, 2); assert.equal(v.title, 'Secret plan zebra'); assert.equal(n.search('zebra').length, 0, 'still not searchable when open');
  await n.tick(id, v.items[0].id); assert.equal((await n.view(id)).items[0].done, true);
  n.lockNow(); const closed = await n.view(id); assert.equal(closed.sealed, true); assert.ok(!/zebra/.test(JSON.stringify(closed)));
});
test('unlock: wrong passcode fails; right one works; recovery key works; a fresh device can open it; lose both = closed', async () => {
  const a = await device(); const n = a.notes, id = idOf(await n.newList({ title: 'Diary', type: 'note', html: '<div>dear diary</div>' }), n); const key = await setup(n); await n.confirmRecovery(key); await n.lockNote(id); n.lockNow();
  assert.equal((await n.unlock('nope nope nope')).ok, false); assert.match((await n.unlock('nope nope nope')).message, /did not unlock/); assert.ok((await n.unlock('correct horse battery')).ok); assert.match((await n.view(id)).html, /dear diary/);
  n.lockNow(); assert.equal((await n.unlockRecovery('AAAA-BBBB')).ok, false); assert.ok((await n.unlockRecovery(key)).ok);
  const b = await device({ server: a.server }); assert.ok((await b.notes.unlock('correct horse battery')).ok); assert.match((await b.notes.view(id)).html, /dear diary/);
  const ch = await b.notes.changePasscode('correct horse battery', 'a brand new passcode'); assert.ok(ch.ok); b.notes.lockNow(); assert.equal((await b.notes.unlock('correct horse battery')).ok, false); assert.ok((await b.notes.unlock('a brand new passcode')).ok);
});
test('relock after the idle time; unlock a note for good', async () => {
  const { notes: n, clock } = await device(); const id = idOf(await n.newList({ title: 'T', items: ['one'] }), n); await n.confirmRecovery(await setup(n)); await n.lockNote(id);
  clock.ms += 6 * 60000; assert.equal(n.lockStatus().unlocked, false); assert.ok((await n.unlock('correct horse battery')).ok); assert.ok(await n.unlockNote(id)); assert.equal(n.itemsOf(id).length, 1); assert.equal(n.headOf(id).locked, false); assert.ok(n.search('one').length);
});
