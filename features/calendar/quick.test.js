// Rating gaps 6 and 8 (2026-12-25): quick add on Calendar's own phone page, and side by side in the phone Day view and the laptop Week view.
import test from 'node:test';
import assert from 'node:assert/strict';
import { understood } from './quick.js';
import { hourGrid, coupleCols } from './grid.js';
import { CAL } from './views.js';
import { viewOf } from './model.js';
import { setup, tick } from '../../engines/calendar/test/wiring.js';

const same = (s) => s;
test('quick add: "Dinner Fri 7pm" is read as Dinner on Friday at 19:00, with nothing to check; a bare word asks for the form', async () => {
  const E = await setup({ today: '2026-12-14' });
  const p = E.quick('Dinner Fri 7pm');
  assert.equal(p.type, 'event'); assert.equal(p.draft.title, 'Dinner'); assert.equal(p.draft.date, '2026-12-18'); assert.equal(p.draft.startTime, '19:00'); assert.deepEqual(p.warnings, []);
  assert.equal(understood(p, same), 'Fri 18 Dec \u00b7 19:00 for 1 h');
  assert.ok(E.quick('Dinner').warnings.length, 'no day: quick.js opens the full form instead of guessing');
  assert.equal(understood(E.quick(''), same), ''); assert.equal(understood(null, same), '');
  const r = await E.addQuick(p); assert.ok(r.ok && r.undo); assert.match(r.msg, /Dinner/);
});
test('quick add, then Undo: the event is gone from the calendar, also with the live listeners on (the delete raced the listener)', async () => {
  const E = await setup({ today: '2026-12-14' }); E.watch(() => {});
  const p = E.quick('Dinner Fri 7pm'), r = await E.addQuick(p); for (let i = 0; i < 5; i++) await tick();
  const has = async () => (await E.range('2026-12-18', '2026-12-18')).some((i) => i.title === 'Dinner');
  assert.ok(await has()); await r.undo(); for (let i = 0; i < 10; i++) await tick(); assert.equal(await has(), false);
});

const it = (id, title, who, t, date) => ({ id, ref: id, title, who, t, dur: 60, src: 'event', date });
const days = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'];
const items = [it('a', 'Dentist', 'me', 600, days[0]), it('b', 'Gym', 'partner', 1080, days[1]), it('c', 'Dinner out', 'both', 1170, days[2])];
const V = { day: (d) => items.filter((i) => i.date === d), settings: { window: undefined, filters: { show: {} } }, nowMin: 700, today: days[0], sel: days[0], partnerName: 'Sam', E: { mayChange: () => true, byId: () => ({}) } };
test('Week side by side: each day is two columns (You, Sam) under one day heading; shared things in both', () => {
  const h = hourGrid(V, days, { act: 'cal.lday', split: coupleCols(V) }), cols = h.split(/class="tg-col[ "]/).slice(1);
  assert.equal(cols.length, 14); assert.match(h, /tg-split-week/); assert.match(h, /--tg-n:14/);
  assert.equal((h.match(/data-act="cal\.lday\|/g) || []).length, 7, 'one day button a day'); assert.equal((h.match(/grid-column:span 2/g) || []).length, 7);
  assert.equal((h.match(/tg-who"/g) || []).length, 14);
  assert.match(cols[0], /Dentist/); assert.doesNotMatch(cols[1], /Dentist/); assert.match(cols[3], /Gym/); assert.doesNotMatch(cols[2], /Gym/);
  assert.match(cols[4], /Dinner out/); assert.match(cols[5], /Dinner out/);
  assert.match(cols[3], /data-date="2026-12-15"/, 'the real day, so drag and add use it');
});
test('Week without split: seven columns, as before; Day with split keeps its two named columns', () => {
  const h = hourGrid(V, days, { act: 'cal.lday' }); assert.equal(h.split(/class="tg-col[ "]/).length - 1, 7); assert.doesNotMatch(h, /tg-split/);
  const d = hourGrid(V, [days[0]], { split: coupleCols(V) }); assert.equal(d.split(/class="tg-col[ "]/).length - 1, 2); assert.doesNotMatch(d, /tg-split-week/); assert.match(d, /tg-week/, 'the split Day keeps its old classes');
});
test('phone page (L): the quick add field is drawn; Day has Side by side with Both and a partner, and two columns once it is on', async () => {
  const E = await setup({ today: '2026-12-14', partner: 'sam' });
  const UI = { view: { L: 'day' }, sel: '2026-12-14', wk: '2026-12-14', mo: '2026-12', draft: null, stack: [] };
  let v = await viewOf(E, UI, { status: { keys: {} } }); let h = CAL.L(v);
  assert.match(h, /data-form="cal\.qa\.add"/); assert.match(h, /data-in="cal\.qa"/); assert.match(h, /aria-label="Add it"/);
  assert.match(h, /data-act="cal\.split" aria-pressed="false"/); assert.equal(h.split(/class="tg-col[ "]/).length - 1, 1);
  UI.split = true; v = await viewOf(E, UI, { status: { keys: {} } }); h = CAL.L(v);
  assert.match(h, /data-act="cal\.split" aria-pressed="true"/); assert.equal(h.split(/class="tg-col[ "]/).length - 1, 2);
  UI.view.L = 'list'; v = await viewOf(E, UI, { status: { keys: {} } }); assert.doesNotMatch(CAL.L(v), /cal\.split/, 'only in Day');
});
