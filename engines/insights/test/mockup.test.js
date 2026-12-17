// Every insight in design/analytics-mockup.html is produced from its sample data with the same words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createStandard, customDef, createInsights, dataCheck } from '../index.js';
import { mockup, sleepAndSessions, proteinAndSquat, TODAY } from './fixtures.js';

const html = readFileSync(new URL('../../../design/analytics-mockup.html', import.meta.url), 'utf8');
const grab = (cls) => [...html.matchAll(new RegExp('class="' + cls + '"[^>]*>(.*?)</(?:h3|p|div|span|button|b)>', 'gs'))]
  .map((m) => m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().replace(/&amp;/g, '&'));
const acts = [...html.matchAll(/class="act"><button[^>]*class="btn btn--primary"[^>]*>.*?<span>(.*?)<\/span>/gs)].map((m) => m[1]);
const HL = grab('hl'), SUB = grab('sub'), BASIS = grab('basis');

// X1 and X3/custom have their own sample data (their own nights and consecutive weeks); the rest comes from mockup()
const x3 = proteinAndSquat();
const std = createStandard().cards(mockup(), { today: TODAY }).concat(createStandard().cards(sleepAndSessions(), { today: TODAY }).filter((c) => c.id === 'X1'));
const byId = Object.fromEntries(std.map((c) => [c.id, c]));
const cust = createInsights([customDef({ first: 'protein', second: 'squat', weeks: 8 })]).cards(x3, { today: TODAY })[0];
// mockup order: T1 T3 T2 T4 D1 D2 D3 X1 custom, then the builder question
const ORDER = [byId.T1, byId.T3, byId.T2, byId.T4, byId.D1, byId.D2, byId.D3, byId.X1, cust];

test('the mockup has the 10 cards we expect', () => { assert.equal(HL.length, 10); assert.equal(acts.length, 10); });
test('standard cards: T1 T2 T3 T4 D1 D2 D3 X1 all produced from sample data', () => {
  for (const id of ['T1', 'T2', 'T3', 'T4', 'D1', 'D2', 'D3', 'X1']) assert.ok(byId[id], id + ' is missing');
});
test('headline, supporting line and action equal the mockup, card by card', () => {
  ORDER.forEach((c, i) => {
    assert.equal(c.headline, HL[i], 'headline ' + i);
    assert.equal(c.support, SUB[i], 'support ' + i);
    assert.equal(c.action.label, acts[i], 'action ' + i);
  });
});
test('the data note behind "Why?" equals the mockup note', () => {
  ORDER.forEach((c, i) => assert.equal(c.dataNote, BASIS[i], 'note ' + i));
});
test('the custom builder: question and data check equal the mockup', () => {
  assert.equal(cust.question, HL[9]);
  assert.equal(dataCheck('protein', 'squat', x3, TODAY, 8).text, BASIS[9]);
  assert.equal(cust.topic, 'Your question: protein and lifting');
});
test('X3 (the cross card) says what the custom card says', () => {
  assert.equal(byId.X3, undefined);                                    // not in the mixed data: its weeks are not consecutive
  const x = createStandard().cards(x3, { today: TODAY }).find((c) => c.id === 'X3');
  assert.equal(x.headline, 'Try eating more protein.');
  assert.equal(x.support, 'Your squat went up more in weeks you did.');
  assert.equal(x.badge, 'Just a hint');
});
test('numbers behind Why? equal the mockup tables', () => {
  assert.deepEqual(byId.T1.why.chart.table.rows.map((r) => r.join('|')), ['8|100', '7|101.5', '6|101', '5|103', '4|104', '3|105.5', '2|105.5', 'This week|107']);
  assert.equal(byId.T1.why.numbers[0].value, '+7 kg');
  assert.deepEqual(byId.T3.why.tables[0].rows, [['Last night, yesterday', '5.4 h', '9,400 kg'], ['Your usual', '7 h', '7,800 kg']]);
  assert.deepEqual(byId.T2.why.tables[0].rows, [['This week', '1,200 kg'], ['Your usual', '3,000 kg']]);
  assert.deepEqual(byId.T2.why.tables[1].rows.map((r) => r.join('|')), ['Legs|4.8|Above', 'Chest|3.1|On target', 'Shoulders|2.2|On target', 'Arms|1.9|Just under', 'Back|1.2|Low', 'Core|0.9|Low']);
  assert.deepEqual(byId.T4.why.tables[0].rows.map((r) => r.join('|')), ['3 weeks ago|5|5', '2 weeks ago|5|5', 'Last week|4|5', 'This week|3|4 (1 to come)']);
  assert.deepEqual(byId.D1.why.tables[0].rows, [['Body at rest', 1650], ['Moving around', 420], ['Workouts', 380], ['Energy used', 2450], ['Food eaten', 1739], ['Under', 711]]);
  assert.deepEqual(byId.D2.why.chart.table.rows.map((r) => r.join('|')), ['4 wks ago|71.4', '3 wks ago|71.2', '2 wks ago|71', '1 wk ago|70.7', 'Now|70.5']);
  assert.equal(byId.D2.why.numbers[0].value, '70.5 kg'); assert.equal(byId.D2.why.numbers[0].note, 'down 0.9 in 4 weeks');
  assert.deepEqual(byId.D3.why.tables[0].rows, [['Start', '71.4 kg'], ['Now', '70.5 kg'], ['Goal', '68 kg'], ['Likely', 'February to April']]);
  assert.deepEqual(byId.X1.why.tables[0].rows, [['Under 6 hours', '9,100 kg'], ['6 hours or more', '10,900 kg']]);
  assert.deepEqual(cust.why.tables[0].rows, [['More than usual', '+1.5 kg'], ['Less than usual', '+0.3 kg']]);
});
