// Rating gaps 2, 4 and 5 on the sheets: the short new-pledge form, the timer on the pledge, money and time back on a quit pledge. Made-up data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../core/bus/bus.js';
import { createDevPledge } from './dev.js';
import { SHEETS, blank, fromRow } from './sheets-edit.js';
import { ticket } from './sheets.js';
import * as timer from './timer.js';

const dev = () => createDevPledge({ bus: createBus({ strict: false }), today: () => '2026-12-13', nowMin: () => 600, extra: true });
test('a new pledge shows the few fields that matter; More options shows the rest; a change shows everything', async () => {
  const { model: m } = await dev(), f = { ...blank('2026-12-13'), title: 'Read' };
  const short = SHEETS.new(m, { form: f }).b;
  assert.match(short, /data-act="p\.f\.more"/); assert.match(short, /21 days · 2 misses allowed/); assert.ok(!/How long/.test(short)); assert.ok(!/p\.f\.quit/.test(short));
  assert.match(short, /How often/); assert.match(short, /What is the promise/);
  const full = SHEETS.new(m, { form: f, more: true }).b; assert.match(full, /How long/); assert.match(full, /p\.f\.quit/); assert.match(full, /p\.f\.timer/); assert.ok(!/p\.f\.more/.test(full));
  const r = m.rows().find((x) => x.p.title === 'Read 20 minutes'); assert.match(SHEETS.edit(m, { form: fromRow(r.p), edit: r.id }).b, /How long/);
  // a quit pledge shows its two cost fields and no timer; a timer pledge shows its minutes
  const q = SHEETS.new(m, { form: { ...f, quit: true } }).b; assert.match(q, /p\.f\.save\.money/); assert.match(q, /p\.f\.save\.minutes/); assert.ok(!/p\.f\.timer/.test(q));
  assert.match(SHEETS.new(m, { form: { ...f, timer: { min: 15 } } }).b, /data-act="p\.f\.tmin\|15" aria-pressed="true"/);
});
test('the quit ticket shows days since the last slip and what it gave back, once', async () => {
  const { model: m } = await dev(), r = m.rows().find((x) => x.p.title === 'No takeaway on weeknights'), b = ticket(m, { id: r.id }).b;
  assert.match(b, /Since last slip<\/small><b>7</); assert.ok(!/<small>Streak<\/small>/.test(b));
  assert.match(b, /Saved<\/small><b>\$100\.00</); assert.match(b, /Time back<\/small><b>5 h 20 min</);
  assert.equal(b.match(/Since last slip/g).length, 1);
});
test('the timer ticket: Start, then the running clock with Stop', async () => {
  globalThis.localStorage = { s: {}, getItem(k) { return this.s[k] ?? null; }, setItem(k, v) { this.s[k] = v; } }; timer._reset();
  const { model: m } = await dev(), r = m.rows().find((x) => x.p.title === 'Practise guitar');
  assert.match(ticket(m, { id: r.id }).b, /data-act="p\.timer\.go\|[^"]+"[^>]*>.*Start 15 min timer/);
  timer.start(r.id, 15); const b = ticket(m, { id: r.id }).b; assert.match(b, /role="timer"/); assert.match(b, /15:00|14:59/); assert.match(b, /p\.timer\.stop\|/); assert.ok(!/p\.timer\.go/.test(b));
  timer._reset(); delete globalThis.localStorage;
  // a pledge without a timer shows neither
  assert.ok(!/p\.timer\./.test(ticket(m, { id: m.rows().find((x) => x.p.title === 'Read 20 minutes').id }).b));
});
