'use strict';
// Migration dry run on the made-up sample: counts, fields, repeatability, undo, and agreement with firestore.rules.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { sample, cfg } = require('./sample');
const { convert, undoList } = require('../../src/migration/convert');
const { dryRun } = require('../../src/migration/dryrun');
const { SHAREABLE } = require('../../src/migration/kinds');

const get = () => convert(sample(), cfg);

test('every count check passes on the sample', () => {
  const { res } = dryRun(sample(), cfg);
  const failed = res.rows.filter(r => !r.pass);
  assert.deepStrictEqual(failed, []);
  assert.ok(res.rows.length >= 23);
});
test('expected numbers: 6 workouts, 18 sets, 12 cardio, 6 check-ins, 4 water days + 2 gym-only', () => {
  const o = get().docs, n = re => Object.keys(o).filter(p => re.test(p)).length;
  assert.strictEqual(n(/\/workouts\//), 6);
  assert.strictEqual(n(/\/cardio\//), 12);
  assert.strictEqual(n(/\/checkins\//), 6);
  assert.strictEqual(n(/\/water\/2027-01-07$/), 2);      // 2.5 L on a day only Training knew
  assert.strictEqual(n(/\/water\//), 6);
  assert.strictEqual(n(/^users\/[^/]+\/diary\//), 3);
});
test('fields: stamps, owner, ids, units', () => {
  const o = get().docs, w = o['users/uidAlex/workouts/2027-01-04_normal_mon'];
  assert.ok(w, 'workout id is date_mode_day');
  assert.strictEqual(w.owner, 'uidAlex'); assert.strictEqual(w.createdBy, 'uidAlex');
  assert.strictEqual(w.exercises.sq.sets.length, 2); assert.strictEqual(w.durationSec, 3000);
  const c = o['users/uidAlex/checkins/2027-01-04'];
  assert.strictEqual(c.weightKg, 70); assert.ok(!('weight' in c) && !('adherence' in c) && !('water' in c));
  assert.strictEqual(o['users/uidAlex/water/2027-01-07'] === undefined, false);
  assert.strictEqual(o['users/uidAlex/water/2027-01-07'].sips[0].ml, 2500);
  assert.strictEqual(o['users/uidAlex/water/2027-01-04'].sips.length, 2);       // Hub drinks win over Training's litres
  assert.strictEqual(o['users/uidAlex/goals/nutrition'].calories, 1800);        // Training override wins
  assert.strictEqual(o['users/uidSam/goals/nutrition'].calories, 1700);
});
test('household records: owner null, tasks shared, shared recipe, chores with a household person', () => {
  const o = get().docs;
  assert.strictEqual(o['households/h1/tasks/s1'].owner, null);
  assert.ok(o['households/h1/recipes/r2'] && o['users/uidAlex/recipes/r1']);
  assert.ok(o['households/h1/foods/f1'] && o['households/h1/people/pJo']);
  assert.deepStrictEqual(o['households/h1/chores/c1'].assignedTo, ['uidAlex', 'pJo']);
  assert.deepStrictEqual(o['households/h1/choreLog/h1'].by, ['uidAlex', 'pJo']);
  assert.strictEqual(o['households/h1/choreLog/h2'].choreId, 'c2');              // matched by name
  assert.strictEqual(o['households/h1/choreLog/h3'].choreId, null);
});
test('events: mirrored copies are one record; the owner copy wins; shared goes to the household', () => {
  const o = get().docs;
  assert.ok(o['households/h1/events/e1'] && o['users/uidAlex/events/e2'] && o['users/uidSam/events/e3']);
  assert.strictEqual(o['users/uidAlex/events/e2'].title, 'Dentist');       // the copy in the owner's own file
  assert.strictEqual(Object.keys(o).filter(p => /\/events\//.test(p)).length, 3);
});
test('reported, not guessed', () => {
  const r = get().reported;
  assert.strictEqual(r.sharedTaskFlaggedMisplaced, 1);
  assert.strictEqual(r.choreLogMatchedByName, 1);
  assert.strictEqual(r.choreLogUnmatched, 1);
  assert.strictEqual(r.unknownChoreName, 1);
  assert.strictEqual(r.mirroredEventDiffers, 1);
});
test('repeatable: the second run is identical, and ids do not collide', () => {
  assert.deepStrictEqual(get().docs, get().docs);
  const ids = Object.keys(get().docs); assert.strictEqual(new Set(ids).size, ids.length);
});
test('undo list holds only converter records and covers all of them', () => {
  const o = get().docs; assert.strictEqual(undoList(o).length, Object.keys(o).length);
  assert.deepStrictEqual(undoList({ 'users/x/keep/1': { owner: 'x' } }), []);
});
test('share docs: one per shareable kind per person at view, and the list equals the rules file', () => {
  const o = get().docs;
  assert.strictEqual(Object.keys(o).filter(p => /\/shares\//.test(p)).length, 2 * SHAREABLE.length);
  assert.strictEqual(Object.keys(o).filter(p => /\/shares\//.test(p) && o[p].level !== 'view').length, 0, 'the copied household starts view-only (CEO 2026-12-22)');
  const rules = fs.readFileSync(path.join(__dirname, '..', '..', 'firestore.rules'), 'utf8');
  const start = rules.indexOf('function shareableKind'), body = rules.slice(start, rules.indexOf('];', start));
  const inRules = [...body.matchAll(/'([A-Za-z]+)'/g)].map(m => m[1]).sort();
  assert.deepStrictEqual(inRules, SHAREABLE.slice().sort());
});
test('a broken converter is caught (negative check): dropping a set fails the sets count', () => {
  const exp = sample(), out = JSON.parse(JSON.stringify(convert(exp, cfg)));
  out.docs['users/uidAlex/workouts/2027-01-04_normal_mon'].exercises.sq.sets.pop();
  const { runChecks } = require('../../src/migration/checks');
  assert.strictEqual(runChecks(exp, out, cfg, {}).rows.find(r => r.name === 'Workout sets').pass, false);
  delete out.docs['users/uidAlex/diary/d1'];
  assert.strictEqual(runChecks(exp, out, cfg, {}).pass, false);
});
test('the sample holds no real personal data (made-up names only)', () => {
  const s = JSON.stringify(sample()); assert.ok(!/@|gmail|bhargav|anusha/i.test(s));
});
