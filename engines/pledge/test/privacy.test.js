// Privacy: a partner only ever receives what the owner chose (the redacted `pledgeShares` record); the pledge record itself is never read by anyone else.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { device, mk } from './helpers.js';

const pair = () => { const server = device().server; return { server, ann: device({ server, uid: 'ann', permit: () => true }), bo: device({ server, uid: 'bo', permit: () => true }) }; };
const shareOf = async (d, id) => (await d.store.query('pledgeShares', [], { owner: 'ann', source: 'server' })).find((r) => r.id === id);

test('names off (the default): the supporter gets "A pledge", no prize name, and none of the private fields', async () => {
  const { ann, bo } = pair(); await ann.engine.load();
  const a = await ann.engine.add(mk({ title: 'Weigh in daily', why: 'secret why', prize: { name: 'Spa day', url: 'https://x.test', image: 'data:image/png;base64,AAAA' } }));
  await ann.engine.tick(a.id, '2026-12-14', { note: 'private note' }); await ann.engine.invite(a.id, 'bo', 'supporter');
  const r = await shareOf(bo, a.id); assert.equal(r.title, 'A pledge'); assert.equal(r.prize, '');
  const text = JSON.stringify(r); for (const bad of ['Weigh in', 'secret why', 'Spa day', 'private note', 'x.test', 'base64', 'notes', 'vals', 'src']) assert.ok(!text.includes(bad), bad);
  assert.deepEqual((await bo.engine.invites())[0].title, 'A pledge');
  await bo.engine.answer(a.id, 'ann', true); await ann.engine.load(); assert.equal((await bo.engine.supporting())[0].view.title, 'A pledge'); assert.equal((await bo.engine.supporting())[0].view.prize, '');
});
test('names on: the title and prize name are shared, and turning it off again hides them again', async () => {
  const { ann, bo } = pair(); await ann.engine.load(); const a = await ann.engine.add(mk({ title: 'Read daily', prize: { name: 'Movie night' } })); await ann.engine.invite(a.id, 'bo', 'supporter');
  const on = await ann.engine.setSettings({ shareTitles: true }); let r = await shareOf(bo, a.id); assert.equal(r.title, 'Read daily'); assert.equal(r.prize, 'Movie night');
  await on.undo(); r = await shareOf(bo, a.id); assert.equal(r.title, 'A pledge'); assert.equal(r.prize, '');
  await ann.engine.setSettings({ shareTitles: true }); await ann.engine.edit(a.id, { hideTitle: true }); r = await shareOf(bo, a.id); assert.equal(r.title, 'A pledge');   // a pledge marked hidden stays hidden
});
test('the partner cannot read the pledge itself, and a pledge nobody helps with has no share record', async () => {
  const server = device().server, ann = device({ server, uid: 'ann', permit: () => true }), bo = device({ server, uid: 'bo', permit: (act, kind) => kind === 'pledgeShares' });
  await ann.engine.load(); const a = await ann.engine.add(mk()); const alone = await ann.engine.add(mk({ title: 'Solo' }));
  await assert.rejects(() => bo.store.get({ kind: 'pledges', id: a.id, owner: 'ann' })); assert.equal(await shareOf(bo, alone.id), undefined);
  await ann.engine.invite(a.id, 'bo'); assert.ok(await shareOf(bo, a.id)); assert.equal(await shareOf(bo, alone.id), undefined);
});
test('stopping or deleting empties the share record; ticks keep the streak current', async () => {
  const { ann, bo } = pair(); await ann.engine.load(); const a = await ann.engine.add(mk({ title: 'Walk' })); await ann.engine.invite(a.id, 'bo');
  await ann.engine.tick(a.id, '2026-12-14'); let r = await shareOf(bo, a.id); assert.equal(r.tickedToday, true); assert.ok(r.streak >= 1);
  await ann.engine.stopSupport(a.id); r = await shareOf(bo, a.id); assert.equal(r.active, false); assert.equal(r.supporter, null); assert.equal(r.title, '');
  await ann.engine.invite(a.id, 'bo'); assert.equal((await shareOf(bo, a.id)).active, true); await ann.engine.remove(a.id); assert.equal((await shareOf(bo, a.id)).active, false);
});
test('a referee confirms a claim through the share record and the owner app applies it', async () => {
  const { ann, bo } = pair(); await ann.engine.load(); const a = await ann.engine.add(mk({ length: 2, start: '2026-12-13', misses: 0, prize: { name: 'Treat' } }));
  await ann.engine.tick(a.id, '2026-12-13'); await ann.engine.tick(a.id, '2026-12-14'); await ann.engine.invite(a.id, 'bo', 'referee'); await bo.engine.answer(a.id, 'ann', true); await ann.engine.load();
  assert.equal((await ann.engine.claim(a.id)).waiting, true); assert.equal((await shareOf(bo, a.id)).claim, 'awaiting');
  assert.equal((await bo.engine.confirm(a.id, true, 'ann')).ok, true); assert.equal(ann.engine.calc(ann.engine.raw(a.id)).status, 'earned'); await ann.engine.load();
  assert.equal(ann.engine.calc(ann.engine.raw(a.id)).status, 'claimed'); assert.equal((await bo.engine.confirm(a.id, true, 'ann')).error, 'nothing');
});
test('migration: a pledge shared before the share record existed gets its record at the next load, with names off', async () => {
  const { ann, bo } = pair(); await ann.store.create('pledges', { title: 'Old shared one', kind: 'own', mode: 'days', days: [0, 1, 2, 3, 4, 5, 6], start: '2026-12-13', length: 14, misses: 2, log: {}, supporter: { uid: 'bo', role: 'supporter', state: 'agreed', since: 1 }, squad: true }, { id: 'old1' });
  assert.equal(await shareOf(bo, 'old1'), undefined); await ann.engine.load(); const r = await shareOf(bo, 'old1'); assert.equal(r.title, 'A pledge'); assert.equal(r.supporter.state, 'agreed'); assert.equal(r.squad, true);
  assert.equal((await bo.engine.supporting()).length, 1); assert.equal((await bo.engine.squad()).find((x) => x.uid === 'ann').due, 1);
});
test('only the person a pledge names is heard: an answer written by anyone else is cleared, not applied', async () => {
  const { ann, bo } = pair(); await ann.engine.load(); const a = await ann.engine.add(mk({ length: 2, start: '2026-12-13', misses: 0 }));
  await ann.engine.tick(a.id, '2026-12-13'); await ann.engine.tick(a.id, '2026-12-14'); await ann.engine.invite(a.id, 'bo', 'referee');
  for (const forged of [{ reply: 'yes' }, { reply: 'yes', replyBy: 'cy' }]) {
    await bo.store.update({ kind: 'pledgeShares', id: a.id, owner: 'ann' }, forged); await ann.engine.load();
    assert.equal(ann.engine.raw(a.id).supporter.state, 'invited'); const r = await shareOf(bo, a.id); assert.equal(r.reply, null); assert.equal(r.replyBy, null);
  }
  await bo.engine.answer(a.id, 'ann', true); await ann.engine.load(); assert.equal(ann.engine.raw(a.id).supporter.state, 'agreed');
  assert.equal((await ann.engine.claim(a.id)).waiting, true);
  await bo.store.update({ kind: 'pledgeShares', id: a.id, owner: 'ann' }, { claimReply: 'ok', claimReplyBy: 'cy' }); await ann.engine.load();
  assert.equal(ann.engine.calc(ann.engine.raw(a.id)).status, 'earned');
  assert.equal((await bo.engine.confirm(a.id, true, 'ann')).ok, true); await ann.engine.load(); assert.equal(ann.engine.calc(ann.engine.raw(a.id)).status, 'claimed');
});
