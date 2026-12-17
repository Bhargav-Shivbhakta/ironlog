// Wording (RULES U-10), privacy, false causes, table parity, ties, speed, structure.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createStandard, customDef, createInsights, DEFS, lint, mayView, CATALOG } from '../index.js';
import { RULES } from '../config.js';
import { mockup, sleepAndSessions, proteinAndSquat, nights, rng, TODAY, monday } from './fixtures.js';
import { addDays } from '../../time/civil.js';

const eng = createStandard();
const allCards = () => [].concat(eng.cards(mockup(), { today: TODAY }), eng.cards(sleepAndSessions(), { today: TODAY }).filter((c) => c.id === 'X1'), eng.cards(proteinAndSquat(), { today: TODAY }).filter((c) => c.id === 'X3'),
  createInsights([customDef({ first: 'protein', second: 'squat', weeks: 8 })]).cards(proteinAndSquat(), { today: TODAY }));

test('wording: no percent sign, no jargon, no causal word, within length limits, on every card', () => {
  const cards = allCards(); assert.equal(cards.length, 10);       // T1 T2 T3 T4 D1 D2 D3 X1 X3 + the custom card
  for (const c of cards) {
    assert.deepEqual(lint(c), [], c.id);
    assert.ok(!/%/.test(c.headline + c.support), c.id);
    assert.ok(c.headline.length <= RULES.words.headlineMaxChars && c.headline.split(' ').length <= RULES.words.headlineMaxWords, c.id);
    assert.ok(c.support.length <= RULES.words.supportMaxChars && c.support.split(' ').length <= RULES.words.supportMaxWords, c.id);
    assert.ok(c.action && c.action.id && c.action.label, c.id + ' has one action');
    assert.ok(!/[\u2191\u2193\u25b2\u25bc]/.test(JSON.stringify(c)), 'no arrows');
  }
});
test('wording: every cross card says "may be linked" behind Why? and wears "Just a hint" while early', () => {
  for (const c of allCards().filter((x) => x.cross)) { assert.match(JSON.stringify(c.why), /may be linked/i, c.id); assert.equal(c.badge, c.confidence === 'early' ? 'Just a hint' : null); }
});
test('wording: every word the person can reach on every outcome obeys U-10 (not only the sample ones)', () => {
  const sample = allCards().find((c) => c.id === 'T1');
  const texts = [];
  for (const d of DEFS) for (const o of d.outcomes) for (const k of ['headline', 'support']) if (typeof o[k] === 'string') texts.push(o[k]);
  for (const t of texts) assert.deepEqual(lint(Object.assign({}, sample, { headline: t, support: 'Fine.', action: { label: 'Go' } })), [], t);
  for (const d of DEFS) for (const o of d.outcomes) if (o.action && typeof o.action === 'object') assert.ok(o.action.label.split(' ').length <= RULES.words.actionMaxWords, o.action.label);
  for (const e of Object.values(CATALOG)) for (const a of Object.values(e.advice)) assert.deepEqual(lint(Object.assign({}, sample, { headline: a.headline, support: 'Fine.', action: a.action })), []);
});
test('lint catches what it should', () => {
  const base = allCards().find((c) => c.id === 'T1'), bad = (p) => lint(Object.assign({}, base, p));
  assert.ok(bad({ headline: 'Up 12% this week.' }).length); assert.ok(bad({ headline: 'Your volume is up.' }).length); assert.ok(bad({ support: 'Because you slept.' }).length);
  assert.ok(bad({ headline: 'One two three four five six seven eight nine ten eleven.' }).length); assert.ok(bad({ headline: 'Your deficit is large.' }).length);
  assert.ok(bad({ cross: true, why: { note: 'It causes more lifting.' } }).length); assert.ok(bad({ cross: true, why: { note: 'Fine.' } }).length);
  assert.ok(bad({ action: { label: 'Do a very long thing right now please' } }).length); assert.deepEqual(bad({}), []);
});
test('the engine refuses to build a card whose words break the rules', () => {
  const evil = Object.assign({}, DEFS[0], { outcomes: [{ id: 'x', when: () => true, headline: 'Up 12% this week.', support: 'Fine.', action: { id: 'a', label: 'Go' } }] });
  assert.throws(() => createInsights([evil]).run(mockup(), { today: TODAY }), /wording rules/);
});

// ---- privacy --------------------------------------------------------------------------------------------------------
const ids = (cs) => cs.map((c) => c.id).sort();
const full = () => Object.assign({}, mockup(), proteinAndSquat(), { e1rm: mockup().e1rm });
test('privacy: a partner without a share gets nothing, not even "needs"', () => {
  assert.deepEqual(eng.run(full(), { today: TODAY, viewer: 'p', owner: 'me' }), []);
  assert.deepEqual(eng.run(full(), { today: TODAY, viewer: 'p', owner: 'me', levelOf: () => 'none' }), []);
  assert.deepEqual(eng.run(full(), { today: TODAY, viewer: 'p', owner: 'me', levelOf: (k) => (k === 'workouts' ? 'none' : 'view') }).filter((r) => ['T1', 'T2', 'T4', 'X1', 'X3'].includes(r.id)), []);
});
test('privacy: the owner always sees everything; a partner with "view" sees only what their grants cover', () => {
  assert.equal(eng.run(full(), { today: TODAY }).length, DEFS.length); assert.ok(DEFS.length >= 38, 'every card of analytics-ten.md is defined: ' + DEFS.length);
  const onlyWorkouts = eng.run(full(), { today: TODAY, viewer: 'p', owner: 'me', levelOf: (k) => (k === 'workouts' ? 'view' : 'none') });
  assert.deepEqual(ids(onlyWorkouts).filter((i) => /^[TX]/.test(i)), ['T1', 'T2']);                          // T4 also reads trainingPlan, D1 needs diary, X1 needs check-ins, X3 needs diary: a missing grant hides the card
  const all = ids(eng.run(full(), { today: TODAY, viewer: 'p', owner: 'me', levelOf: () => 'view', household: true }));
  const never = DEFS.filter((d) => d.privacy.partner === 'never').map((d) => d.id);
  assert.ok(never.length >= 10 && never.every((i) => !all.includes(i)), 'weights, sleep, money, skin never go to a partner');
  for (const d of DEFS.filter((x) => x.privacy.partner === 'view')) assert.ok(all.includes(d.id), d.id + ' is shared with a full grant');
});
test('privacy: cross cards need a grant for EVERY input', () => {
  const lv = (k) => (k === 'diary' || k === 'workouts' ? 'view' : 'none');
  assert.ok(eng.run(full(), { today: TODAY, viewer: 'p', owner: 'me', levelOf: lv }).some((r) => r.id === 'X3'));
  assert.ok(!eng.run(full(), { today: TODAY, viewer: 'p', owner: 'me', levelOf: (k) => (k === 'workouts' ? 'view' : 'none') }).some((r) => r.id === 'X3'));
  assert.ok(!eng.run(full(), { today: TODAY, viewer: 'p', owner: 'me', levelOf: (k) => (k === 'diary' ? 'view' : 'none') }).some((r) => r.id === 'X3'));
});
test('privacy: custom insights and Skin/Budget inputs are never shared, even with every grant', () => {
  const cust = customDef({ first: 'protein', second: 'squat', weeks: 8 });
  assert.equal(mayView(cust, { viewer: 'p', owner: 'me', levelOf: () => 'edit' }), false);
  assert.equal(mayView(cust, { viewer: 'me', owner: 'me' }), true);
  assert.equal(cust.visibility, undefined); const card = createInsights([cust]).cards(proteinAndSquat(), { today: TODAY })[0]; assert.equal(card.visibility, 'only-you'); assert.match(card.dataNote, /Only you see it/);
  const skinDef = { id: 'S9', app: 'skin', topic: 't', question: 'q', inputs: [{ key: 's', kinds: ['skinCheckins'] }], privacy: { partner: 'view' }, measure: () => ({ needs: 'x' }), outcomes: [], why: () => ({}), basis: () => '' };
  const moneyDef = Object.assign({}, skinDef, { id: 'B9', inputs: [{ key: 's', kinds: ['transactions'] }] });
  for (const d of [skinDef, moneyDef]) assert.equal(mayView(d, { viewer: 'p', owner: 'me', levelOf: () => 'edit' }), false, d.id);
  const skinCustom = customDef({ first: 'skinRoutine', second: 'sleep' }); assert.equal(mayView(skinCustom, { viewer: 'p', owner: 'me', levelOf: () => 'edit' }), false);
});
test('privacy: partner data never reaches a chart (a run for the owner never mixes in another person)', () => {
  const mine = mockup(), theirs = mockup(); theirs.e1rm.weekly = theirs.e1rm.weekly.map((w) => ({ key: w.key, value: w.value + 50 }));
  const c = createStandard().cards(mine, { today: TODAY }).find((x) => x.id === 'T1');
  assert.ok(JSON.stringify(c).indexOf('157') < 0 && !c.why.chart.series[0].points.some((p) => p.y > 120));
});

// ---- false causes ---------------------------------------------------------------------------------------------------
test('noise: 200 seeded random series give a cross or custom card no more often than 1 in 20', () => {
  let x1 = 0, x3 = 0, cu = 0;
  for (let s = 1; s <= 200; s++) {
    const r = rng(s * 7919), ns = nights(40, {}, 6.8); ns.forEach((n) => { n.hours = 5 + r() * 3.5; });
    const sessions = ns.filter(() => r() < 0.5).map((n) => ({ date: n.date, volume: 8000 + r() * 4000 }));
    if (eng.cards({ sleep: { nights: ns }, sessions }, { today: TODAY }).some((c) => c.id === 'X1')) x1++;
    const prot = [], weekly = []; let lvl = 100;
    for (let w = 11; w >= 0; w--) { weekly.push({ key: monday(w + 1), value: (lvl += r() * 3 - 1) }); const g = 70 + r() * 70; for (let d = 0; d < 7; d++) prot.push({ key: addDays(monday(w + 1), d), value: g }); }
    const data = { e1rm: { lift: 'squat', sessions: 30, weekly }, series: { protein: prot } };
    if (eng.cards(data, { today: TODAY }).some((c) => c.id === 'X3')) x3++;
    const c = createInsights([customDef({ first: 'protein', second: 'squat', weeks: 12 })]).run(data, { today: TODAY })[0];
    if (c && /linked/.test(c.outcome)) cu++;
  }
  assert.ok(x1 <= 10 && x3 <= 10 && cu <= 10, JSON.stringify({ x1, x3, cu }));
});
test('a built-in true link is found (X3 and custom)', () => {
  let found = 0, cfound = 0;
  for (let s = 1; s <= 30; s++) {
    const r = rng(s * 31), prot = [], weekly = []; let lvl = 100;
    for (let w = 11; w >= 0; w--) { const high = w % 2 === 0, g = high ? 110 + r() * 15 : 70 + r() * 20; lvl += (high ? 1.5 : 0.2) + (r() - 0.5) * 0.5; weekly.push({ key: monday(w + 1), value: lvl }); for (let d = 0; d < 7; d++) prot.push({ key: addDays(monday(w + 1), d), value: g }); }
    const data = { e1rm: { lift: 'squat', sessions: 30, weekly }, series: { protein: prot } };
    if (eng.cards(data, { today: TODAY }).some((c) => c.id === 'X3')) found++;
    const c = createInsights([customDef({ first: 'protein', second: 'squat', weeks: 12 })]).run(data, { today: TODAY })[0]; if (c.outcome === 'linked') cfound++;
  }
  assert.ok(found >= 28 && cfound >= 28, found + ' ' + cfound);
});

// ---- table parity, ties, speed, structure ------------------------------------------------------------------------------
test('table parity: the table has exactly the points of the chart', () => {
  for (const c of allCards().filter((x) => x.why.chart)) {
    const ch = c.why.chart, pts = ch.series[0].points;
    assert.equal(ch.table.rows.length, pts.length, c.id);
    ch.table.rows.forEach((row, i) => assert.equal(Number(String(row[1]).replace(/[^\d.+\u2212-]/g, '').replace('\u2212', '-')), pts[i].y, c.id + ' row ' + i));
  }
});
test('ties: a flat series says steady, never "up 0"; values on the median are left out of a custom split', () => {
  const d = proteinAndSquat(); d.e1rm.weekly.forEach((w) => { w.value = 100; });
  const c = createInsights([customDef({ first: 'protein', second: 'squat', weeks: 8 })]).run(d, { today: TODAY })[0];
  assert.equal(c.headline, 'No clear link yet.');
  const e = mockup(); e.e1rm.weekly.forEach((w) => { w.value = 100; }); assert.equal(createStandard().cards(e, { today: TODAY }).find((x) => x.id === 'T1').headline, 'Your lifts are holding steady.');
  assert.equal(createInsights([customDef({ first: 'protein', second: 'squat', weeks: 8 })]).run(proteinAndSquat(), { today: TODAY })[0].dataNote.includes('7 weeks'), true);
});
test('speed: two years of data in under 100 ms, no network', () => {
  const big = mockup(); big.weighIns = Array.from({ length: 730 }, (_, i) => ({ date: addDays('2025-01-01', i), weight: 75 - i * 0.003 }));
  big.sleep.nights = nights(730); const x = sleepAndSessions(); big.sessions = x.sessions;
  big.series = { protein: Array.from({ length: 730 }, (_, i) => ({ key: addDays('2025-01-01', i), value: 90 + (i % 30) })) };
  big.e1rm.weekly = Array.from({ length: 104 }, (_, i) => ({ key: addDays('2025-01-06', i * 7), value: 100 + i * 0.3 }));
  const t = process.hrtime.bigint(); createStandard().run(big, { today: TODAY }); createInsights([customDef({ first: 'protein', second: 'squat', weeks: 12 })]).run(big, { today: TODAY });
  assert.ok(Number(process.hrtime.bigint() - t) / 1e6 < 100);
});
test('the bus: publish tells the Today widget with insights.updated', async () => {
  const { createBus } = await import('../../../core/bus/bus.js'); const bus = createBus(), got = []; bus.on('insights.updated', (e) => got.push(e));
  createStandard({ bus }).publish(mockup(), { today: TODAY }); await bus.idle(); assert.equal(got.length, 1); assert.equal(got[0].data.date, TODAY);
});
test('structure: files are under 300 lines; thresholds live in config.js; no network, store or DOM imports', () => {
  for (const dir of ['.', 'defs', 'adapters', 'test']) for (const f of readdirSync(new URL('../' + dir + '/', import.meta.url)).filter((n) => n.endsWith('.js'))) {
    const src = readFileSync(new URL('../' + dir + '/' + f, import.meta.url), 'utf8');
    assert.ok(src.split('\n').length <= 300, dir + '/' + f);
    if (dir !== 'test') { assert.doesNotMatch(src, /\bfetch\(|document\.|window\.|localStorage|firebase|toISOString|Date\.now|new Date/, f); assert.doesNotMatch(src, /from '\.\.\/\.\.\/data\/store|from '\.\.\/data\/store/, f); }
  }
});
