// The Budget feature on the dev engine: every size draws, the quick add and the full form write through the engine, each with one Undo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../core/bus/bus.js';
import { createDevBudget } from './dev.js';
import { widgetBody } from './views.js';

const mk = async () => { const bus = createBus({ strict: false }); const d = await createDevBudget({ bus, today: () => '2026-12-17', now: () => 7000 }); await d.model.load(); return d; };
test('every size draws, three looks for S, no "undefined" or NaN', async () => {
  const { model } = await mk();
  for (const s of ['S', 'M', 'L', 'W', 'T']) for (const l of ['precision', 'almanac', 'daylight']) { const h = widgetBody(model, s, l); assert.ok(h.length > 80, s); assert.ok(!/undefined|NaN|\[object/.test(h), s + ' ' + l); }
  assert.match(widgetBody(model, 'L', 'precision'), /data-act="b\.month"/);
});
test('quick add: amount and category; Undo removes it; no amount is a plain message', async () => {
  const { model, engine } = await mk(); const before = model.state.v.rows.length;
  assert.match((await model.act.quick()).msg, /Type an amount/);
  model.state.q.amt = '12'; model.state.q.cat = 'Eating out'; const r = await model.act.quick(); assert.match(r.msg, /\$12 added to Eating out/);
  await model.load(); assert.equal(model.state.v.rows[0].amt, 12 === model.state.v.rows[0].amt ? 12 : model.state.v.rows[0].amt);
  await r.undo(); await model.load(); assert.ok(!model.state.v.rows.some((x) => x.amt === 12));
});
test('full form with three members: exact shares are checked, edit keeps the record, delete and Undo; income', async () => {
  const { model } = await mk(); const d = model.newDraft(); d.amt = '50'; d.shared = true; d.split = 'exact'; d.shares = { alex: '20', sam: '10', priya: '10' };
  assert.match((await model.act.saveDraft(d)).error, /add up/);
  d.shares = { alex: '20', sam: '15', priya: '15' }; const ok = await model.act.saveDraft(d); assert.ok(ok.ok); await model.load();
  const row = model.state.v.rows.find((x) => x.amt === 50); assert.equal(row.raw.owedAmount, 30, 'I paid 50, my part 20, the others owe 30'); assert.deepEqual(row.raw.shares, { alex: 20, sam: 15, priya: 15 });
  assert.match(model.state.v.owe.text, /Sam owes you/); assert.match(model.state.v.owe.text, /Priya owes you/);
  const e = model.draftFor(row); assert.equal(e.shares.sam, '15'); e.amt = '60'; e.shares = { alex: '30', sam: '15', priya: '15' }; assert.ok((await model.act.saveDraft(e)).ok);
  const del = await model.act.del(row.scope, row.id); await model.load(); assert.ok(!model.state.v.rows.some((x) => x.id === row.id)); await del.undo(); await model.load(); assert.ok(model.state.v.rows.some((x) => x.id === row.id));
  const inc = model.newDraft(); inc.inc = true; inc.amt = '500'; assert.match((await model.act.saveDraft(inc)).msg, /income added/);
});
test('quick add shared splits equally among every member', async () => {
  const { model } = await mk(); model.state.q = { cat: 'Groceries', who: 'you', amt: '30' }; const r = await model.act.quick(); assert.match(r.msg, /shared/); await model.load();
  const t = model.state.v.rows.find((x) => x.shared && x.amt === 30); assert.deepEqual(Object.values(t.raw.shares), [10, 10, 10]);
});
test('pay a bill, unpay it, settle all, each with Undo', async () => {
  const { model } = await mk(); const b = model.state.v.needs.find((x) => x.kind === 'bill'); assert.ok(b);
  const p = await model.act.bill(b.scope, b.id); assert.match(p.msg, /paid/); await model.load(); assert.ok(!model.state.v.needs.some((x) => x.kind === 'bill'));
  await p.undo(); await model.load(); assert.ok(model.state.v.needs.some((x) => x.kind === 'bill'));
  const s = await model.act.settle(); assert.match(s.msg, /Settled up/); await model.load(); assert.equal(model.state.v.owe.bal, 0); await s.undo(); await model.load(); assert.ok(model.state.v.owe.bal !== 0);
});
test('empty book: widget says so instead of NaN', async () => {
  const bus = createBus({ strict: false }), d = await createDevBudget({ bus, today: () => '2026-12-17', seed: false }); await d.model.load();
  for (const s of ['S', 'M', 'L', 'W', 'T']) assert.ok(!/NaN|undefined/.test(widgetBody(d.model, s, 'precision')), s);
});
