// 30 days for each of four made-up people (sim/personas.js), a tick every 5 minutes, a person who acts on some messages and does other things on their own.
// The counts per day are printed by `node engines/notify/sim/run.js`. Here: the rules that must hold on every day.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulate, aim, learnedGap, table } from '../sim/run.js';
import { PERSONAS } from '../sim/personas.js';
import { sensitiveText } from '../index.js';
import { toMin } from '../config.js';

const runs = new Map(); const get = async (p) => runs.get(p.id) || (runs.set(p.id, await simulate(p)), runs.get(p.id));
const inside = (m, q) => { const a = toMin(q.from), b = toMin(q.to); return a < b ? m >= a && m < b : m >= a || m < b; };

for (const p of PERSONAS) {
  test(`30 days, ${p.id}: one row of counts per day, and what went out adds up to the counts`, async () => {
    const r = await get(p); assert.equal(r.rows.length, 30);
    for (const row of r.rows) {
      for (const c of ['submitted', 'messages', 'safety', 'due', 'nudge', 'tip', 'bundled', 'done', 'cap', 'quiet', 'paused', 'held']) assert.ok(Number.isInteger(row[c]) && row[c] >= 0, row.day + ' ' + c);
      const items = r.msgs.filter((m) => m.day === row.day).reduce((s, m) => s + m.items.length, 0);
      assert.equal(items, row.safety + row.due + row.nudge + row.tip, row.day);
      assert.equal(r.msgs.filter((m) => m.day === row.day).length, row.messages, row.day);
    }
    assert.ok(r.rows.reduce((s, x) => s + x.submitted, 0) > 300); assert.ok(table(r).split('\n').length === 33);
  });
  test(`30 days, ${p.id}: nudges and tips never pass the daily cap of ${p.cap}; one tip a day at most`, async () => {
    const r = await get(p); for (const row of r.rows) { assert.ok(row.nudge + row.tip <= p.cap, row.day + ' ' + (row.nudge + row.tip)); assert.ok(row.tip <= 1, row.day); }
    assert.ok(r.rows.some((x) => x.nudge + x.tip === p.cap), 'the cap was reached on at least one day');
  });
  test(`30 days, ${p.id}: safety and due always get through: every one is delivered or was already done`, async () => {
    const r = await get(p), delivered = new Set(r.msgs.flatMap((m) => m.refs));
    assert.ok(r.ledger.length > 100);
    const days = r.rows.map((x) => x.day), exempt = new Set([days[29] + ':late', ...(p.pauseDay ? [days[p.pauseDay - 2] + ':late'] : [])]);   // held overnight into the end of the run, or into a paused day
    for (const l of r.ledger) assert.ok(delivered.has(l.ref) || r.done.has(l.ref) || exempt.has(l.ref) || (p.pauseDay && l.priority === 'due' && l.ref.startsWith(days[p.pauseDay - 1])), l.priority + ' ' + l.ref);
    assert.equal(r.rows.reduce((s, x) => s + x.expired, 0), 0);
  });
  test(`30 days, ${p.id}: nothing but safety (and a due notice that cannot wait) rings in quiet hours; nudges and tips never do`, async () => {
    const r = await get(p);
    for (const m of r.msgs) if (m.priority === 'nudge' || m.priority === 'tip') assert.ok(!inside(m.min, p.quiet), `${m.day} ${m.min} ${m.priority}`);
    const lateHeld = r.rows.reduce((s, x) => s + x.held, 0); assert.ok(lateHeld > 0, 'held notices were later delivered');
    const morning = r.msgs.filter((m) => m.min === toMin(p.quiet.to) && m.priority === 'due'); assert.ok(morning.length > 0, 'a held pile rings when quiet time ends');
  });
  test(`30 days, ${p.id}: bundles say "N things this morning" in plain words, and no lock text carries anything sensitive`, async () => {
    const r = await get(p), bundles = r.msgs.filter((m) => m.bundle);
    assert.ok(bundles.length >= 10); for (const m of bundles) assert.match(m.body, /^\d+ things( need you)? (this morning|this afternoon|this evening|tonight)$/);
    for (const m of r.msgs) assert.ok(!sensitiveText(m.title) && !sensitiveText(m.body), m.title + ' / ' + m.body);
    for (const m of r.msgs.filter((x) => x.kinds.some((k) => /^(budget|diet|skin|training)\./.test(k)) && !x.bundle)) assert.equal(m.title, 'Home Hub');
  });
  test(`30 days, ${p.id}: it learns the person's own times; nudges land near them more often by week 4`, async () => {
    const r = await get(p), gaps = learnedGap(r), w1 = aim(r, 1, 7), w4 = aim(r, 22, 28);
    assert.ok(gaps.length >= 4); for (const g of gaps) assert.ok(g.gap <= 30, g.key + ' off by ' + g.gap);
    assert.ok(w4.all >= 5 && w4.share >= 0.85, JSON.stringify(w4)); assert.ok(w4.share >= w1.share, `week 1 ${w1.share} week 4 ${w4.share}`);
  });
}
test('30 days: pause everything today (busy-parent, day 10) lets only safety through and ends by itself', async () => {
  const p = PERSONAS.find((x) => x.pauseDay), r = await get(p), d = r.rows[p.pauseDay - 1], next = r.rows[p.pauseDay];
  assert.equal(d.due + d.nudge + d.tip, 0); assert.ok(d.paused > 20); assert.ok(next.due > 0 && next.paused === 0);
});
test('30 days: the same seed gives the same counts (so the table can be trusted and compared)', async () => {
  const a = await simulate(PERSONAS[0]); assert.equal(table(a), table(await get(PERSONAS[0])));
});
test('30 days: the people differ: a busy person hits the cap far more often than an early bird', async () => {
  const bird = await get(PERSONAS[0]), busy = await get(PERSONAS.find((x) => x.id === 'busy-parent'));
  const capDrops = (r) => r.rows.reduce((s, x) => s + x.cap, 0); assert.ok(capDrops(busy) > capDrops(bird) * 3);
});
