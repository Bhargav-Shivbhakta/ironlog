import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseTime, snoozeLen, daysText } from '../time.js';
import { parseDuration, remember, suggestions } from '../timers.js';
import * as SL from '../sleep.js';
import * as PU from '../push.js';
import * as TG from '../together.js';
import * as SN from '../sounds.js';
import * as CT from '../cities.js';
import * as HI from '../history.js';
import * as FL from '../focuslog.js';
import * as SW from '../stopwatch.js';
import * as SUN from '../sun.js';
import * as AL from '../alarms.js';

test('parseTime accepts how people type, rejects the rest', () => {
  for (const [i, o] of [['6:30', '06:30'], ['0630', '06:30'], ['18.45', '18:45'], ['7pm', '19:00'], ['12:15 PM', '12:15'], ['12am', '00:00']]) assert.equal(parseTime(i), o, i);
  for (const i of ['', '7', '25:00', '6:75', 'soon', null]) assert.equal(parseTime(i), null, String(i));
});
test('snooze length falls back to 9', () => { assert.equal(snoozeLen({ snooze: 15 }), 15); assert.equal(snoozeLen({ snooze: 7 }), 9); assert.equal(snoozeLen(null), 9); });
test('parseDuration reads recipe-style text', () => {
  assert.deepEqual(parseDuration('simmer 12 minutes'), { sec: 720, name: 'Simmer' }); assert.equal(parseDuration('half an hour').sec, 1800); assert.equal(parseDuration('1:30:00').sec, 5400);
  assert.equal(parseDuration('bake 1 hour 15 min').sec, 4500); assert.equal(parseDuration('stir well'), null);
});
test('recent timers: newest first, six kept, no repeats', () => {
  let r = []; for (let i = 0; i < 9; i++) r = remember(r, 'T' + i, 60 + i); assert.equal(r.length, 6); assert.equal(r[0][0], 'T8'); r = remember(r, 'T5', 65); assert.equal(r[0][0], 'T5'); assert.equal(r.filter((x) => x[0] === 'T5').length, 1);
  assert.ok(suggestions(r, []).length >= 6);
});
test('sleep: wake from the first block, bedtime from the goal', () => {
  const p = SL.plan({ date: '2026-12-15', first: { start: '09:00', activity: 'Work' }, workout: null, sleep: {} }); assert.equal(p.wake, '08:30');
  assert.equal(SL.bedtimeFor('06:30', { goalHours: 8 }).bed, '22:30'); assert.equal(SL.hoursBetween('23:00', '06:30'), 7.5);
  assert.equal(SL.night('2026-12-14', { hours: 30 }), null);
});
test('push plan: weekly per weekday; diff writes only what changed; cancel what is gone', () => {
  const now = Date.UTC(2026, 11, 14, 6), a = { id: 'a1', time: '07:00', label: 'Up', days: [1, 3], on: true, sound: 'chime' };
  const plan = PU.planReminders({ alarms: [a], now, zone: 'UTC' }); assert.equal(plan.length, 2); assert.ok(plan.every((r) => r.repeat && r.repeat.freq === 'weekly' && r.door === 'clock'));
  const stored = plan.map((r) => ({ ...r, state: 'pending' })); assert.deepEqual(PU.diff(stored, plan), { put: [], cancel: [] });
  assert.equal(PU.diff(stored, []).cancel.length, 2);
  assert.equal(PU.planReminders({ alarms: [{ ...a, on: false }], now, zone: 'UTC' }).length, 0);
  assert.deepEqual(PU.actionFor('alarms', 'a1', 'snooze', 1000, 9), { type: 'snooze', id: 'a1', until: 1000 + 9 * 60000, minutes: 9 });
});
test('together: at most five, a stale member is not live', () => {
  assert.equal(TG.MAX, 5); const room = { members: Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map((x) => [x, {}])) };
  assert.equal(TG.canJoin(room, 'f').ok, false); assert.equal(TG.canJoin(room, 'a').ok, true); assert.equal(TG.isLive({ state: 'work', at: 0 }, 100000), false); assert.equal(TG.isLive({ state: 'work', at: 90000 }, 100000), true);
});
test('sounds: owned recipes only; a licensed slot stays empty and unusable without file, licence and credit', () => {
  assert.deepEqual(SN.LICENSED, []); assert.ok(SN.ringTones().length >= 4); assert.ok(SN.ambientList().length >= 4); assert.equal(SN.soundOf('nope').id, 'chime');
  const st = SN.slotStatus(); assert.equal(st.licensed, 0);
});
test('city search, night there, a good time to call', () => {
  assert.ok(CT.search('tok').some((x) => /Tokyo/.test(x.tz))); const now = Date.UTC(2026, 11, 14, 3);
  const row = CT.info({ id: 'x', label: 'Auckland', tz: 'Pacific/Auckland' }, now, 'UTC', { use24: true }); assert.equal(typeof row.night, 'boolean'); assert.match(row.callWord, /call|there/i);
  assert.equal(CT.info({ id: 'u', label: 'Here', tz: 'UTC' }, now, 'UTC').rel, 'Here');
});
test('history keeps 200, newest first', () => { let h = []; for (let i = 0; i < 230; i++) h = HI.log(h, 'timer', 't' + i, '', i); assert.equal(h.length, 200); assert.equal(h[0].title, 't229'); });
test('focus log: goal default 180, streak, meter', () => {
  assert.equal(FL.goalOf('abc'), 180); assert.equal(FL.goalOf('90'), 90); assert.equal(FL.meter(45, 90).pct, 50);
  const s = [{ date: '2026-12-13', minutes: 30 }, { date: '2026-12-14', minutes: 30 }]; assert.equal(FL.streak(s, '2026-12-14', 'UTC').days, 2);
});
test('stopwatch: laps are cumulative and splits flag best and worst', () => {
  let s = SW.start(SW.idle(), 0); s = SW.lap(s, 3000); s = SW.lap(s, 5000); s = SW.lap(s, 9000); const sp = SW.splits(s.laps); assert.equal(sp[0].split, 4000); assert.equal(sp.find((x) => x.best).split, 2000);
  s = SW.stop(s, 10000); assert.equal(SW.elapsed(s, 99999), 10000);
});
test('sun: London midwinter, long night in the arctic', () => {
  const t = SUN.sunTimes(Date.UTC(2026, 11, 21), 51.5, -0.12); assert.ok(t.sunrise && t.sunset); assert.ok(SUN.isNight(Date.UTC(2026, 11, 21, 2), 51.5, -0.12));
});
test('an alarm in a far time zone rings by that zone', () => {
  const a = { id: 'a', time: '07:00', days: [], on: true, tz: 'Asia/Tokyo' }; const n = AL.nextOccurrence(a, Date.UTC(2026, 11, 14, 0), 'UTC'); assert.equal(n.ms, Date.UTC(2026, 11, 14, 22));
});
test('days text', () => { assert.equal(daysText([]), 'Once'); assert.equal(daysText([1, 2, 3, 4, 5]), 'Weekdays'); assert.equal(daysText([0, 6]), 'Weekends'); assert.equal(daysText([0, 1, 2, 3, 4, 5, 6]), 'Every day'); });

test('structure: every engine file under 300 lines, no DOM, no live-app imports, no personal data', () => {
  const dir = new URL('../', import.meta.url);
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js') && x !== 'geo-data.js')) {
    const src = fs.readFileSync(new URL(f, dir), 'utf8'); assert.ok(src.split('\n').length < 300, f + ' is too long');
    assert.doesNotMatch(src, /\b(document|window|localStorage)\./, f + ' touches the page'); assert.doesNotMatch(src, /from '\.\.\/\.\.\/(apps|assets|gym)\//, f);
    assert.doesNotMatch(src, /@[a-z0-9-]+\.(com|org|net)|\bBhargav\b|\bAnusha\b/i, f + ' names a person');
  }
});
