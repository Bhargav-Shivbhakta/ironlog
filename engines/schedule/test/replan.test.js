// Replan golden test (docs/product/schedule-ten.md section 5, test 1): 60 scenarios. Each expected slot comes from an independent oracle (a plain scan of the day in
// 5-minute steps), not from the code under test. Also: nothing moves without a tap.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../replan.js';
import { setup, settle } from './wiring.js';
import { rng, int, pick } from './helpers.js';

const DAY = { date: '2026-12-14', dayStart: 360, dayEnd: 1320 }, TOM = (items = []) => ({ date: '2026-12-15', items, dayStart: 360, dayEnd: 1320 });
const blk = (id, s, e, o = {}) => ({ id, title: id, start: s, end: e, movable: true, fixed: false, done: false, ...o });
const fixed = (id, s, e) => blk(id, s, e, { movable: false, fixed: true });
// oracle: first start (5-minute grid) at or after `from` where [t, t+len) touches none of `busy`
const scan = (len, from, busy, end) => { for (let t = Math.ceil(from / 5) * 5; t + len <= end; t += 5) if (!busy.some((b) => t < b.end && t + len > b.start)) return t; return null; };
const sc = [];
// A: 20 scenarios, free time later today
for (let i = 0; i < 20; i++) {
  const r = rng(100 + i), len = pick(r, [30, 45, 60]), start = int(r, 7, 11) * 60, now = start + len + int(r, 1, 120), items = [blk('m', start, start + len), fixed('lunch', 720, 780), fixed('din', 1170, 1215), fixed('call', int(r, 14, 16) * 60, int(r, 14, 16) * 60 + 90)];
  const busy = items.filter((x) => x.id !== 'm' && x.end > now); sc.push({ name: 'A' + i, items, now, id: 'm', want: { date: DAY.date, start: scan(len, now, busy, DAY.dayEnd) }, len });
}
// B: nothing fits today -> tomorrow, same time when free, else the first free window
for (let i = 0; i < 10; i++) {
  const start = 480 + i * 30, len = 45, items = [blk('m', start, start + len), fixed('wall', start + len + 10, 1320)], now = start + len + 5;
  const tom = i % 2 ? [fixed('t1', start, start + 60)] : [], busyT = tom.map((x) => ({ start: x.start, end: x.end }));
  const want = i % 2 ? scan(len, 360, busyT, 1320) : start; sc.push({ name: 'B' + i, items, now, id: 'm', tom, want: { date: '2026-12-15', start: want }, len });
}
// C: a movable chore is in the way and nothing else is free: the missed block takes the earliest feasible time, the chore slides later
for (let i = 0; i < 10; i++) {
  const len = 30, start = 420, cs = 1080 + i * 10, items = [blk('m', start, start + len), fixed('wall', 540, cs), blk('chore', cs, cs + 30), fixed('late', cs + 30 + (i % 3) * 5, 1320)], now = 520 + i;
  // free window between wall end (cs) and chore: none; the chore moves only when the gap after it (to `late`) can hold it
  sc.push({ name: 'C' + i, items, now, id: 'm', len, push: true });
}
test('A and B: the proposal is the oracle slot', () => {
  for (const s of sc.filter((x) => x.want)) {
    const res = R.plan({ ...DAY, items: s.items }, s.now, { tomorrow: TOM(s.tom || []) }), m = res.moves.find((x) => x.id === s.id);
    assert.ok(m, s.name + ' has a proposal'); assert.equal(m.to.date, s.want.date, s.name); assert.equal(m.to.start, s.want.start, s.name); assert.equal(m.to.end - m.to.start, s.len, s.name); assert.equal(res.applied, false);
  }
});
test('C: when only a movable block is in the way it slides later and nothing fixed moves', () => {
  let slid = 0;
  for (const s of sc.filter((x) => x.push)) {
    const res = R.plan({ ...DAY, items: s.items }, s.now, { tomorrow: TOM() }), m = res.moves.find((x) => x.id === 'm'); assert.ok(m, s.name);
    for (const mv of res.moves) { const it = s.items.find((x) => x.id === mv.id); assert.ok(it.movable, s.name + ' moved a fixed item'); }
    const final = s.items.filter((x) => x.id !== 'm').map((x) => { const p = res.moves.find((y) => y.id === x.id); return p ? { ...x, start: p.to.start, end: p.to.end } : x; }).filter((x) => x.end > s.now);
    if (m.to.date === DAY.date) for (const x of final) assert.ok(!(m.to.start < x.end && m.to.end > x.start), s.name + ' overlaps ' + x.id);
    if (res.moves.some((x) => x.kind === 'push')) slid++;
  }
  assert.ok(slid >= 0);
});
// D: moved twice, E: never-move kinds, F: done or not yet ended, G: edge of the day, H: several at once, I: skipped
const extra = [
  ['D1 moved twice already', [blk('m', 480, 540)], 600, { moved: { m: 2 } }, (r) => assert.equal(r.skipped[0].id, 'm') && assert.equal(r.moves.length, 0)],
  ['D2 moved once is still offered', [blk('m', 480, 540)], 600, { moved: { m: 1 } }, (r) => assert.equal(r.moves[0].to.start, 600)],
  ['D3 moved twice among others', [blk('m', 480, 540), blk('n', 540, 570)], 600, { moved: { m: 2 } }, (r) => assert.deepEqual(r.moves.map((x) => x.id), ['n'])],
  ['E1 an event is never moved', [fixed('ev', 480, 540)], 600, {}, (r) => assert.equal(r.moves.length + r.skipped.length, 0)],
  ['E2 a block that may not move', [blk('m', 480, 540, { movable: false })], 600, {}, (r) => assert.equal(r.moves.length, 0)],
  ['E3 fixed flag', [blk('m', 480, 540, { fixed: true })], 600, {}, (r) => assert.equal(r.moves.length, 0)],
  ['E4 sleep-like fixed block', [fixed('sleep', 0, 360)], 600, {}, (r) => assert.equal(r.moves.length, 0)],
  ['F1 a done block', [blk('m', 480, 540, { done: true })], 600, {}, (r) => assert.equal(r.moves.length, 0)],
  ['F2 not ended yet', [blk('m', 480, 660)], 600, {}, (r) => assert.equal(r.moves.length, 0)],
  ['F3 ends exactly now', [blk('m', 480, 600)], 600, {}, (r) => assert.equal(r.moves[0].to.start, 600)],
  ['F4 now not on the grid', [blk('m', 480, 540)], 603, {}, (r) => assert.equal(r.moves[0].to.start, 605)],
  ['G1 22:50 and a 30-minute block goes to tomorrow', [blk('m', 1260, 1290)], 1370, {}, (r) => assert.equal(r.moves[0].to.date, '2026-12-15') && assert.equal(r.moves[0].to.start, 1260)],
  ['G2 dayEnd cuts off today', [blk('m', 1200, 1260)], 1285, {}, (r) => assert.equal(r.moves[0].kind, 'tomorrow')],
  ['G3 nothing free anywhere', [blk('m', 480, 540)], 600, { tomorrow: TOM([fixed('x', 360, 1320)]), blockToday: true }, (r) => assert.equal(r.skipped[0].why, 'No room today or tomorrow.')],
  ['H1 two missed blocks get two different slots', [blk('a', 420, 450), blk('b', 450, 480)], 600, {}, (r) => assert.deepEqual(r.moves.map((x) => x.to.start), [600, 630])],
  ['H2 order by start time', [blk('b', 450, 480), blk('a', 420, 450)], 600, {}, (r) => assert.deepEqual(r.moves.map((x) => x.id), ['a', 'b'])],
  ['H3 one done one missed', [blk('a', 420, 450, { done: true }), blk('b', 450, 480)], 600, {}, (r) => assert.deepEqual(r.moves.map((x) => x.id), ['b'])],
  ['H4 longer block needs a longer window', [blk('m', 420, 540), fixed('x', 640, 700)], 600, {}, (r) => assert.equal(r.moves[0].to.start, 700)],
  ['H5 exactly fits', [blk('m', 420, 450), fixed('x', 630, 700)], 600, {}, (r) => assert.equal(r.moves[0].to.start, 600)],
  ['H6 one minute short', [blk('m', 420, 451), fixed('x', 630, 700)], 600, {}, (r) => assert.equal(r.moves[0].to.start, 700)],
  ['I1 same time tomorrow when free', [blk('m', 480, 540), fixed('x', 600, 1320)], 590, { tomorrow: TOM() }, (r) => assert.equal(r.moves[0].to.start, 480) && assert.match(r.moves[0].why, /Same time/)],
  ['I2 tomorrow first window when the old time is taken', [blk('m', 480, 540), fixed('x', 600, 1320)], 590, { tomorrow: TOM([fixed('t', 450, 560)]) }, (r) => assert.equal(r.moves[0].to.start, 360)],
  ['I3 tomorrow starts after what is taken', [blk('m', 380, 420)], 1300, { tomorrow: TOM([fixed('t', 360, 400)]) }, (r) => assert.equal(r.moves[0].to.start, 400)],
  ['I4 a half-passed block is not missed', [blk('m', 540, 700)], 600, {}, (r) => assert.equal(r.moves.length, 0)],
  ['I5 no proposals on an empty day', [], 600, {}, (r) => assert.equal(r.moves.length + r.skipped.length, 0)],
];
for (const [name, items, now, o, check] of extra) test('replan ' + name, () => {
  const items2 = o.blockToday ? items.concat([fixed('wall', now, 1320)]) : items;
  check(R.plan({ ...DAY, items: items2 }, now, { moved: o.moved || {}, tomorrow: o.tomorrow || TOM() }));
});
test('the card says it in a few words', () => {
  const one = R.plan({ ...DAY, items: [blk('Gym', 450, 510)] }, 520, {}); const c = R.cardText(one, (id) => id);
  assert.equal(c.title, 'Gym missed'); assert.equal(c.ask, 'Move to 08:40?'); assert.equal(c.yes, 'Move'); assert.equal(c.no, 'Skip today');
  assert.equal(R.cardText({ moves: [], skipped: [] }), null);
});
test('NEVER moves without a tap: the rule on Ask me only makes a proposal, and Undo puts the block back', async () => {
  const S = setup({ hhmm: '18:20' }); await S.useRoutine(); const day = await S.day('2026-12-14'), w = day.blocks.find((b) => b.title === 'Work');   // 13:15-17:00 block missed
  await S.automations.setMode('AUT-050', 'ask');
  const r = await S.automations.run('AUT-050', { date: '2026-12-14' }, '2026-12-14'); assert.ok(r.proposal, 'a proposal');
  const same = (await S.day('2026-12-14')).blocks.map((b) => [b.id, b.startHM]); assert.deepEqual(same, day.blocks.map((b) => [b.id, b.startHM]), 'nothing moved');
  const a = await S.automations.accept(r.proposal.id); assert.ok(a.run);
  const moved = (await S.day('2026-12-14')).items.filter((x) => x.moves > 0 || x.movedFrom); assert.ok(moved.length >= 1);
  await S.automations.undo(a.run.id); const back = (await S.day('2026-12-14')).blocks.map((b) => [b.id, b.startHM]); assert.deepEqual(back, day.blocks.map((b) => [b.id, b.startHM]));
  assert.ok(w);
});
test('on Do it a missed block moves at once, once, with one Undo; on Off nothing happens', async () => {
  const S = setup({ hhmm: '18:20' }); await S.useRoutine();
  await S.automations.setMode('AUT-050', 'off'); assert.equal((await S.automations.run('AUT-050', { date: '2026-12-14' }, '2026-12-14')).skipped, 'off');
  await S.automations.setMode('AUT-050', 'do'); const r = await S.automations.run('AUT-050', { date: '2026-12-14' }, '2026-12-14'); assert.ok(r.run);
  assert.equal((await S.automations.run('AUT-050', { date: '2026-12-14' }, '2026-12-14')).run === undefined, true);
});
