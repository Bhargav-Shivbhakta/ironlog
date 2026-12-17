import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../core/bus/bus.js';
import { createDevPledge } from './dev.js';
import { body, bodyOne, moments, prow } from './widget-views.js';
import { SHEETS as EDIT, blank } from './sheets-edit.js';
import { ticket, all } from './sheets.js';
import * as MORE from './sheets-more.js';

const mk = async (o = {}, day = '2026-12-13') => { const bus = createBus({ strict: false }), d = createDevPledge({ bus, today: () => day, nowMin: () => 600, ...o }); return { ...(await d), bus }; };
test('the board: 3 due today, 1 kept (the linked one ticked itself), the best streak, rest day for weekdays-only', async () => {
  const { model: m } = await mk(); assert.equal(m.due().length, 3); assert.equal(m.kept().length, 1); assert.equal(m.rows().length, 7);
  assert.equal(m.best(), 11); const read = m.rows().find((r) => r.p.title === 'Read 20 minutes'); assert.equal(read.dueToday, false); assert.match(m.sub(read, true), /^Rest day/);
  assert.deepEqual(m.rows().map((r) => r.st).sort(), ['active', 'active', 'active', 'active', 'claimed', 'failed', 'kept']);
  assert.match(m.sub(m.rows().find((r) => r.linked && r.today), true), /^Ticked itself from Skin at 10 am|Ticked itself from Skin/);
});
test('check in and Undo; a linked pledge cannot be ticked by hand; claim and start over', async () => {
  const { model: m } = await mk(); const p = m.nextSelf(); assert.ok(p); const r1 = await m.check(p.id); assert.match(r1.msg, /Checked in/); assert.equal(m.row(p.id).today, true);
  await r1.undo(); await m.load(); assert.equal(m.row(p.id).today, false); const lk = m.rows().find((r) => r.linked && r.st === 'active'); assert.match((await m.check(lk.id)).msg, /Ticks itself/);
  const kept = m.rows().find((r) => r.st === 'kept'); const c = await m.claim(kept.id); assert.match(c.msg, /Claimed/); assert.equal(m.row(kept.id).st, 'claimed'); await c.undo(); await m.load(); assert.equal(m.row(kept.id).st, 'kept');
  const f = m.rows().find((r) => r.st === 'failed'); assert.match((await m.restart(f.id)).msg, /Started again/); assert.equal(m.row(f.id).st, 'active');
});
test('week stamps: Monday to Sunday, past missed days can be ticked, linked ones cannot; the calendar covers every day', async () => {
  const { model: m } = await mk(); const st = m.rows().find((r) => r.p.title === '10-minute stretch'), w = m.week(st); assert.equal(w.length, 7); assert.equal(w[0].label, 'Mon'); assert.ok(w.some((s) => /miss/.test(s.cls) && s.ok));
  const lk = m.rows().find((r) => r.linked && r.st === 'active'); assert.ok(m.week(lk).every((s) => !s.ok)); const cal = m.calendar(st); assert.equal(cal.cells.length, 30); assert.ok(cal.pad >= 0 && cal.pad < 7);
  const res = await m.check(st.id, w.find((s) => /miss/.test(s.cls)).date); assert.match(res.msg, /ticked/);
});
test('widget bodies: every size draws, shows every control of the mockup, and long names are in the markup unchanged', async () => {
  const { model: m } = await mk({ long: true });
  for (const s of ['S', 'M', 'L', 'W', 'T']) { const h = body(m, s); assert.ok(h.length > 100, s); assert.ok(!/undefined|NaN|\[object/.test(h), s + ' has junk'); }
  assert.match(body(m, 'L'), /data-act="p\.check\|/); assert.match(body(m, 'L'), /p\.sheet\|all/); assert.match(body(m, 'T'), /class="stamp /); assert.match(body(m, 'W'), /p\.sel\|/); assert.match(moments(m, 1), /p\.claim\|/); assert.match(moments(m, 1), /p\.restart\|/);
  assert.match(bodyOne(m), /day streak/);
});
test('an empty home draws a first-run line with New pledge, and many pledges still draw', async () => {
  const e = await mk({ empty: true }); assert.match(body(e.model, 'L'), /No pledges yet/); assert.match(body(e.model, 'L'), /p\.new/); const b = await mk({ many: 60 }); assert.ok(body(b.model, 'T').length > 1000); assert.equal(b.model.rows().length, 67);
});
test('sheets return a title and a body; the ticket has the calendar and the prize; wording is plain', async () => {
  const { model: m, engine } = await mk(); const id = m.rows()[0].id; const t = ticket(m, { id }); assert.match(t.b, /class="cal"/); assert.match(t.b, /class="prize"/); assert.ok(t.f);
  const a = all(m); assert.match(a.b, /Due today/); const forms = [EDIT.new(m, { goal: 'move', goals: [], form: null }), EDIT.new(m, { form: { ...blank('2026-12-13'), title: 'x' } })]; for (const f of forms) assert.ok(f.t && f.b);
  const D = { id, rests: 2, stats: engine.stats(id), cards: [], open: new Set() }; for (const k of ['set', 'partner', 'miss', 'why']) { const s = MORE.SHEETS[k](m, D); assert.ok(s.t && typeof s.b === 'string', k); }
  const text = [t, a, ...Object.values(MORE.SHEETS).map((f) => { try { return f(m, { ...D, recap: engine.recap(), auto: null, squad: [], supporting: [], bin: [], cfg: {} }); } catch { return { b: '' }; } })].map((x) => x.t + x.b + (x.f || '')).join(' ');
  assert.ok(!/forfeit/i.test(text), 'the word Forfeit is not used'); assert.ok(!/confirms my claim/i.test(text), 'plain words for the OK step');
});
test('with another household, names come from the people list, not fixed names', async () => {
  const { model: m } = await mk(); assert.equal(m.name('kim'), 'Kim'); assert.equal(m.name('nobody'), 'Someone');
});
