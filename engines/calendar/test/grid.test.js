import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../grid.js';
import { setup } from './wiring.js';
import { rng, int } from './helpers.js';

const it = (id, t, dur) => ({ id, t, dur });
test('grid: overlapping blocks sit side by side; touching blocks do not', () => {
  const l = G.layout([it('a', 600, 60), it('b', 630, 60), it('c', 660, 30), it('d', 720, 30), it('e', 900, 30)]);
  const by = Object.fromEntries(l.map((x) => [x.item.id, x]));
  assert.deepEqual([by.a.lane, by.b.lane, by.c.lane], [0, 1, 0]); assert.equal(by.a.lanes, 2); assert.equal(by.c.lanes, 2);
  assert.equal(by.d.lanes, 1); assert.equal(by.e.lanes, 1);                 // 10:00-11:00 then 11:00 ... c starts when a ends; d and e alone
});
test('grid: no two blocks in one lane ever overlap (400 random days)', () => {
  const r = rng(7);
  for (let n = 0; n < 400; n++) {
    const items = Array.from({ length: int(r, 1, 12) }, (_, i) => it('i' + i, int(r, 0, 1400), int(r, 1, 240)));
    const l = G.layout(items);
    for (const a of l) for (const b of l) if (a !== b && a.lane === b.lane) assert.ok(a.top + a.len <= b.top || b.top + b.len <= a.top, 'overlap in a lane');
    for (const a of l) assert.ok(a.lane < a.lanes && a.top + a.len <= 1440);
  }
});
test('grid: 5-minute snap, drag keeps the length, resize never goes below 5 min or past midnight', () => {
  assert.equal(G.snap(602), 600); assert.equal(G.snap(603), 605); assert.equal(G.snap(607.4), 605);
  assert.deepEqual(G.dragTo(it('a', 600, 45), 722), { time: 720, minutes: 45 });
  assert.deepEqual(G.dragTo(it('a', 600, 120), 1430), { time: 1320, minutes: 120 });
  assert.deepEqual(G.dragTo(it('a', 600, 60), -40), { time: 0, minutes: 60 });
  assert.deepEqual(G.resizeTo(it('a', 600, 60), 601), { minutes: 5 }); assert.deepEqual(G.resizeTo(it('a', 600, 60), 5000), { minutes: 840 }); assert.deepEqual(G.resizeTo(it('a', 600, 60), 697), { minutes: 95 });
  assert.deepEqual(G.keyMove(it('a', 600, 60), 1), { time: 605, minutes: 60 }); assert.deepEqual(G.keyMove(it('a', 600, 60), -1, true), { time: 540, minutes: 60 }); assert.deepEqual(G.keyResize(it('a', 600, 60), 1), { minutes: 65 });
});
test('grid: hours widen to fit, the now-line shows only today inside the grid', () => {
  assert.deepEqual(G.hoursFor([]), { from: 480, to: 1260 });
  assert.deepEqual(G.hoursFor([it('a', 330, 60), it('b', 1300, 90)]), { from: 300, to: 1440 });
  const h = G.hoursFor([]); assert.equal(G.nowAt(600, h, true), 600); assert.equal(G.nowAt(600, h, false), null); assert.equal(G.nowAt(60, h, true), null);
  assert.equal(G.minuteAt(60, 60, h), 540);
});
test('dragging a block changes the time and the length through the engine; Undo puts it back; invitees are told on a move', async () => {
  const E = await setup(); const a = await E.add({ title: 'Call', date: '2026-12-15', startTime: '10:00', minutes: 60 });
  const m = await E.move(a.id, { time: '11:05', minutes: 45 }); assert.ok(m.ok); let e = E.byId(a.id); assert.equal(e.start.time, '11:05'); assert.equal(e.end.time, '11:50');
  await m.undo(); e = E.byId(a.id); assert.equal(e.start.time, '10:00'); assert.equal(e.end.time, '11:00');
  const z = await E.move(a.id, { time: '10:00', minutes: 90 }); assert.match(z.msg, /length/); assert.equal(E.byId(a.id).end.time, '11:30'); await z.undo();
  const rep = await E.add({ title: 'Class', date: '2026-12-15', startTime: '09:00', minutes: 60, repeat: { freq: 'weekly', every: 1 } });
  const o = await E.move(rep.id, { date: '2026-12-22', time: '09:30', minutes: 30 }, { occ: '2026-12-22' }); assert.ok(o.ok);
  const items = await E.range('2026-12-15', '2026-12-29'); const x = items.filter((i) => i.ref === rep.id); assert.deepEqual(x.map((i) => [i.date, i.t, i.dur]), [['2026-12-15', 540, 60], ['2026-12-22', 570, 30], ['2026-12-29', 540, 60]]);
});
