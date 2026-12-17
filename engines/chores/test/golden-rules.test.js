// Golden: due dates, status, labels, pills, Schedule-sync and sorting equal the live apps/chores.html, in three device time zones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLive, haveLive, fakeDate, localKey, localHHMM } from './live.js';
import { nextDueFor, statusFor, freqLabel, statusPillInfo, weekParity, dueSorter, isDueTodayByScheduleSync, scheduleHasKeywordOn, isSnoozed, doneToday, fmtTime12, fmtShort } from '../rules.js';
import { normalizeChore, inferCategory, inferMinutes, inferGuidance } from '../infer.js';
import { rng, randomChores, randomTemplates, PEOPLE } from './fixtures.js';

const opt = { skip: !haveLive };
export let checks = 0;
const same = (a, b, m) => { checks++; assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null)), m); };
const NAMES = ['dishwashing', 'Mop the floor', 'Laundry — Alex', 'Basin 1', 'Grocery Ordering', 'Deep Clean', 'Bathroom', 'Taking Out Trash', 'Countertop', 'Cooking', 'Dust', 'Broom', 'Restocking', 'Water the plants', '', null];

for (const tz of ['UTC', 'Pacific/Auckland', 'America/Los_Angeles']) {
  test(`golden due date, status, label and pill, 40 chores x 40 days x 2 times [${tz}]`, opt, () => {
    process.env.TZ = tz;
    const r = rng(11), names = ['nextDueFor', 'statusFor', 'freqLabel', 'statusPillInfo', 'isSnoozed', 'doneToday', 'isDueTodayByScheduleSync', 'scheduleHasKeywordOn', 'weekParity', 'dueSorter', 'fmtTime12', 'fmtShort', 'daysBetween', 'addDays', 'weekdayOf', 'todayStr', 'nowHHMM', 'pad2'];
    for (let day = 0; day < 40; day++) for (const hm of [[0, 5], [18, 40]]) {
      const ms = new Date(2026, 0, 1 + day * 9, hm[0], hm[1]).getTime(), today = localKey(ms), now = localHHMM(ms);
      const tpl = randomTemplates(r), chores = randomChores(r, today, 40);
      const L = loadLive(names.concat(['WEEKDAY_NAMES']), { Date: fakeDate(ms), scheduleDayTemplatesCache: tpl });
      const sync = { templatesByProfile: tpl };
      for (const c of chores) {
        same(nextDueFor(c, today), L.nextDueFor(c), 'nextDue ' + JSON.stringify(c) + today);
        const st = statusFor(c, today, sync); same(st, L.statusFor(c), 'status ' + JSON.stringify(c) + today);
        same(freqLabel(c), L.freqLabel(c)); same(isSnoozed(c, today), L.isSnoozed(c)); same(doneToday(c, today), L.doneToday(c));
        same(isDueTodayByScheduleSync(c, today, sync), L.isDueTodayByScheduleSync(c));
        same(statusPillInfo(c, st, today, now), L.statusPillInfo(c, st), 'pill ' + JSON.stringify(c) + today + now);
      }
      same(weekParity(today), L.weekParity(today)); same(fmtTime12('13:05'), L.fmtTime12('13:05')); same(fmtTime12(''), L.fmtTime12('')); same(fmtShort(today), L.fmtShort(today));
      const ds = chores.slice().sort(dueSorter(today, sync)).map((c) => c.id), dl = chores.filter((c) => ['overdue', 'today'].includes(L.statusFor(c))).slice().sort(L.dueSorter).map((c) => c.id);
      same(chores.filter((c) => ['overdue', 'today'].includes(statusFor(c, today, sync))).sort(dueSorter(today, sync)).map((c) => c.id), dl);
      void ds;
    }
  });
}
test('golden Schedule keyword match: string or array, any case', opt, () => {
  const L = loadLive(['scheduleHasKeywordOn']), tpl = { Monday: [{ activity: 'Morning LAUNDRY' }, { activity: 'gym' }, {}], Tuesday: [] };
  for (const kw of ['laundry', ['gym', 'x'], 'zzz', ['LAUNDRY'], '']) for (const d of ['Monday', 'Tuesday', 'Friday']) same(scheduleHasKeywordOn(tpl, d, kw), L.scheduleHasKeywordOn(tpl, d, kw));
});
test('golden category, minutes and how-to from the name; normalize fills only what is empty', opt, () => {
  const L = loadLive(['inferCategory', 'inferMinutes', 'inferGuidance', 'normalizeChore']);
  for (const n of NAMES) { same(inferCategory(n), L.inferCategory(n)); same(inferMinutes(n), L.inferMinutes(n)); same(inferGuidance(n), L.inferGuidance(n)); }
  const r = rng(5);
  for (let i = 0; i < 300; i++) {
    const c = { id: 'x' + i, name: NAMES[Math.floor(r() * NAMES.length)], assignedTo: r() < 0.5 ? ['Alex'] : PEOPLE.slice(), ...(r() < 0.3 ? { category: 'Mine' } : {}), ...(r() < 0.3 ? { estimatedMinutes: 7 } : {}), ...(r() < 0.3 ? { instructions: 'own' } : {}), ...(r() < 0.3 ? { supplies: 'own' } : {}),
      ...(r() < 0.4 ? { rotationEnabled: true, rotationMembers: r() < 0.5 ? ['Alex'] : PEOPLE.slice() } : {}), ...(r() < 0.3 ? { rotationIndex: 1 } : {}) };
    same(normalizeChore(c), L.normalizeChore(JSON.parse(JSON.stringify(c))));
  }
});
test('after the golden runs', opt, () => { console.log('golden rules checks', checks); });
