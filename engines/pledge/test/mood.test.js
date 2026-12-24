// Mood on check-in (rating gap 7). Made-up pledges.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moodSummary, moodWord, cleanMood } from '../mood.js';
import { device, mk } from './helpers.js';
import { view } from '../share.js';

test('words, cleaning and the summary in plain words', () => {
  assert.equal(moodWord(4), 'Good'); assert.equal(cleanMood('5'), 5); assert.equal(cleanMood(9), null); assert.equal(cleanMood('x'), null);
  const p = { log: { '2026-12-10': 1, '2026-12-11': 1, '2026-12-13': 1 }, moods: { '2026-12-10': 5, '2026-12-11': 4, '2026-12-12': 2, '2026-12-13': 5, '2026-10-01': 1 } };
  const s = moodSummary(p, '2026-12-14'); assert.equal(s.n, 4); assert.equal(s.line, 'You feel better on the days you keep it.'); assert.equal(s.word, 'Good');
  assert.equal(moodSummary({ moods: { '2026-12-13': 3 } }, '2026-12-14'), null);
  assert.equal(moodSummary({ log: {}, moods: { '2026-12-11': 3, '2026-12-12': 3, '2026-12-13': 3 } }, '2026-12-14').line, 'Mostly okay lately.');
});
test('the engine keeps one word a day, the same word clears it, Undo puts it back, and no partner view carries it', async () => {
  const d = device({ state: { date: '2026-12-14', min: 600 } }), e = d.engine; await e.load(); const a = await e.add(mk());
  const r = await e.mood(a.id, '2026-12-14', 4); assert.equal(r.on, true); assert.equal(e.raw(a.id).moods['2026-12-14'], 4);
  const c = await e.mood(a.id, '2026-12-14', 4); assert.equal(c.on, false); assert.equal((e.raw(a.id).moods || {})['2026-12-14'], undefined);
  await c.undo(); assert.equal(e.raw(a.id).moods['2026-12-14'], 4); assert.equal((await e.mood(a.id, '2026-12-14', 0)).on, false);
  assert.ok(!JSON.stringify(view({ ...e.raw(a.id), moods: { x: 5 } }, '2026-12-14', { level: 'edit', titles: true })).includes('moods'));
});
