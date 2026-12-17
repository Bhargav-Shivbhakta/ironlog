// Golden: the new parser gives the same answer as the live parse() on every phrase, in four time zones, on days that matter (month ends, a leap day, clock changes).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse as parseNew } from '../parse.js';
import { live, haveLive, LIVE_PEOPLE, inZone } from './live.js';
import { PHRASES, TASKS, LISTS } from './corpus.js';
import { compareParse } from './golden.js';

test('parser: same as the live parser on every phrase, 4 zones, 10 days', { skip: !haveLive }, () => {
  const { n, bad } = compareParse(parseNew);
  assert.ok(n > 8000, 'compared ' + n);
  assert.deepEqual(bad.slice(0, 3), [], bad.length + ' of ' + n + ' differ; first three shown');
});
test('parser: people are the household, not two fixed names: made-up names give the same answers', { skip: !haveLive }, () => {
  const L = live(), PEOPLE = [{ id: 'p1', name: 'Priya', aliases: ['pri'] }, { id: 'p2', name: 'Dev', aliases: [] }], bad = [];
  const map = (s) => s.replace(/anusha/gi, (x) => (x[0] === 'A' ? 'Priya' : 'priya')).replace(/\banu\b/gi, 'pri').replace(/bhargav/gi, (x) => (x[0] === 'B' ? 'Dev' : 'dev'));
  inZone('UTC', () => { const now = new Date(2026, 11, 14, 9, 40);
    for (const text of PHRASES.filter((t) => /anusha|anu\b|bhargav/i.test(t))) {
      const a = L.parse(text, { now, me: 'Bhargav', lists: LISTS, tasks: TASKS }), b = parseNew(map(text), { today: '2026-12-14', nowMin: 580, me: 'p2', people: PEOPLE, lists: LISTS, tasks: TASKS });
      const who = a.who === 'Anusha' ? 'p1' : a.who === 'Bhargav' ? 'p2' : a.who;
      if (a.title.replace(/anusha/gi, 'Priya').replace(/bhargav/gi, 'Dev').toLowerCase() !== b.title.toLowerCase() || who !== b.who || a.due !== b.due || a.shared !== b.shared || a.pri !== b.pri) bad.push({ text, a: a.title + '|' + a.who, b: b.title + '|' + b.who });
    } });
  assert.deepEqual(bad.slice(0, 3), []);
});
test('parser: with nobody in the household, "for anusha" is just words', () => {
  const r = parseNew('Pay rent for anusha tomorrow', { today: '2026-12-14', nowMin: 0, people: [] });
  assert.equal(r.who, null); assert.match(r.title, /anusha/i); assert.equal(r.due, '2026-12-15');
});
test('parser: new phrases (no live answer to compare): every other / second friday', () => {
  const r = parseNew('Water plants every other friday', { today: '2026-12-14', nowMin: 0 });
  assert.equal(r.repeat, 'everyNDays'); assert.equal(r.freqDays, 14); assert.equal(r.repWd, 5); assert.equal(r.due, '2026-12-18'); assert.equal(r.title, 'Water plants');
  assert.equal(parseNew('Swim every second tuesday', { today: '2026-12-14', nowMin: 0 }).freqDays, 14);
});
test('parser: "in 2 hours" is wall-clock arithmetic, also across midnight and a clock change', () => {
  const r = parseNew('Stretch in 2 hours', { today: '2026-03-08', nowMin: 23 * 60 + 30 });
  assert.equal(r.due, '2026-03-09'); assert.equal(r.time, '01:30');
});
test('parser: chips have an icon and no emoji', () => {
  const r = parseNew('Call jo #home @phone !3 tomorrow 6pm every week', { today: '2026-12-14', nowMin: 0, lists: LISTS });
  for (const c of r.chips) { assert.ok(c.icon, c.k); assert.doesNotMatch(c.label, /[\u{1F300}-\u{1FAFF}\u2190-\u21FF\u23F1\u25B6\u26D3]/u); }
});
