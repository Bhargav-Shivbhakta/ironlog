// Gap 12 (Notes rating 2026-12-23): version history of a note's text: earlier text kept at most every 10 minutes, brought back with Undo; none for locked notes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { device } from './helpers.js';

test('earlier text is kept every 10 minutes of editing and can be brought back, with Undo', async () => {
  const { notes: E, clock } = await device();
  const id = (await E.newList({ title: 'Speech', type: 'note', html: '<div>first draft</div>' })).ids.find((x) => E.headOf(x));
  await E.setHtml(id, '<div>second draft</div>'); clock.ms += 60000; await E.setHtml(id, '<div>second draft, longer</div>');
  assert.deepEqual(E.versions(id).map((v) => v.text), ['first draft']);              // one version for the first 10 minutes
  clock.ms += 11 * 60000; await E.setHtml(id, '<div>third draft</div>');
  assert.deepEqual(E.versions(id).map((v) => v.text), ['second draft, longer', 'first draft']);
  const r = await E.restoreVersion(id, E.versions(id).find((v) => v.text === 'first draft').id); assert.equal(r.msg, 'Brought back the earlier text');
  assert.equal(E.headOf(id).html, '<div>first draft</div>'); await r.undo(); assert.equal(E.headOf(id).html, '<div>third draft</div>');
  assert.equal(await E.restoreVersion(id, 'nope'), null);
});
test('with history off no versions are kept', async () => {
  const { notes: E } = await device();
  const id = (await E.newList({ title: 'Plan', type: 'note', html: '<div>a</div>' })).ids.find((x) => E.headOf(x));
  await E.setSettings({ history: false }); await E.setHtml(id, '<div>b</div>'); assert.deepEqual(E.versions(id), []);
});
// Gap 10 (Notes rating 2026-12-23): the daily note
test('the daily note: made once a day with the date as its title; the same note all day; Undo takes it away', async () => {
  const { notes: E, clock } = await device({ today: '2026-12-23' });
  const a = await E.dailyNote(); assert.equal(E.headOf(a.id).title, 'Wed 23 Dec 2026'); assert.equal(a.made.msg, "Made today's note");
  const b = await E.dailyNote(); assert.equal(b.id, a.id); assert.equal(b.made, null);
  clock.today = '2026-12-24'; const c = await E.dailyNote(); assert.notEqual(c.id, a.id); assert.equal(E.headOf(c.id).title, 'Thu 24 Dec 2026');
  await c.made.undo(); assert.equal(E.heads().some((h) => h.id === c.id), false);
});
