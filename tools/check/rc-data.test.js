// Tests for rc-data.js: node --test tools/check/rc-data.test.js
const { test } = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const D = require('./rc-data');
const ROOT = path.resolve(__dirname, '../..');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const base = async () => {
  const m = await import(pathToFileURL(path.join(ROOT, 'data/kinds.js')).href), tests = {};
  for (const f of fs.readdirSync(path.join(ROOT, 'test/rules'))) if (/\.test\.js$/.test(f)) tests[f.replace('.test.js', '')] = rd('test/rules/' + f);
  return { kinds: { ...m.KINDS }, server: { ...m.SERVER_KINDS }, docText: rd('docs/DATA-MODEL.md'), rulesText: rd('firestore.rules'), tests };
};
const problems = i => D.analyse(i).problems.map(p => p.join(': '));

test('the repo as it is passes', async () => { assert.deepEqual(problems(await base()), []); });
test('a kind in the registry but not in the doc table fails', async () => {
  const i = await base(); i.kinds.zebra = { kind: 'zebra', scope: 'U', share: 'S', id: 'random', sync: 'all' };
  const p = problems(i); assert.ok(p.some(x => x.startsWith('zebra: in data/kinds.js but not in the DATA-MODEL.md table')), p.join('\n'));
  assert.ok(p.some(x => x.startsWith('zebra: registry says S but firestore.rules shareableKind does not list it')));
});
test('a doc row whose kind is gone from the registry fails', async () => {
  const i = await base(); delete i.kinds.notes;
  assert.ok(problems(i).some(x => x.startsWith('notes: in the DATA-MODEL.md table but in neither')));
});
test('a doc row removed fails', async () => {
  const i = await base(); i.docText = i.docText.split('\n').filter(l => !l.startsWith('| `bills` |')).join('\n');
  assert.ok(problems(i).some(x => x.startsWith('bills: in data/kinds.js but not in the DATA-MODEL.md table')));
});
test('a kind the rules do not list in its class fails (registry S, rules never)', async () => {
  const i = await base(); i.rulesText = i.rulesText.replace(/'pledgeShares',\s*/, '');
  assert.ok(problems(i).some(x => x.startsWith('pledgeShares: registry says S but firestore.rules shareableKind does not list it')));
});
test('a never kind that the rules made shareable fails', async () => {
  const i = await base(); i.rulesText = i.rulesText.replace("'transactions', 'budgetCategories'", "'transactions', 'photos', 'budgetCategories'");
  assert.ok(problems(i).some(x => x.startsWith('photos: registry says never but firestore.rules shareableKind lists it')));
});
test('a kind only the rules know fails', async () => {
  const i = await base(); i.rulesText = i.rulesText.replace("'photos',", "'photos', 'ghost',");
  assert.ok(problems(i).some(x => x.startsWith('ghost: firestore.rules neverShareable lists it')));
});
test('doc columns that drifted from the rules or registry fail', async () => {
  const i = await base(); i.docText = i.docText.replace(/^(\| `cardio` \|.*\| Training \| S \| )S( \|)/m, '$1S D$2');
  assert.ok(problems(i).some(x => x.startsWith('cardio: doc Rules column says "S D"')));
});
test('no registry-driven rules test, or one that lost its deny, fails', async () => {
  const i = await base(); delete i.tests.kinds; assert.ok(problems(i).some(x => x.includes('kinds.test.js is missing')));
  const j = await base(); j.tests.kinds = j.tests.kinds.replace(/assertFails/g, 'x'); assert.ok(problems(j).some(x => x.includes('kinds.test.js is missing')));
});
test('a Tests column that claims a file which does not name the kind fails', async () => {
  const i = await base(); i.docText = i.docText.replace(/^(\| `notes` \|.*\| )G( \| R1)/m, '$1G g$2');
  assert.ok(problems(i).some(x => x.startsWith('notes: doc Tests column says "G g"')));
});
test('a function-only collection needs a doc row and a test that names it', async () => {
  const i = await base(); i.server.ghost = { kind: 'ghost', path: 'ghost/{id}', who: 'functions' };
  assert.ok(problems(i).some(x => x.startsWith('ghost: function-only collection missing')));
});
test('an invalid retention code or sensitivity fails', async () => {
  const i = await base(); i.docText = i.docText.replace(/^(\| `alarms` \|.*\| )R1( \| )—( \|)/m, '$1R99$2purple$3');
  const p = problems(i); assert.ok(p.some(x => x.startsWith('alarms: retention "R99"')) && p.some(x => x.startsWith('alarms: sensitivity "purple"')), p.join('\n'));
});
test('no section in the doc fails once', async () => {
  const i = await base(); i.docText = '# Data model\n'; assert.equal(problems(i).length, 1);
});
