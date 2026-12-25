// Widget bodies and sheets as HTML, on the real model (sample data): the right controls show in each state, text is escaped, no emoji.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../core/bus/bus.js';
import { createDevTraining } from './dev.js';
import { widgetBody, headTools } from './widget-views.js';
import * as A from './sheets-a.js';
import * as B from './sheets-b.js';
import * as P from './sheets-d.js';
import * as E from './sheets-e.js';
import * as F from './sheets-f.js';
import { loadLibrary, PRESETS } from './library.js';
import { readFileSync } from 'node:fs';
import * as Cc from './sheets-c.js';
import * as G from './sheets-g.js';
import { insightData, buildCards, cardHTML, volumeHTML } from './insights.js';

const TODAY = '2026-12-17';
async function make() { const t = Date.parse(TODAY + 'T18:00:00Z'), d = await createDevTraining({ bus: createBus({ strict: false }), today: () => TODAY, now: () => t }); await d.model.load(); return d; }
const acts = (h) => [...h.matchAll(/data-act="(t\.[^"|]+)/g)].map((x) => x[1]);
const has = (h, ...a) => a.forEach((x) => assert.ok(acts(h).includes('t.' + x), 'missing control t.' + x));

test('before the check-in: S, M, L show Check in; L also shows warm-up, set rows, stepper, Skip, Cardio, Save', async () => {
  const { model: m } = await make();
  has(widgetBody(m, 'S', 'precision'), 'sheet'); assert.match(widgetBody(m, 'S', 'precision'), /Check in/); assert.match(widgetBody(m, 'M'), /Check in/); assert.match(headTools(m, 'L'), /Check in/);
  const L = widgetBody(m, 'L'); has(L, 'sheet', 'go', 'tick', 'addset', 'rmset', 'same', 'skip', 'save'); assert.match(L, /Warm-up/); assert.equal((L.match(/class="setrow/g) || []).length, 4); assert.match(L, /Last 62\.5/);
  assert.equal(headTools(m, 'S'), ''); assert.equal(headTools(m, 'M'), '');
});
test('after the check-in the L header shows readiness; Wide and Tall show the readiness line, streaks and goal rings (Tall)', async () => {
  const { model: m } = await make(); await m.act.saveCheckin({ ...(await m.checkinDraft(0)) }, 0);
  assert.match(headTools(m, 'L'), /rchip/); const W = widgetBody(m, 'W'), T = widgetBody(m, 'T');
  assert.match(W, /rline/); assert.match(W, /Sam 6 days/); assert.match(T, /class="goals"/); assert.equal((T.match(/class="goal"/g) || []).length, 5); assert.match(T, /Up next/);
});
test('mid-session: rest strip with +15 s, Skip and effort; M and S show Log set', async () => {
  const { model: m } = await make(); await m.act.tick('0|0');
  const L = widgetBody(m, 'L'); has(L, 'rest.add', 'rest.skip', 'eff'); assert.match(L, /data-rest/); assert.doesNotMatch(L, /t\.addset/);
  assert.match(widgetBody(m, 'M'), /Log set/); assert.match(widgetBody(m, 'S', 'precision'), /Log set 2/); assert.match(widgetBody(m, 'S', 'almanac'), /Log set 2/);
});
test('saved: every size says Saved and offers the summary', async () => {
  const { model: m } = await make(); await m.act.tick('0|0'); await m.act.save(true);
  for (const s of ['S', 'M', 'L', 'W', 'T']) assert.match(widgetBody(m, s, 'precision'), /saved|Saved/i, s); has(widgetBody(m, 'L'), 'sheet'); assert.match(widgetBody(m, 'W'), /Today in numbers/);
});
test('rest day: Back to plan on every size', async () => {
  const { model: m } = await make(); await m.act.swap('__rest');
  for (const s of ['S', 'M', 'L', 'W', 'T']) { const h = widgetBody(m, s, 'precision'); assert.match(h, /Rest/); has(h, 'plan'); }
});
test('all sheets draw; titles, footers and controls are there', async () => {
  const { model: m, engine } = await make(); const D = { who: 'Alex', ck: { ...(await m.checkinDraft(0)), seg: 'Morning', day: 0, showWaist: false }, dates: ['a', 'b', 'c'], pl: { w: 100, unit: 'kg' }, add: { name: '', sets: 3, rmin: 10, rmax: 12, w: '', rest: 90 },
    cd: { m: 'Treadmill', min: 20, spd: 5.5, inc: 4, splits: [], watch: true, dist: '', hr: '', kcal: '' }, week: await m.week(), so: [0, 0], circle: [{ name: 'Sam', role: 'buddy', label: 'Buddy', state: 'ok', streak: 3, week: 2, last: { date: TODAY } }, { name: 'Lee', role: 'group', label: 'Group', state: 'none' }], clients: [{ uid: 'c1', name: 'Kim' }], as: { uid: 'c1', date: TODAY, name: '', exercises: [], x: { name: '', sets: 3, a: 8, b: 12 } }, lib: await loadLibrary(async () => JSON.parse(readFileSync(new URL('./library/exercises.json', import.meta.url), 'utf8'))), eq: PRESETS.home, media: true, lsel: 'Barbell_Bench_Press_-_Medium_Grip', lq: 'bench', pg: await m.programme(), pgDay: 'Monday', pgx: { name: '', sets: 3, a: 8, b: 12, rest: 90 }, tg: 'Steps', start: await m.startInfo(), vc: { text: '' }, prov: await m.providers(), ph: { on: true, list: [], pair: { before: { id: 'a', date: '2026-09-01', angle: 'Front' }, after: { id: 'b', date: '2026-12-01', angle: 'Front' }, days: 91 } }, phUrls: {}, cm: { uid: 'c1', text: '' }, csvRes: '3 rows saved' };
  D.ins = await insightData(engine, TODAY); D.cards = buildCards(D.ins, m); D.open = new Set(); D.volView = 0;
  const all = { quick: G.quick, voice: G.voice, csv: G.csv, connect: G.connect, photos: G.photos, comment: G.comment, checkin: A.checkin, ready: A.ready, workout: A.workout, more: A.more, swap: A.swap, setopt: A.setopt, plates: B.plates, add: B.add, warm: B.warm, cardio: B.cardio, guided: B.guided, confirm: B.confirm, finished: B.finished, insights: Cc.insights, target: B.target, start: B.start, programme: P.programme, pgday: P.pgday, pick: E.pick, library: E.library, exinfo: E.exinfo, equipment: E.equipment, circle: F.circle, assign: F.assign };
  for (const [k, f] of Object.entries(all)) { const c = f(m, D); assert.ok(c.t, k + ' title'); assert.ok(c.b.length > 20, k + ' body'); assert.doesNotMatch(c.b + c.f, /undefined|NaN|\[object/, k); assert.doesNotMatch(c.b, /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u, k + ' has an emoji'); }
  has(A.checkin(m, D).b + A.checkin(m, D).f, 'ck.day', 'ck.seg', 'ck.step', 'ck.waist', 'ck.save'); D.ck.seg = 'Night'; has(A.checkin(m, D).b, 'ck.period');
  has(B.plates(m, D).b, 'pl.unit'); has(B.add(m, D).b + B.add(m, D).f, 'add.pick', 'add.step', 'add.rest', 'add.save'); has(B.cardio(m, D).b + B.cardio(m, D).f, 'cd.m', 'cd.split', 'cd.watch', 'cd.save');
  has(A.more(m).b, 'sheet'); assert.equal(acts(A.more(m).b).length, 18); assert.match(A.more(m).b, /data-act="t\.sheet\|gen"/); assert.match(A.more(m).b, /data-act="t\.settings"/);      // Settings v2: Training settings first; start date, programme, equipment and circle moved there assert.match(A.more(m).b, /data-act="tp\.page\|history"/); assert.match(A.more(m).f, /tp\.page\|progress/); has(A.setopt(m, D).b, 'settype', 'rpe'); has(A.workout(m).b, 'unit', 'superset', 'remove'); assert.match(A.workout(m).b, /data-grip/); has(A.ready(m, D).b, 'tg'); has(B.start(m, D).f, 'st.save');
});
test('text from the person is escaped', async () => {
  const { model: m } = await make(); await m.act.addExercise({ name: '<img src=x onerror=1>', sets: 1, rmin: 1, rmax: 2, w: '', rest: 60 });
  for (const s of ['L', 'T', 'W']) assert.doesNotMatch(widgetBody(m, s), /<img/); assert.doesNotMatch(A.workout(m).b, /<img/);
});
test('plates: 100 kg is a bar and 20 + 20 on each side; a weight under the bar says so', async () => {
  const { model: m } = await make(), p = B.plates(m, { pl: { w: 100, unit: 'kg' } }); assert.match(p.b, /20 kg<\/span><span>20 kg/); assert.match(B.plates(m, { pl: { w: 10, unit: 'kg' } }).b, /lighter than the 20 kg bar/);
});
test('insights: four cards in plain words with numbers only behind Why?; the volume chart has three views', async () => {
  const { model: m, engine } = await make(); for (let back = 14; back >= 1; back--) await m.act.saveCheckin({ ...(await m.checkinDraft(back)), sleep: 7.5, energy: 7 }, back);   // the Insights engine wants a fortnight of nights
  await m.act.saveCheckin({ ...(await m.checkinDraft(0)), sleep: 5, energy: 4 }, 0);
  const D = await insightData(engine, TODAY), cards = buildCards(D, m);;
  assert.deepEqual(cards.map((c) => c.id), ['strength', 'today', 'balance', 'plan']);
  assert.match(cards[1].headline, /easy|lighter/); assert.match(cards[0].headline, /stronger|steady|dipped/); assert.match(cards[3].headline, /Make up the session you missed|Strong week|just starting/);
  for (const c of cards) { const h = cardHTML(c, D, new Set(), 0); assert.match(h, /Why\?/); assert.match(h, /hidden/); const head = h.slice(0, h.indexOf('whypanel')); assert.doesNotMatch(head.replace(/<svg[\s\S]*?<\/svg>/g, ''), /\d{2,} kg/, 'numbers stay behind Why?'); }
  for (const v of [0, 1, 2]) assert.match(volumeHTML(D, v), /<svg/); assert.match(volumeHTML(D, 0), /aria-checked="true" data-act="t.volview\|0"/);
});

test('no programme at all: every widget size and the main sheets still draw, and point to My programme', async () => {
  const { createDevTraining } = await import('./dev.js'); const { createBus } = await import('../../core/bus/bus.js');
  const x = await createDevTraining({ bus: createBus({ strict: false }), today: () => TODAY, now: () => Date.parse(TODAY + 'T09:00:00Z'), seed: false }); await x.model.load();
  const { widgetBody } = await import('./widget-views.js');
  for (const s of ['S', 'M', 'L', 'W', 'T']) { const h = widgetBody(x.model, s); assert.ok(h.length > 20, s); assert.doesNotMatch(h, /undefined|NaN|\[object|Infinity/, s); }
  const D = { who: 'A', ck: { ...(await x.model.checkinDraft(0)), seg: 'Morning', day: 0, showWaist: false }, dates: ['a', 'b', 'c'], pg: await x.model.programme(), pgDay: 'Monday', pgx: { name: '', sets: 3, a: 8, b: 12, rest: 90 }, week: await x.model.week(), cd: { m: 'Treadmill', min: 20, spd: 5, inc: 0, splits: [], watch: false, dist: '', hr: '', kcal: '' } };
  for (const [k, f] of Object.entries({ more: A.more, workout: A.workout, swap: A.swap, programme: P.programme, pgday: P.pgday, ready: A.ready })) { const c = f(x.model, D); assert.doesNotMatch(c.b, /undefined|NaN|\[object/, k); }
});
