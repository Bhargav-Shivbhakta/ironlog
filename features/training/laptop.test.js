// The Training laptop page's screens (laptop-today.js, laptop-pages.js) drawn from the dev model: no empty values, every control does something
// (the widget's acts, the app pages' acts, or the page's own), and every row and button has a name.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createBus } from '../../core/bus/bus.js';
import { memoryKv } from '../../data/sync/kv.js';
import { createDevTraining } from './dev.js';
import * as T from './laptop-today.js';
import * as P from './laptop-pages.js';
import { readyProgrammes, readyDraft, pickReady } from '../../engines/training/programmes.js';
import { records } from './laptop-data.js';
import { openLibrary } from './library.js';

const src = ['widget.js', 'widget-more.js'].map((f) => readFileSync(new URL('./' + f, import.meta.url), 'utf8')).join('\n'), pagesSrc = readFileSync(new URL('./pages.js', import.meta.url), 'utf8');
const lapSrc = readFileSync(new URL('./laptop.js', import.meta.url), 'utf8');
const has = (k, s) => new RegExp(`(^|[\\s,{])('${k.replace(/\./g, '\\.')}'|${/^[a-z]+$/i.test(k) ? k : '\\0'})\\s*:`, 'm').test(s);
async function setup(day = '2026-12-22') {
  const t = Date.parse(day + 'T18:00:00Z'), d = await createDevTraining({ bus: createBus({ strict: false }), kv: memoryKv(), today: () => day, now: () => t }), m = d.model, e = d.engine; await m.load(); await m.act.tick('0|0');
  const lib = openLibrary(JSON.parse(readFileSync(new URL('./library/exercises.json', import.meta.url), 'utf8')));
  const [rows, daily, cardioRows, an, units, plan, week] = await Promise.all([e.history.rows('lift'), e.history.rows('daily'), e.history.rows('cardio'), e.analytics(), e.units.all(), e.plan(day), m.week()]);
  const X = { rows, daily, cardioRows, an, units, plan, week, lifted: new Set(), when: 'Week 3 of Base, about 55 min', prevDay: '2026-12-21', lib, kit: 'gym', planName: 'My programme', deloadEvery: 4, recordDates: new Set(records(rows, day, 400, 999).map((r) => r.date)),
    ready: readyProgrammes(), draftOf: (id) => readyDraft(id, day), starters: pickReady({ kit: 'gym' }).slice(0, 3), about: (x) => { const y = lib.match(x.name); return y ? lib.label(y) : 'x'; }, cards: [{ label: 'Strength', headline: 'Up' }], diet: false };
  return { m, X };
}
const screens = (m, X) => { const U = { show: 'training', range: '12w', hweeks: 8 };
  return { today: T.today(m, X) + T.todayTools(m, X), detail: T.detail(m, X, 0) + T.detailTools(0), training: P.progress(m, X, U) + P.progressTools(U), body: P.progress(m, X, { ...U, show: 'body' }), food: P.progress(m, X, { ...U, show: 'food' }),
    history: P.history(m, X, U) + P.historyTools(), programme: P.programme(m, X, U) + P.programmeTools(X), empty: P.programme(m, { ...X, plan: null }, U), ready: P.ready(m, X, {}) + P.readyTools() }; };
test('every screen draws real values, and every control is wired and named', async () => {
  const { m, X } = await setup(), S = screens(m, X);
  for (const [name, h] of Object.entries(S)) {
    assert.doesNotMatch(h, /undefined|NaN|\[object |null kg/, name);
    for (const [, a] of h.matchAll(/data-act="t\.([a-z.]+)/g)) assert.ok(has(a, src), `${name}: t.${a} is a widget act`);
    for (const [, a] of h.matchAll(/data-act="tp\.([a-z.]+)/g)) assert.ok(has(a, pagesSrc), `${name}: tp.${a} is an app pages act`);
    for (const [, a] of h.matchAll(/data-tl="([a-z]+)/g)) assert.ok(has(a, lapSrc), `${name}: ${a} is a page act`);
    // axe aria-prohibited-attr (launch audit B3): aria-label only on an element with a role that takes a name (a bare <i>/<span>/<div> has none)
    for (const [el] of h.matchAll(/<(?:i|span|div|b|em|small)\b[^>]*\saria-label="[^"]*"[^>]*>/g)) assert.match(el, /\srole="[a-z]+"/, `${name}: aria-label on an element with no role: ${el.slice(0, 120)}`);
    for (const b of h.match(/<button[^>]*>[\s\S]*?<\/button>/g) || []) assert.ok(/aria-label="[^"]+"/.test(b) || /<\/svg>[^<\s][^<]*|>[^<\s][^<]*</.test(b.replace(/<svg[\s\S]*?<\/svg>/g, '')), `${name}: a button has a name: ${b.slice(0, 120)}`);
  }
  assert.match(S.today, /Bench press/); assert.match(S.today, /data-act="t\.tick\|0\|0" aria-pressed="true"/); assert.match(S.today, /data-chg="w\|0\|1"/);
  assert.match(S.history, /workouts and [\d,]+ sets since/); assert.match(S.programme, /class="phs"/); assert.match(S.empty, /Build your programme/); assert.match(S.ready, /65 ready programmes, awaiting coach review/);
});
test('a rest day and a saved workout', async () => {
  const { m, X } = await setup(); await m.act.swap('__rest'); assert.match(T.today(m, X), /Back to the plan/);
  const y = await setup(); await y.m.act.save(true); await y.m.load(); assert.match(T.today(y.m, y.X), /saved/); assert.match(T.todayTools(y.m, y.X), /Summary/);
});
