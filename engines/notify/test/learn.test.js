import { test } from 'node:test';
import assert from 'node:assert/strict';
import { make, notice, at, DAY } from './helpers.js';
import { best, why, record, CFG } from '../index.js';

const feed = (m, key, list) => list.reduce((x, v) => record(x, key, v), m);
test('learned timing: needs 4 samples; before that it is the default and says so', () => {
  let m = feed({}, 'water.drink', [1120, 1130, 1125]);
  assert.deepEqual(best(m, 'water.drink', 1050), { min: 1050, n: 3, hits: 0, learned: false });
  assert.match(why(m, 'water.drink', 1050), /Not enough yet\. Using 17:30/);
  m = record(m, 'water.drink', 1122); const b = best(m, 'water.drink', 1050);
  assert.equal(b.learned, true); assert.ok(Math.abs(b.min - 1125) <= 5);
});
test('learned timing: the busiest 30-minute bucket wins; odd times far away are ignored; the explanation counts them', () => {
  const m = feed({}, 'k', [1100, 1110, 1120, 1115, 1105, 420, 1300]);       // five near 18:30, a 07:00, a 21:40
  const b = best(m, 'k', 600); assert.ok(b.min >= 1100 && b.min <= 1120); assert.equal(b.hits, 5);
  assert.equal(why(m, 'k', 600), 'You usually do this around 18:30 (5 of your last 7 times).');
});
test('learned timing: only the last 30 count, so a changed habit moves the time', () => {
  let m = feed({}, 'k', Array(30).fill(480)); assert.equal(best(m, 'k', 0).min, 480);
  m = feed(m, 'k', Array(30).fill(1200)); assert.equal(best(m, 'k', 0).min, 1200); assert.equal(m.k.length, CFG.learn.keep);
});
test('learned timing: late-night habits wrap around midnight', () => {
  const m = feed({}, 'k', [1430, 5, 1435, 10, 1425]); const b = best(m, 'k', 0);
  assert.ok(b.min >= 1425 || b.min <= 15, String(b.min));
});
test('learned timing: the engine places a flexible notice at the learned time, and acting teaches it', async () => {
  const { n, go } = make({ t: '06:00' });
  const first = await n.submit(notice({ priority: 'nudge', app: 'water', kind: 'drink', flex: true, earliest: at('06:00'), ref: { id: 'a' } }));
  assert.equal(first.at, at('17:30'));                                               // default until learned
  await n.act((await go('17:30'))[0].id, 'done');                                    // acted at 17:30: one sample
  for (const m of ['08:10', '08:20', '08:15']) { n.state.learned = record(n.state.learned, 'water.drink', +m.slice(0, 2) * 60 + +m.slice(3)); }
  const next = await n.submit(notice({ priority: 'nudge', app: 'water', kind: 'drink', flex: true, earliest: at('06:00', '2026-12-15'), ref: { id: 'b' } }));
  assert.ok(Math.abs(next.at - at('08:15', '2026-12-15')) <= 10 * 60000, new Date(next.at).toISOString());
  assert.match(n.why('water', 'drink'), /You usually do this around 08:1\d \(3 of your last 4 times\)/);
});
test('learned timing: a flexible notice never lands past its deadline, and observe() teaches without a notification', async () => {
  const { n } = make({ t: '06:00' });
  for (let i = 0; i < 5; i++) n.observe('diet', 'log');
  const r = await n.submit(notice({ priority: 'nudge', app: 'diet', kind: 'log', flex: true, earliest: at('06:00'), deadline: at('07:00') }));
  assert.ok(r.at <= at('07:00') - 15 * 60000 && r.at >= at('06:00'));
});
