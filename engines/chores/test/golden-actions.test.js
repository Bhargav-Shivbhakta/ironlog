// Golden: done, undo, move later, can't do it, smart plan, stats, validators equal the live apps/chores.html (its async functions run in a sandbox with stubbed saves and screens).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLive, haveLive, fakeDate, localKey } from './live.js';
import { completeChore, undoCompletion, snoozeChore, unsnoozeChore, confirmIssue, recalcLastCompleted, validateChoreInput, validateBackup } from '../actions.js';
import { buildSmartPlan, roomHealthData, computeStats, personStats } from '../plan.js';
import { rng, randomChores, randomHistory, randomTemplates, PEOPLE } from './fixtures.js';

const opt = { skip: !haveLive };
let checks = 0;
const same = (a, b, m) => { checks++; assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null)), m); };
const clone = (x) => JSON.parse(JSON.stringify(x));
const bare = (h) => h.map(({ before, doers, ...rest }) => rest);   // the new entry also carries what Undo puts back and the doers as a list
const DOC = new Proxy(function () {}, { get: (t, k) => (k === 'classList' ? { add() {}, remove() {}, toggle() {} } : k === 'dataset' ? {} : k === 'style' ? {} : k === 'querySelectorAll' ? () => [] : DOC), apply: () => DOC });
const ASYNC = ['completeChore', 'undoCompletion', 'snoozeChore', 'unsnoozeChore', 'confirmIssue'];
const FUNCS = ['pad2', 'todayStr', 'addDays', 'weekdayOf', 'fmtShort', 'daysBetween', 'isSnoozed', 'doneToday', 'nextDueFor', 'statusFor', 'isDueTodayByScheduleSync', 'scheduleHasKeywordOn', 'weekParity', 'WEEKDAY_NAMES', ...ASYNC];
// a live sandbox with its own copy of the state; saves and screens are stubs
function sandbox(ms, state, extra = {}) {
  const env = { Date: fakeDate(ms), chores: state.chores, history: state.history, whoAmI: state.who, people: PEOPLE.slice(), scheduleDayTemplatesCache: state.tpl || {}, document: DOC, activeTab: 'today',
    saveChores: async () => {}, saveHistory: async () => {}, syncCompletionToSchedule: async () => {}, showTab() {}, showToast() {}, confirm: () => extra.confirm !== false,
    snoozeTarget: null, issueTarget: null, issueReason: null, issueAssignee: null, scheduleChores: {}, scheduleProfileDoc: () => ({ get: async () => ({ exists: false }), set: async () => {} }), ...extra };
  return loadLive(FUNCS, env);
}

for (const tz of ['UTC', 'Asia/Kolkata', 'America/New_York']) {
  test(`golden done and undo: dates, notes, doers, rotation, repeats [${tz}]`, opt, async () => {
    process.env.TZ = tz; const r = rng(21);
    for (let round = 0; round < 40; round++) {
      const ms = new Date(2026, round % 12, 3 + round, 10, 0).getTime(), today = localKey(ms), chores = randomChores(r, today, 14), history = randomHistory(r, chores, today, 50);
      const c = chores[Math.floor(r() * chores.length)], who = PEOPLE[Math.floor(r() * 2)];
      const date = [undefined, undefined, today, localKey(ms - 86400000), localKey(ms - 5 * 86400000), localKey(ms + 86400000)][Math.floor(r() * 6)];
      const doneBy = [undefined, [], [PEOPLE[0]], PEOPLE.slice()][Math.floor(r() * 4)], rating = [null, 'good', 'poor'][Math.floor(r() * 3)], note = [null, 'tidy', ''][Math.floor(r() * 3)];
      const conf = r() < 0.5;
      const st = { chores: clone(chores), history: clone(history), who }, L = sandbox(ms, st, { confirm: () => conf });
      await L.completeChore(c.id, doneBy, rating, note, date);
      const mine = completeChore(c, history, { today, who, id: 'log-' + ms, date, doneBy, rating, note, confirmDuplicate: conf });
      const liveChore = st.chores.find((x) => x.id === c.id);
      if (mine.error || mine.confirm) { same(liveChore, c, 'unchanged ' + (mine.error || mine.confirm)); same(st.history, history); continue; }
      const u = liveChore.undo; delete liveChore.undo;
      same(mine.chore, liveChore, 'chore after done ' + JSON.stringify(c)); same(bare(mine.history), st.history, 'history after done');
      same(mine.entry.before, { lastCompleted: u.lastCompleted, snoozedUntil: u.snoozedUntil, assignedTo: u.assignedTo, rotationIndex: u.rotationIndex, passedBy: u.passedBy, date: u.date });
      liveChore.undo = u; const L2 = sandbox(ms, st); await L2.undoCompletion(c.id);
      const back = undoCompletion(mine.chore, mine.history, mine.entry), after = st.chores.find((x) => x.id === c.id); delete after.undo;
      same(back.chore, after, 'chore after undo'); same(bare(back.history), L2.history, 'history after undo');
    }
  });
  test(`golden move later, bring back, can't do it [${tz}]`, opt, async () => {
    process.env.TZ = tz; const r = rng(22);
    for (let round = 0; round < 60; round++) {
      const ms = new Date(2026, 3, 1 + round, 8, 0).getTime(), today = localKey(ms), chores = randomChores(r, today, 8), c = chores[Math.floor(r() * 8)], who = PEOPLE[Math.floor(r() * 2)];
      const days = [1, 3, 7, 14][Math.floor(r() * 4)], st = { chores: clone(chores), history: [], who }, L = sandbox(ms, st, { snoozeTarget: c.id });
      await L.snoozeChore(days); same(snoozeChore(c, days, today), st.chores.find((x) => x.id === c.id), 'snooze');
      await sandbox(ms, st).unsnoozeChore(c.id); same(unsnoozeChore(snoozeChore(c, days, today)), st.chores.find((x) => x.id === c.id), 'unsnooze');
      for (const reason of ['Unavailable today', 'Missing supplies', 'Needs repair first', 'Passing to someone else']) for (const assignee of [null, PEOPLE.find((p) => p !== who)]) {
        const s2 = { chores: clone(chores), history: [], who }, L3 = sandbox(ms, s2, { issueTarget: c.id, issueReason: reason, issueAssignee: assignee });
        await L3.confirmIssue();
        const mine = confirmIssue(c, { reason, assignee, who, today, id: 'event-' + ms });
        if (mine.error) { same(s2.history, []); same(s2.chores.find((x) => x.id === c.id), c); continue; }
        same(mine.chore, s2.chores.find((x) => x.id === c.id), 'issue chore ' + reason); same([mine.event], s2.history, 'issue event');
      }
    }
  });
}
test('golden "I have N minutes" plan, room health, today numbers, person stats', opt, () => {
  for (const tz of ['UTC', 'Pacific/Auckland', 'America/Los_Angeles']) {
    process.env.TZ = tz; const r = rng(23);
    for (let round = 0; round < 40; round++) {
      const ms = new Date(2026, 5, 1 + round * 3, 7, 30).getTime(), today = localKey(ms), tpl = randomTemplates(r), sync = { templatesByProfile: tpl };
      const chores = randomChores(r, today, 30).map((c, i) => (i % 3 ? { ...c, category: ['Kitchen', 'Bathroom', 'Cleaning', 'Home'][i % 4] } : c)), history = randomHistory(r, chores, today, 90);
      for (const who of PEOPLE) {
        const L = loadLive([...FUNCS.slice(0, -5), 'buildSmartPlan', 'roomHealthData', 'inferCategory', 'isMine', 'computeStats', 'personStats', 'isCompletion', 'RATING_SCORE'], { Date: fakeDate(ms), chores: clone(chores), history: clone(history), whoAmI: who, scheduleDayTemplatesCache: tpl });
        for (const m of [5, 15, 30, 60, 120, 400]) { const a = buildSmartPlan(chores, m, who, today, sync), b = L.buildSmartPlan(m); same({ ids: a.tasks.map((c) => c.id), used: a.used }, { ids: b.tasks.map((c) => c.id), used: b.used }, 'plan ' + m); }
        same(roomHealthData(chores, today, sync), L.roomHealthData()); same(computeStats(chores, history, who, today, sync), L.computeStats());
        same(personStats(who, chores, history, today), L.personStats(who), 'stats ' + who);
      }
    }
  }
});
test('golden recalc of lastCompleted, input checks and backup checks', opt, () => {
  const r = rng(24), today = '2026-06-10';
  for (let round = 0; round < 30; round++) {
    const chores = randomChores(r, today, 10), history = randomHistory(r, chores, today, 60), L = loadLive(['recalcLastCompleted', 'statusFor', 'nextDueFor', 'todayStr', 'addDays', 'pad2', 'weekdayOf', 'isDueTodayByScheduleSync', 'scheduleHasKeywordOn', 'weekParity', 'WEEKDAY_NAMES'], { chores: clone(chores), history: clone(history), scheduleDayTemplatesCache: {} });
    for (const h of history.slice(0, 10)) { const lc = L.chores.map((c) => ({ ...c })); const out = L.recalcLastCompleted(h); if (!out) continue; const c = chores.find((x) => (h.choreId ? x.id === h.choreId : x.name === h.task)); same(recalcLastCompleted(c, history).lastCompleted, out.chore.lastCompleted); void lc; L.chores.splice(0, L.chores.length, ...clone(chores)); }
  }
  const inputs = [{ name: '', assigned: ['A'], freqType: 'daily' }, { name: 'Mop the floor', assigned: ['A'], freqType: 'daily' }, { name: 'mop THE floor', assigned: ['A'], freqType: 'daily' }, { name: 'New', assigned: [], freqType: 'daily' }, { name: 'New', assigned: ['A'], freqType: 'everyNDays', n: '0' },
    { name: 'New', assigned: ['A'], freqType: 'everyNDays', n: '366' }, { name: 'New', assigned: ['A'], freqType: 'everyNDays', n: '2.5' }, { name: 'New', assigned: ['A'], freqType: 'everyNDays', n: '12' }, { name: 'New', assigned: ['A'], freqType: 'specificDays', days: [] },
    { name: 'New', assigned: ['A'], freqType: 'specificDays', days: [1], syncProfile: 'A', syncBlocks: [] }, { name: 'New', assigned: ['A'], freqType: 'specificDays', days: [1], syncProfile: 'A', syncBlocks: ['x'] }, { name: 'New', assigned: ['A'], freqType: 'asNeeded' }];
  const chores = [{ id: 'm', name: 'Mop the floor' }];
  const L = loadLive(['validateChoreInput'], { chores });
  for (const v of inputs) for (const ex of [undefined, 'm']) { const x = { days: [], syncBlocks: [], ...v }; same(validateChoreInput(x, chores, ex), L.validateChoreInput(x, ex), JSON.stringify(v)); }
  const good = { chores: [{ id: 'a', name: 'A', freqType: 'daily', assignedTo: ['x'] }], history: [{ date: '2026-01-01', task: 'A' }] };
  const bad = [null, 5, {}, { chores: [], history: 1 }, { ...good, chores: [{ id: 1, name: 'A', freqType: 'daily', assignedTo: [] }] }, { ...good, chores: [{ id: 'a', name: 'A', freqType: 'weekly', assignedTo: [] }] }, { ...good, chores: [{ id: 'a', name: 'A', freqType: 'daily' }] }, { ...good, history: [{ date: 5, task: 'A' }] }, { ...good, history: [null] }, good, { chores: [], history: [] }];
  const V = loadLive(['validateBackup']); for (const d of bad) same(validateBackup(d), V.validateBackup(d), JSON.stringify(d));
});
test('person names inside other names no longer count (live substring match is a bug: fixed)', () => {
  const h = [{ date: '2026-06-10', task: 'x', by: 'Anna' }, { date: '2026-06-10', task: 'x', by: 'Ann & Bo' }];
  assert.equal(personStats('Ann', [], h, '2026-06-10').last30, 1);
  assert.equal(computeStats([], h, 'Ann', '2026-06-10').last7, 1);
});
test('after the golden runs', opt, () => { console.log('golden actions checks', checks); });
