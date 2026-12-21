// The "who is not a function" bug, and every app page drawn on the real engine (made-up Alex and Sam): no throw, the words that matter are there, long names do not break it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../core/bus/bus.js';
import { createDevChores } from './dev.js';
import { createModel } from './model.js';
import { createApp } from './lazy.js';
import { PAGE_VIEWS, PAGE_ROUTES, viewOf, routeOf } from './pages.js';

const TODAY = '2026-12-14', text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const flags = { weather: true, proof: true, helper: true }, call = async () => ({ days: [{ date: TODAY, code: 61, rainPct: 90, maxC: 15, minC: 8 }, { date: '2026-12-15', code: 1, rainPct: 5, maxC: 15, minC: 8 }] });
const mk = (o = {}) => createDevChores({ bus: createBus({ strict: false }), today: () => TODAY, history: true, call, flags, ...o });

test('who is not a function: the model takes who as a function, a string or nothing, and never throws', async () => {
  const { engine, model } = await mk();
  for (const who of [() => 'alex', 'alex', undefined, null]) { const m = createModel({ engine, who, people: who === undefined ? undefined : ['alex', 'sam'], nameOf: undefined, today: TODAY, kv: model.kv }); await m.load(); assert.equal(typeof m.me, 'function'); assert.ok(m.b.today); m.people(); m.name('sam'); }
});
test('page routes: one per page, named chores-<page>, and the router name maps back', () => {
  assert.equal(Object.keys(PAGE_ROUTES).length, PAGE_VIEWS.length);
  for (const v of PAGE_VIEWS) { assert.equal(PAGE_ROUTES[routeOf(v)].door, 'chores'); assert.equal(viewOf(routeOf(v)), v); }
  assert.equal(viewOf('chores'), null); assert.equal(viewOf('diet-history'), null);
});
test('every page draws on real data, with long names too', async () => {
  for (const long of [false, true]) {
    const { engine, model: m } = await mk({ long }); await m.load();
    await engine.services.set('helper', true); const app = createApp({ m, eng: engine }), seen = {};
    for (const n of PAGE_VIEWS) { const arg = n === 'link' ? m.b.all[0].id : undefined, D = await app.prep(n, arg, {}), c = app.views[n](m, D); assert.ok(c.t && c.b.length > 20, n); seen[n] = text(c.b); }
    assert.match(seen.history, /Consistency/); assert.match(seen.history, /Activity/); assert.match(seen.people, /You are Alex/); assert.match(seen.backup, /Save a copy/);
    assert.match(seen.points, /Off until/); assert.match(seen.season, /Resting now/); assert.match(seen.services, /Weather/); assert.match(seen.helpers, /Live links/);
  }
});
test('history: the log search finds a person by name, not only by id', async () => {
  const { engine, model: m } = await mk(); await m.load(); const app = createApp({ m, eng: engine }), D = await app.prep('history', undefined, {});
  const { filterRows } = await import('./app-b.js'); const sam = filterRows(m, D.all, { q: 'Sam', person: 'all', from: '', to: '' });
  assert.ok(sam.length > 0 && sam.every((h) => (h.doers || [h.by]).includes('sam') || /sam/i.test(h.task + (h.notes || ''))));
  assert.equal(filterRows(m, D.all, { q: 'zzzz', person: 'all', from: '', to: '' }).length, 0);
});

// ---- the Add / Edit form: start date, time of day, steps, supplies and notes (CHR-072, CHR-073) are saved and shown ----
test('add form: the five live fields are in the form, prefilled on edit, and the sheet draws them', async () => {
  const { add } = await import('./sheets.js');
  const { engine, model: m } = await mk(); await m.load();
  const f = { name: 'Wipe the shelf', room: 'Kitchen', freq: 'everyNDays', n: '5', days: [], who: ['alex'], min: '10', season: '', weather: '', proof: false, start: '2026-12-10', time: '18:00', steps: 'Clear it\n\n  Wipe it  \nDry it', sup: 'Cloth, spray ,', notes: 'Use the blue cloth' };
  const html = add(m, { form: f, rooms: [], err: '' }).b, text2 = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  for (const id of ['ad-s', 'ad-t', 'ad-st', 'ad-su', 'ad-no']) assert.match(html, new RegExp('id="' + id + '"'));
  assert.match(html, /value="2026-12-10"/); assert.match(html, /value="18:00"/); assert.match(text2(html), /Clear it Wipe it Dry it/); assert.match(html, /value="Cloth, spray ,"/); assert.match(html, /value="Use the blue cloth"/);
  assert.doesNotMatch(add(m, { form: { ...f, freq: 'daily' }, rooms: [], err: '' }).b, /id="ad-s"/, 'start date is for Every N days only');
});
test('add form: a new chore keeps the details, and shows them; edit changes them; an empty form changes nothing else', async () => {
  const { detailsOf, newDetails, stepsOf, supsOf } = await import('./host.js');
  const { chore } = await import('./sheets.js');
  const { engine, model: m } = await mk(); await m.load();
  const f = { name: 'Wipe the shelf', room: 'Kitchen', freq: 'everyNDays', n: '5', days: [], who: ['alex'], min: '10', start: '2026-12-10', time: '18:00', steps: 'Clear it\n\n  Wipe it  \nDry it', sup: 'Cloth, spray ,', notes: ' Use the blue cloth ' };
  assert.deepEqual(stepsOf(f), ['Clear it', 'Wipe it', 'Dry it']); assert.deepEqual(supsOf(f), ['Cloth', 'spray']);
  const r = await engine.add({ name: f.name, room: 'Kitchen', category: 'Kitchen', freqType: f.freq, n: f.n, freqDays: 5, days: [], assigned: ['alex'], estimatedMinutes: 10, effort: 2, ...newDetails(f) });
  assert.ok(r.ok, JSON.stringify(r)); await m.load();
  const row = m.rowOf(r.id); assert.equal(row.dueTime, '18:00'); assert.deepEqual(row.steps, ['Clear it', 'Wipe it', 'Dry it']); assert.deepEqual(row.supplies, ['Cloth', 'spray']); assert.equal(row.note, 'Use the blue cloth');
  const c0 = await engine.chore(r.id); assert.equal(c0.startDate, '2026-12-10');
  const t = chore(m, { id: r.id, min: '2026-12-15', in3: '2026-12-17', note: '', when: 'now', date: '' }).b.replace(/<[^>]+>/g, ' ');
  assert.match(t, /Wipe it/); assert.match(t, /Cloth, spray/);
  // edit: change them all, and clear the steps
  const g = { ...f, time: '07:30', steps: '', sup: 'Cloth', notes: '', start: '' };
  const e = await engine.edit(r.id, { name: g.name, ...detailsOf(g) }); assert.ok(e.ok); await m.load();
  const row2 = m.rowOf(r.id); assert.equal(row2.dueTime, '07:30'); assert.deepEqual(row2.steps, []); assert.deepEqual(row2.supplies, ['Cloth']); assert.equal(row2.note, null);
  assert.equal((await engine.chore(r.id)).startDate || null, null);
  // a new chore with the boxes empty gets no details of its own (the how-to inferred from the name stays)
  assert.deepEqual(newDetails({ ...f, start: '', time: '', steps: '', sup: '', notes: '', freq: 'daily' }), {});
  const dish = await engine.add({ name: 'Do the dishes', freqType: 'daily', days: [], assigned: ['alex'], estimatedMinutes: 15, effort: 2, ...newDetails({ freq: 'daily', start: '', time: '', steps: '', sup: '', notes: '' }) }); await m.load();
  assert.ok(m.rowOf(dish.id).steps.length > 0, 'inferred steps kept');
});

// ---- the chores-link page opened with no chore (a deep link, or a route restored after a reload) ----
test('link page: no chore, or a chore that is gone, shows a picker and never throws', async () => {
  const { engine, model: m } = await mk(); await m.load(); const app = createApp({ m, eng: engine });
  for (const arg of [undefined, null, '', 'no-such-chore']) {
    const D = await app.prep('link', arg, {}), c = app.views.link(m, D), t = text(c.b);
    assert.ok(D.pick && D.pick.length === m.b.all.length, 'a picker with every chore'); assert.match(t, new RegExp(m.b.all[0].name.slice(0, 8))); assert.match(c.b, /data-act="c\.link\.open\|/); assert.match(c.sub, /Pick a chore/);
  }
  const D = await app.prep('link', m.b.all[0].id, {}); assert.ok(D.row && !D.pick); assert.match(text(app.views.link(m, D).b), /Linked now/);
  // before the model has loaded
  const fresh = createModel({ engine, who: () => 'alex', people: ['alex', 'sam'], today: TODAY, kv: m.kv }), app2 = createApp({ m: fresh, eng: engine });
  assert.ok((await app2.prep('link', undefined, {})).pick);
});
test('U-10: the tools page, Automations, Connections and Cannot-do-it have names only; the help lines are one short line', async () => {
  const { engine, model: m } = await mk(); await m.load(); await engine.services.set('helper', true); const app = createApp({ m, eng: engine });
  const hub = app.views.hub(m, await app.prep('hub', undefined, {})); assert.doesNotMatch(hub.b.replace(/<small>(On|Off|\d+ resting now)<\/small>/g, ''), /<small>/); assert.ok(!hub.sub);
  const svc = app.views.services(m, await app.prep('services', undefined, {})); assert.ok(!svc.sub); assert.doesNotMatch(svc.b, /Move outdoor|Let a cleaner|Add a photo when|works fully without/);
  const { automations } = await import('./sheets2.js'); const eng = engine;
  const A = { rules: eng.automations.rules, modes: await eng.automations.modes(), proposals: [], runs: [], locked: {} }; const au = automations(m, { auto: A }); assert.ok(!au.sub); assert.doesNotMatch(au.b, /A nudge|Pauses chores|Adds low supplies/);
  const words = (h) => text(h).split(' ').filter(Boolean).length;
  const pts = text(app.views.points(m, await app.prep('points', undefined, {})).b); assert.doesNotMatch(pts, /A point is the effort/);
  for (const n of ['points', 'season', 'helpers']) for (const p of (app.views[n](m, await app.prep(n, undefined, {})).b.match(/<p class="note">.*?<\/p>/g) || [])) assert.ok(words(p) <= 14, n + ': ' + text(p));
});

// ---- the verifier's second round ----
test('a start date is kept only on an Every N days chore (add and edit), and a chore that stops being one loses it', async () => {
  const { detailsOf, newDetails } = await import('./host.js');
  const f = { freq: 'daily', start: '2026-12-10', time: '', steps: '', sup: '', notes: '' };
  for (const freq of ['daily', 'specificDays', 'asNeeded']) { assert.equal(detailsOf({ ...f, freq }).startDate, null, freq); assert.equal(newDetails({ ...f, freq }).startDate, undefined, freq); }
  assert.equal(detailsOf({ ...f, freq: 'everyNDays' }).startDate, '2026-12-10'); assert.equal(newDetails({ ...f, freq: 'everyNDays' }).startDate, '2026-12-10');
  const { engine, model: m } = await mk(); await m.load();
  const r = await engine.add({ name: 'Rinse the bins', freqType: 'everyNDays', n: '4', freqDays: 4, days: [], assigned: ['alex'], estimatedMinutes: 10, effort: 2, startDate: '2026-12-10' });
  await engine.edit(r.id, { freqType: 'daily', ...detailsOf({ ...f, freq: 'daily' }) }); assert.equal((await engine.chore(r.id)).startDate || null, null);
});
test('times follow the 12 or 24 hour setting (Reminders, chore sheet), and the sheet avatar is the real person', async () => {
  const { reminders, } = await import('./sheets2.js'); const { chore } = await import('./sheets.js');
  const mk2 = async (h24) => { const { engine, model: m0 } = await mk(); const m = createModel({ engine, who: () => 'alex', people: ['alex', 'sam'], nameOf: (x) => ({ alex: 'Alex', sam: 'Sam' }[x] || x), today: TODAY, kv: m0.kv, hour24: h24 }); await m.load(); return { engine, m }; };
  for (const h24 of [false, true]) {
    const { engine, m } = await mk2(h24), D = { rem: await engine.reminders.prefs(), remPlan: [{ title: 'Water the plants', body: 'Due at 6:00 PM', at: '18:05' }], autoModes: {} };
    const t = text(reminders(m, D).b); assert.match(t, h24 ? /18:05/ : /6:05 PM/); assert.doesNotMatch(t, h24 ? /6:05 PM/ : /18:05/);
  }
  const { engine, m } = await mk2(false), mine = m.b.all.find((r) => r.assignedTo.includes('alex'));
  const h = chore(m, { id: mine.id, min: '2026-12-15', in3: '2026-12-17', note: '', when: 'now', date: '' }).b;
  assert.match(h, /<span class="avatar who[^"]*" title="Alex"[^>]*>A<\/span>/); assert.doesNotMatch(h, />Y<\/span>/);
});
test('chores-widget.css is current (css-split.py would write the same file) and keeps the frame size rules', async () => {
  const { readFileSync } = await import('node:fs'), { execFileSync } = await import('node:child_process'), here = new URL('.', import.meta.url).pathname, f = here + 'chores-widget.css', was = readFileSync(f, 'utf8');
  execFileSync('python3', [here + 'css-split.py']); assert.equal(readFileSync(f, 'utf8'), was, 'run python3 features/chores/css-split.py');
  for (const k of ['widget--S', 'widget--M', '.fitrow[hidden]', '.chev{display:none}']) assert.ok(was.includes(k), k);
});
