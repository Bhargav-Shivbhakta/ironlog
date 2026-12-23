// The verifier's fixes (2026-12-18): repeats edit and delete, truthful insight cards, the missing Musts (currency, percent split, envelopes, receipt on a transaction),
// one "Spent", friendly words, unique titles, no hint lines in the hub, S and M like the approved mockup.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../core/bus/bus.js';
import { createDevBudget } from './dev.js';
import { widgetBody } from './views.js';
import { createBudgetApp } from './app.js';
import { createExtras } from './extras.js';
import { SECTIONS, ORDER } from './app-sections.js';
import { setCurrency, fmtMoney, currencyInfo } from '../../engines/budget/core.js';
import { money, niceDate, monthYear } from './html.js';
import { createBudgetInsights, dataFromBook } from '../../engines/budget/insights.js';
import { groupByMonth, search } from '../../engines/budget/find.js';
import { recurNext } from '../../engines/budget/recurring.js';
import { createAttachClient } from '../../engines/budget/services/attach.js';
import { createServices } from '../../engines/budget/services/index.js';
import { fakeStorage, fakeCall } from './dev-server.js';

const TODAY = '2026-12-17';
const mk = async () => { setCurrency('USD'); const bus = createBus({ strict: false }); const d = await createDevBudget({ bus, today: () => TODAY, now: () => 7000 }); await d.model.load(); return d; };
const appOf = async (d) => { const D = { book: await d.engine.book(), set: await d.engine.settings(), toggles: [] }; const noop = async () => {}; const app = createBudgetApp({ m: d.model, eng: d.engine, D, services: null, show: noop, redraw: noop }); return { app, D }; };

test('(1) a repeat can be edited and deleted, each with Undo; what it already logged stays', async () => {
  const { engine, model } = await mk();
  const cat = (await engine.book()).personal.categories[0].id;
  const add = await engine.addTxn({ amount: 15, scope: 'personal', type: 'expense', categoryId: cat, note: 'Pool', date: '2026-12-01', repeat: 'monthly' });
  assert.ok(add.ok); let b = await engine.book(); const rec = b.personal.recurring.find((r) => r.note === 'Pool'); assert.ok(rec);
  const sp = SECTIONS.recurring, f = sp.toForm(rec); assert.equal(f.amount, '15'); assert.equal(f.freq, 'monthly'); assert.equal(f.nextDate, recurNext(rec));
  f.amount = '18'; f.freq = 'weekly'; f.nextDate = '2027-01-04'; f.endDate = '2027-03-01'; const built = sp.build(f, {}); assert.ok(!built.error);
  const r = await engine.put('recurring', 'personal', built.rec, rec.id); assert.ok(r.ok);
  b = await engine.book(); const e = b.personal.recurring.find((x) => x.id === rec.id); assert.deepEqual([e.amount, e.freq, e.startDate, e.endDate, e.nextIndex, e.note], [18, 'weekly', '2027-01-04', '2027-03-01', 0, 'Pool']); assert.equal(e.who, rec.who);
  await r.undo(); b = await engine.book(); const u = b.personal.recurring.find((x) => x.id === rec.id); assert.deepEqual([u.amount, u.freq, u.startDate], [15, 'monthly', rec.startDate]);
  assert.match(sp.build({ ...f, amount: '' }, {}).error, /amount/); assert.match(sp.build({ ...f, nextDate: '' }, {}).error, /next date/); assert.match(sp.build({ ...f, nextDate: '2027-02-01', endDate: '2027-01-01' }, {}).error, /end date/);
  const logged = b.personal.transactions.filter((t) => t.recurId === rec.id).length;
  const del = await engine.remove('recurring', 'personal', rec.id); b = await engine.book(); assert.ok(!b.personal.recurring.some((x) => x.id === rec.id)); assert.equal(b.personal.transactions.filter((t) => t.recurId === rec.id).length, logged, 'past entries stay');
  await del.undo(); b = await engine.book(); assert.ok(b.personal.recurring.some((x) => x.id === rec.id));
  // the app form for it opens (it used to say "Something went wrong")
  const { app, D } = await appOf({ engine, model }); app.A.form = { sec: 'recurring', id: rec.id, scope: 'personal', f, err: '' }; const form = app.sheets.form(); assert.equal(form.t, 'Edit repeat'); assert.match(form.f, /b\.fdel/); assert.match(form.b, /Next one on/);
});

test('(2) insight cards say true things on the sample book: no "Needs" where the data exists, never a record id', async () => {
  const { engine, model } = await mk(); const b = await engine.book(), set = await engine.settings();
  const cards = createBudgetInsights().run(dataFromBook(b, TODAY, { me: 'alex', goals: set.goals }), { today: TODAY, viewer: 'alex', owner: 'alex' });
  assert.deepEqual(cards.map((c) => c.id), ['B1', 'B2', 'B3', 'B4']); assert.deepEqual(cards.filter((c) => c.needs), [], 'every card has its data');
  const text = JSON.stringify(cards.map((c) => [c.headline, c.support, c.why])); const ids = new Set(); ['personal', 'shared'].forEach((sc) => Object.values(b[sc]).forEach((l) => Array.isArray(l) && l.forEach((x) => x && x.id && ids.add(x.id))));
  for (const id of ids) assert.ok(!new RegExp('\\b' + id + '\\b').test(text), 'a record id is shown: ' + id);
  // the plan card agrees with the widget
  const f = (await engine.derived()).month, b1 = cards.find((c) => c.id === 'B1'); assert.equal(/on plan/i.test(b1.headline), f.pace.under);
  // with nothing set up the cards ask for it, in plain words
  const empty = createBudgetInsights().run(dataFromBook({ personal: {}, shared: {} }, TODAY), { today: TODAY, viewer: 'alex', owner: 'alex' }); assert.ok(empty.every((c) => c.needs));
  // Budget's own field names: a category `budget`, a monthly bill `dueDay` (paid this month moves it to next month), a goal
  const ok = createBudgetInsights().run(dataFromBook({ personal: { categories: [{ id: 'c1', name: 'Food', budget: 300 }], transactions: [{ id: 't1', categoryId: 'c1', amount: 100, type: 'expense', date: '2026-12-10' }], bills: [{ id: 'b1', name: 'Rent', amount: 500, dueDay: 28, freq: 'monthly', nextDue: null }], accounts: [{ id: 'a1', type: 'Checking', balance: 900 }], income: [{ id: 'i1', amount: 2000, frequency: 'Monthly', nextDate: '2026-12-30' }] }, shared: {} }, TODAY, { goals: [] }), { today: TODAY, viewer: 'me', owner: 'me' });
  assert.ok(!ok.find((c) => c.id === 'B1').needs); assert.ok(!ok.find((c) => c.id === 'B2').needs); assert.equal(ok.find((c) => c.id === 'B2').headline, 'Your bills are covered.');
});

test('(3) currency: one per household, shown everywhere; Undo; nothing converted', async () => {
  const { engine, model } = await mk(); assert.equal(model.sym, '$'); assert.equal(money(1234.5), '$1,234.50'); assert.equal(money(-12, { round: 1 }), '\u2212$12');
  const r = await engine.setCurrency('EUR'); assert.ok(r.ok); assert.equal(engine.currency, 'EUR'); assert.equal(model.sym, '€'); assert.equal(money(1234.5), '€1,234.50'); assert.equal(money(40), '€40');
  assert.match(widgetBody(model, 'L', 'precision'), /€/); assert.doesNotMatch(widgetBody(model, 'L', 'precision'), /\$/);
  setCurrency('USD'); await engine.loadCurrency(); assert.equal(engine.currency, 'EUR', 'read back from the household record');
  await engine.setCurrency('JPY'); assert.equal(money(1234.5), '¥1,235'); assert.equal(currencyInfo().digits, 0);
  await engine.setCurrency('GBP'); assert.equal(fmtMoney(9.999), '£10.00'); assert.equal((await engine.setCurrency('XXX')).ok, false); assert.equal(engine.currency, 'GBP');
  await r.undo(); assert.equal(engine.currency, 'USD', 'Undo goes back to what it was before'); await engine.setCurrency('EUR'); const same = await engine.setCurrency('EUR'); assert.ok(same.ok && same.noUndo);
  const book = await engine.book(); assert.equal(book.personal.transactions.find((t) => t.note === 'Coffee').amount, 4.5, 'amounts are never converted');
  setCurrency('USD');
});

test('(3) split by percent: whole cents that add up, two people and three, plain errors; the usual split kept per category', async () => {
  const { engine, model } = await mk(); const ppl = engine.members(); assert.equal(ppl.length, 3);
  const base = (o) => ({ ...model.newDraft(), amt: '100', cat: 'Groceries', shared: true, payer: 'alex', split: 'percent', ...o });
  let r = await model.act.saveDraft(base({ pct: { alex: '50', sam: '30', priya: '20' } })); assert.ok(r.ok, JSON.stringify(r)); await model.load();
  let t = (await engine.book()).shared.transactions.find((x) => x.amount === 100); assert.deepEqual(t.shares, { alex: 50, sam: 30, priya: 20 }); assert.deepEqual(t.splitPct, { alex: 50, sam: 30, priya: 20 }); assert.equal(t.owedAmount, 50);
  r = await model.act.saveDraft(base({ amt: '100', pct: { alex: '33.33', sam: '33.33', priya: '33.34' } })); assert.ok(r.ok);
  const t2 = (await engine.book()).shared.transactions.filter((x) => x.splitPct && x.splitPct.priya === 33.34)[0]; assert.equal(Math.round(Object.values(t2.shares).reduce((s, v) => s + v, 0) * 100), 10000, 'the parts add up to the total');
  assert.match((await model.act.saveDraft(base({ pct: { alex: '50', sam: '30', priya: '10' } }))).error, /add up to 90%/);
  const edit = model.draftFor(model.rowOf({ ...t, _scope: 'shared' }, (await model.load()).cl)); assert.equal(edit.split, 'percent'); assert.equal(edit.pct.sam, '30');
});

test('(3) split by percent with two people: you type yours, the other covers the rest', async () => {
  setCurrency('USD'); const bus = createBus({ strict: false }); const d = await createDevBudget({ bus, today: () => TODAY, now: () => 7000, seed: false });
  const { createBudget } = await import('../../engines/budget/engine.js'); const { createModel } = await import('./model.js');
  const eng = createBudget({ store: d.store, bus, today: () => TODAY, me: 'alex', partner: 'sam', members: () => ['alex', 'sam'], ids: (() => { let n = 0; return () => 'z' + ++n; })() }), m = createModel({ engine: eng, members: () => [{ uid: 'alex', displayName: 'Alex' }, { uid: 'sam', displayName: 'Sam' }] }); await m.load();
  const draft = { ...m.newDraft(), amt: '90', cat: 'Food', shared: true, payer: 'alex', split: 'percent', pct: { alex: '60' } }; const r = await m.act.saveDraft(draft); assert.ok(r.ok, JSON.stringify(r));
  const t = (await eng.book()).shared.transactions[0]; assert.equal(t.owedAmount, 36); assert.equal(t.splitMethod, 'exact'); assert.deepEqual(t.splitPct, { alex: 60, sam: 40 });
  assert.match((await m.act.saveDraft({ ...draft, pct: {} })).error, /between 0% and 100%/); assert.match((await m.act.saveDraft({ ...draft, pct: { alex: '120' } })).error, /between 0% and 100%/);
});

test('(3) envelope categories: what is left (or over) carries into next month from the month it was switched on; the plan shows what is left to give a job', async () => {
  const { engine } = await mk(); const { carryIn, plan, monthlyIncome } = await import('../../engines/budget/rollover.js');
  const cat = { budget: 100, rollover: true, rolloverFrom: '2026-10' }, spent = { '2026-10': 60, '2026-11': 130 };
  assert.equal(carryIn(cat, '2026-10', (k) => spent[k] || 0), 0, 'nothing before it was switched on'); assert.equal(carryIn(cat, '2026-11', (k) => spent[k] || 0), 40); assert.equal(carryIn(cat, '2026-12', (k) => spent[k] || 0), 10, '40 + 100 − 130');
  assert.equal(carryIn({ budget: 100, rollover: false, rolloverFrom: '2026-10' }, '2026-12', () => 0), 0); assert.equal(carryIn({ budget: 100, rollover: true }, '2026-12', () => 0), 0);
  const c = (await engine.book()).personal.categories.find((x) => x.name === 'Eating out'); await engine.put('categories', 'personal', { rollover: true, rolloverFrom: '2026-10' }, c.id);
  const row = (await engine.derived()).month.cats.find((x) => x.id === c.id); assert.equal(row.carry, 200 * 2 - (await engine.book()).personal.transactions.filter((t) => t.categoryId === c.id && t.date.slice(0, 7) === '2026-10').reduce((s, t) => s + t.amount, 0) - (await engine.book()).personal.transactions.filter((t) => t.categoryId === c.id && t.date.slice(0, 7) === '2026-11').reduce((s, t) => s + t.amount, 0));
  assert.equal(row.budget, 200 + row.carry); const plain = (await engine.derived()).month.cats.find((x) => x.name === 'Groceries'); assert.equal(plain.carry, 0); assert.equal(plain.budget, 600);
  assert.equal(monthlyIncome([{ amount: 100, frequency: 'Monthly' }, { amount: 100, frequency: 'Weekly' }, { amount: 50, frequency: 'One-time' }]), 533.33); assert.deepEqual(plan([{ budget: 300 }, { budget: 100, kind: 'income' }], [{ amount: 1000, frequency: 'Monthly' }]), { budgeted: 300, income: 1000, left: 700 });
});

test('(3) receipt on a transaction: behind the file store, off until it exists; the record keeps only where the file is', async () => {
  const none = createAttachClient({}); assert.equal(none.available(), false); const off = await none.attach('t1', { type: 'image/png', size: 10, bytes: new Uint8Array(2) }); assert.equal(off.ok, false); assert.equal(off.error.code, 'off');
  const storage = fakeStorage(), at = createAttachClient({ storage, now: () => 5, ids: () => 'x' });
  const ok = await at.attach('t1', { type: 'image/png', size: 10, bytes: new Uint8Array([1, 2]) }); assert.ok(ok.ok); assert.deepEqual(ok.receipt, { path: 'budget/receipts/t1-x', mime: 'image/png', size: 10, addedAt: 5 }); assert.deepEqual([...storage.files.get(ok.receipt.path)], [1, 2]);
  assert.equal((await at.attach('t1', { type: 'text/html', size: 1, bytes: new Uint8Array(1) })).error.code, 'bad-type-file'); assert.equal((await at.attach('t1', { type: 'image/png', size: 9e6, bytes: new Uint8Array(1) })).error.code, 'too-large');
  assert.deepEqual([...(await at.view(ok.receipt)).bytes], [1, 2]); assert.ok((await at.remove(ok.receipt)).ok); assert.equal((await at.view(ok.receipt)).error.code, 'not-found');
  const broken = createAttachClient({ storage: { put: async () => { throw new Error('network down'); }, get: async () => {}, remove: async () => {} } }); assert.equal((await broken.attach('t', { type: 'image/png', size: 1, bytes: new Uint8Array(1) })).error.code, 'network');
  const svc = (storage) => createServices({ call: fakeCall({ keys: false }), openLink: async () => ({}), today: () => TODAY, now: () => 1, ids: () => 'i', storage });
  assert.equal((await svc(null).toggles({ attach: true })).find((x) => x.id === 'attach').on, false); const on = (await svc(fakeStorage()).toggles({ attach: true })).find((x) => x.id === 'attach'); assert.deepEqual([on.on, on.disabled], [true, false]);
  const { engine } = await mk(); const tx = (await engine.book()).personal.transactions[0], r = await engine.setReceipt('personal', tx.id, ok.receipt); assert.equal((await engine.book()).personal.transactions.find((t) => t.id === tx.id).receipt.path, ok.receipt.path); await r.undo(); assert.equal((await engine.book()).personal.transactions.find((t) => t.id === tx.id).receipt || null, null);
  // editing the transaction keeps the receipt
  await engine.setReceipt('personal', tx.id, ok.receipt); const e = await engine.editTxn('personal', tx.id, { amount: tx.amount + 1, scope: 'personal', type: 'expense', categoryId: tx.categoryId, note: tx.note, date: tx.date }); assert.ok(e.ok); assert.ok((await engine.book()).personal.transactions.find((t) => t.id === tx.id).receipt);
});

test('(6) one "Spent" for a month: History headers count your part, as the month sheet and the widget do', async () => {
  const { engine } = await mk(), d = await engine.derived(), b = d.book, all = search(b, {}, { limit: 1000 }).rows, g = groupByMonth(all, 'en-US', 'alex').find((x) => x.key === '2026-12');
  assert.equal(g.spent, Math.round(d.month.spent * 100) / 100); const whole = groupByMonth(all).find((x) => x.key === '2026-12').spent; assert.ok(whole > g.spent, 'whole shared amounts would be more');
});

test('(7) S and M follow the approved mockup: budget left of the budget with its bar; M keeps the category line', async () => {
  const { model } = await mk(), v = model.state.v, f = v.month, $ = (x) => money(x, { round: 1 });
  for (const l of ['precision', 'daylight', 'almanac']) { const s = widgetBody(model, 'S', l); assert.ok(s.includes($(f.limit - f.spent)), l); assert.ok(!s.includes($(v.left)) || v.left === f.limit - f.spent, l + ' must not show the accounts number'); }
  assert.match(widgetBody(model, 'S', 'almanac'), /left of \$2,000/);
  const M = widgetBody(model, 'M', 'precision'); assert.ok(M.includes($(f.limit - f.spent)) && /left of \$2,000/.test(M)); assert.match(M, /class="xr cm"/, 'the closest-category line is there with 3 people'); assert.match(M, /You are owed|You owe|All settled/); assert.doesNotMatch(M, /owes you .* · /);
});

test('(5) words: friendly dates, singular form titles, unique screen titles, hub without hint lines', async () => {
  assert.equal(niceDate('2026-12-31', TODAY), 'Thu 31 Dec'); assert.equal(niceDate('2029-10-05', TODAY), 'Fri 5 Oct 2029'); assert.equal(monthYear('2029-10'), 'Oct 2029'); assert.equal(niceDate('', TODAY), '');
  const d = await mk(), { app, D } = await appOf(d), { engine } = d;
  const titles = [], seen = (t, b) => { titles.push(t); assert.ok(!/\b20\d\d-\d\d(-\d\d)?\b/.test(b), t + ': raw date in ' + (b.match(/\b20\d\d-\d\d(-\d\d)?\b/) || [])[0]); { b = b.replace(/<[^>]*>/g, ' '); const bad = b.match(/undefined|NaN|\[object|\bbd\d+\b/); assert.ok(!bad, t + ' shows a raw value: ' + (bad && b.slice(Math.max(0, bad.index - 60), bad.index + 40))); } };
  const hub = app.sheets.hub(); assert.ok(!/<small>/.test(hub.b), 'no hint line under any option'); assert.ok((hub.b.match(/class="wl rowbtn/g) || []).length >= 28, 'every screen still has its row'); assert.equal((hub.b.match(/class="lab"/g) || []).length, 6, 'Budget settings first, then five groups (Settings v2)'); assert.match(hub.b, /data-act="b\.settings"/);
  const sheetsJson = []; for (const id of [...ORDER, 'currency']) { app.A.sec = id; const c = app.sheets.sec(); sheetsJson.push(c.t); seen(c.t, c.b); }
  for (const [sec, noun] of [['accounts', 'account'], ['categories', 'category'], ['bills', 'bill'], ['investments', 'holding'], ['income', 'income'], ['debt', 'debt'], ['recurring', 'repeat']]) { app.A.form = { sec, id: 'x', scope: 'personal', f: {}, err: '' }; assert.equal(app.sheets.form().t, 'Edit ' + noun); app.A.form.id = ''; assert.equal(app.sheets.form().t, 'New ' + noun); }
  app.A.form = { sec: 'contrib', id: 'g-trip', scope: 'personal', f: { amount: '', date: TODAY }, err: '' }; assert.equal(app.sheets.form().t, 'Add money');
  assert.equal(new Set(sheetsJson).size, sheetsJson.length, 'every screen has its own title: ' + sheetsJson.join(' | '));
  const { SHEETS } = await import('./sheets.js'); const m = d.model; D.imp = { text: '' }; D.review = []; const ex = createExtras({ m, eng: engine, D, services: null, done: async () => {}, show: async () => {}, redraw: async () => {}, reload: async () => {} });
  const all = { ...Object.fromEntries(Object.entries(SHEETS).filter(([k]) => ['month', 'needs', 'review', 'import', 'autos', 'services'].includes(k)).map(([k, f]) => [k, f(m, D)])), ...Object.fromEntries(Object.entries(ex.sheets).map(([k, f]) => [k, f(m, D)])) };
  const names = Object.values(all).map((c) => c.t); assert.equal(new Set(names).size, names.length, 'sheet titles are unique: ' + names.join(' | ')); assert.ok(!names.includes('Review') || names.filter((x) => x === 'Review').length === 1);
  assert.match(all.settleup.b, /tap "I paid" or "They paid"/); for (const [k, c] of Object.entries(all)) seen(k, c.b);
});

// ---------- polish round 2026-12-21 (second verifier) ----------
import { pctTotalText, tx as txSheet } from './sheets.js';
import { categoryChart } from '../../engines/budget/month.js';
import { currencyWords } from '../../engines/budget/core.js';

test('(P1) a kept split becomes the default for the next shared entry in that category; a chosen split is not overridden', async () => {
  const { model } = await mk(), set = { splitUsual: { 'Eating out': { alex: 50, sam: 30, priya: 20 } } };
  const d = { ...model.newDraft(), cat: 'Eating out', shared: true }; model.applyUsual(d, set); assert.equal(d.split, 'percent'); assert.deepEqual(d.pct, { alex: '50', sam: '30', priya: '20' });
  const other = { ...model.newDraft(), cat: 'Fun', shared: true }; model.applyUsual(other, set); assert.equal(other.split, 'half');
  const mine = { ...model.newDraft(), cat: 'Eating out', shared: false }; model.applyUsual(mine, set); assert.equal(mine.split, 'half', 'not shared: nothing to split');
  const picked = { ...model.newDraft(), cat: 'Eating out', shared: true, split: 'exact', splitPicked: true }; model.applyUsual(picked, set); assert.equal(picked.split, 'exact');
  const sw = { ...model.newDraft(), cat: 'Eating out', shared: true }; model.applyUsual(sw, set); sw.cat = 'Fun'; model.applyUsual(sw, set); assert.equal(sw.split, 'half', 'a category without a kept split goes back to equal');
  const html = txSheet(model, { tx: d, toggles: [], err: '' }).b; assert.match(html, /value="50"/);
});

test('(P2) the percent total is live text, and a percent error sits next to the percent fields, not under Amount', async () => {
  const { model } = await mk(), d = { ...model.newDraft(), amt: '100', cat: 'Fun', shared: true, split: 'percent', pct: { alex: '50', sam: '30' } };
  assert.equal(pctTotalText(model, d), '80% of 100%. The parts must add up to 100%.'); d.pct.priya = '20'; assert.equal(pctTotalText(model, d), '100% of 100%. The parts must add up to 100%.');
  const bad = await model.act.saveDraft({ ...d, pct: { alex: '50', sam: '30', priya: '10' } }); assert.equal(bad.field, 'pct');
  const html = txSheet(model, { tx: d, toggles: [], err: bad.error, errField: 'pct' }).b, at = html.indexOf('data-pct-err');
  assert.ok(at > html.indexOf('data-pct-total') && at > html.indexOf('tx-pct-alex'), 'the error is after the percent fields'); assert.equal((html.match(/role="alert"/g) || []).length, 1, 'shown once');
  const other = txSheet(model, { tx: d, toggles: [], err: 'Enter an amount', errField: '' }).b; assert.ok(other.indexOf('role="alert"') < other.indexOf('tx-pct-alex'), 'other errors stay at the top');
});

test('(P3) words: import result names the real screen and is silent when nothing is new; money signs in Why?; the amount label follows the currency; short envelope help', async () => {
  const d = await mk(), { SHEETS } = await import('./sheets.js'), m = d.model;
  const some = SHEETS.import(m, { imp: { text: 'x', rows: { fresh: [1, 2], dup: [], skipped: 0 } } }).b, none = SHEETS.import(m, { imp: { text: 'x', rows: { fresh: [], dup: [1, 2], skipped: 0 } } }).b;
  assert.match(some, /They wait in New from bank or file\./); assert.doesNotMatch(some, /in Review/); assert.doesNotMatch(none, /They wait/); assert.match(none, /2 already here/);
  const { app, D } = await appOf(d); app.A.sec = 'charts'; app.A.fresh = { whyB1: true, whyB2: true }; const out = app.sheets.sec().b.replace(/<[^>]*>/g, ' ');
  assert.match(out, /Under plan\s+\$\d/); assert.match(out, /Bills due\s+\$\d/); assert.doesNotMatch(out, /Under plan\s+\d/, 'every number in a card has the sign');
  assert.equal(currencyWords('EUR'), 'euros'); await d.engine.setCurrency('EUR'); assert.match(widgetBody(d.model, 'L', 'precision'), /aria-label="Amount in euros"/); setCurrency('USD');
  assert.match(widgetBody(d.model, 'L', 'precision'), /aria-label="Amount in dollars"/);
  const c = SECTIONS.categories.fields.find((f) => f.k === 'rollover'); assert.equal(c.help, 'Unspent money moves to next month.');
});

test('(P4) the month rows add up to Spent: your part of shared spending is named, shared rows say "(shared)", category list keeps its order', async () => {
  const { engine, model } = await mk(), v = (await model.load()), f = v.month, { SHEETS } = await import('./sheets.js'), html = SHEETS.month(model).b;
  const rows = f.cats.reduce((s, c) => s + c.spent, 0), rest = Math.round((f.spent - rows) * 100) / 100; assert.ok(rest > 0, 'the sample has shared spending outside the budgeted rows');
  assert.ok(html.includes('Other: ' + money(rest, { round: 1 })), 'the leftover is said'); assert.equal(Math.round((rows + rest) * 100), Math.round(f.spent * 100));
  const b = await engine.book(), plain = categoryChart(b, TODAY), mine = categoryChart(b, TODAY, 'alex');
  assert.ok(!plain.some((x) => /shared/.test(x.name)), 'the live app chart is unchanged'); assert.ok(mine.some((x) => x.name === 'Groceries (shared)')); assert.ok(mine.find((x) => x.name === 'Groceries (shared)').amount < plain.find((x) => x.name === 'Groceries' && x.amount < 100).amount, 'your part, not the whole 64.40'); assert.ok(mine.reduce((s, x) => s + x.amount, 0) <= f.spent + 0.01, 'the chart (top 8) never shows more than Spent');
  const { app } = await appOf({ engine, model }); app.A.sec = 'categories'; const before = app.sheets.sec().b; await engine.put('categories', 'personal', { budget: 650 }, b.personal.categories.find((c) => c.name === 'Groceries').id);
  const a2 = await appOf({ engine, model }); a2.app.A.sec = 'categories'; const names = (h) => [...h.matchAll(/<span>([^<]+)<\/span><small>(Mine|Shared)/g)].map((x) => x[2] + ':' + x[1]); assert.deepEqual(names(a2.app.sheets.sec().b), names(before), 'an edit does not move the row');
});

// ---------- tap shortcuts (tap counter 2026-12-21: weekly jobs <= 3 real taps) ----------
test('(T) the widget has one-tap ways in: Search, All of Budget, repeats and Add a bill on the Bills tab, category meters in the month sheet', async () => {
  const { model } = await mk(); model.state.panel = 'bills'; await model.load();
  const L = widgetBody(model, 'L', 'precision'); assert.match(L, /class="tabrow"/); assert.match(L, /data-act="b\.history"[^>]*aria-label="Search all transactions"/); assert.match(L, /data-act="b\.menu"[^>]*aria-label="All of Budget"/);
  assert.match(L, /data-act="b\.rrow\|personal\|[^"]+"/, 'a repeat can be opened from the Bills tab'); assert.match(L, /data-act="b\.addbill"/); assert.doesNotMatch(L, /aria-label="Search all transactions"[^>]*>[^<]*<svg[^]*Search<\/button>/);
  const { SHEETS } = await import('./sheets.js'); const month = SHEETS.month(model).b; assert.match(month, /data-act="b\.catedit\|(personal|shared)\|[^"]+"/); assert.doesNotMatch(widgetBody(model, 'T', 'precision'), /b\.catedit/, 'in the widget the meters stay plain');
});
test('(T) History: category and month are one tap each (no Filters step); the import shows its result without a Check step', async () => {
  const d = await mk(), { app } = await appOf(d); const ex = createExtras({ m: d.model, eng: d.engine, D: { book: await d.engine.book(), set: {}, toggles: [] }, services: null, done: async () => {}, show: async () => {}, redraw: async () => {}, reload: async () => {} });
  const h = ex.sheets.history(d.model, {}).b; assert.match(h, /data-act="b\.hcat\|Groceries"/); assert.match(h, /data-act="b\.hwhen\|last"/); assert.doesNotMatch(h, /Hide filters/);
  const { importResult, importFoot, SHEETS } = await import('./sheets.js'); assert.match(importResult({ rows: { fresh: [1], dup: [], skipped: 0 } }), /<b>1<\/b> new/); assert.match(importFoot({ rows: { fresh: [1, 2] } }), /Import 2/); assert.match(importFoot({}), /disabled/);
  assert.doesNotMatch(SHEETS.import(d.model, { imp: { text: '' } }).f, /Check the file/);
});

test('(V3) Bills tab: 5 repeats are all one tap away, with See all; month meters show they open; a bad paste is called text', async () => {
  const { model } = await mk(); model.state.panel = 'bills'; await model.load();
  const L = widgetBody(model, 'L', 'precision'); assert.equal((L.match(/data-act="b\.rrow\|/g) || []).length, 5); assert.match(L, /data-act="b\.allrepeats"[^>]*>See all repeats/);
  const { SHEETS } = await import('./sheets.js'); assert.match(SHEETS.month(model).b, /class="cm cmbtn"[^]*?chev[^]*?<\/button>/);
  const src = (await import('node:fs')).readFileSync(new URL('./widget.js', import.meta.url), 'utf8'); assert.doesNotMatch(src, /That file has no rows|from that file/); assert.match(src, /No rows found in that text/);
});
