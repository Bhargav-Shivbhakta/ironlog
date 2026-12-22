// Tests for the rules-check scanners. Run: node --test tools/check/rc-scanners.test.js
// All names, numbers and addresses here are made up.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const P = require('./rc-privacy'), K = require('./rc-code'), D = require('./rc-docs'), G = require('./rc-git');
const kinds = (t, o) => P.scanText(t, o).map(h => h.kind);

test('P-9 email: flags a real-looking address, allows the documented ones', () => {
  assert.deepEqual(kinds('write to jo.smith@mailbox.org today'), ['email']);
  assert.deepEqual(kinds('noreply@anthropic.com'), []);
  assert.deepEqual(kinds('a@example.com and b@sub.example.org'), []);
  assert.deepEqual(kinds('lucide@0.468.0 and logo@2x.png'), []);
});
test('P-9 never returns the value, only kind, line and length', () => {
  const [h] = P.scanText('x\njo.smith@mailbox.org');
  assert.deepEqual(Object.keys(h).sort(), ['kind', 'len', 'line']);
  assert.equal(h.line, 2);
});
test('P-9 weights: body-weight range counts, loads and small numbers do not', () => {
  assert.deepEqual(kinds('Now 82.5 kg'), ['weight (kg)']);
  assert.deepEqual(kinds('lose 10 kg'), []);
  assert.deepEqual(kinds('weightRange:"30–60 kg"'), []);
  assert.deepEqual(kinds('weight 82 kg // privacy-ok'), []);
  assert.deepEqual(kinds('x1234 kg'), []);
});
test('P-9 weight keys and seed shape; zero is a neutral default', () => {
  assert.deepEqual(kinds('{startWeight: 91, x:1}'), ['weight/body value']);
  assert.deepEqual(kinds('{startWeight:0, targetWeight:0}'), []);
  assert.deepEqual(kinds('{"start":94.5,"target":76}'), ['weight/body value']);
});
test('P-9 body fat percent', () => assert.deepEqual(kinds('Body fat target 18 %'), ['body fat']));
test('P-9 money only counts with personal words and no price words', () => {
  const o = { money: true };
  assert.deepEqual(kinds('Our rent is $1,450 a month', o), ['money amount']);
  assert.deepEqual(kinds('Pricing: plan costs $14.99 per month', o), []);
  assert.deepEqual(kinds('Our rent is $1,450', {}), []);
});
test('P-9 surname: hashed list, allowed inside the repo URL only', () => {
  const hashes = P.terms(['Zorblax']);
  assert.deepEqual(kinds('Dear Zorblax,', { hashes }), ['owner surname']);
  assert.deepEqual(kinds('see zorblax-family', { hashes }), ['owner surname']);
  assert.deepEqual(kinds('x', { hashes }), []);
  assert.equal(P.sha('ABC'), P.sha('abc'));
  assert.equal(P.sha('abc').length, 64);
});
test('P-9 seed and sample files are WARN, emails and surnames never are', () => {
  assert.equal(P.classify('assets/owner-personal.js'), 'seed');
  assert.equal(P.classify('design/x.html'), 'sample');
  assert.equal(P.classify('engines/a/test/x.js'), 'sample');
  assert.equal(P.classify('gym/index.html'), 'live');
  assert.equal(P.isWarn('weight (kg)', 'seed'), true);
  assert.equal(P.isWarn('weight (kg)', 'live'), false);
  assert.equal(P.isWarn('email', 'seed'), false);
  assert.equal(P.isWarn('owner surname', 'sample'), false);
});

test('git: parseAdded reads line numbers of added lines only', () => {
  const diff = ['+++ b/a.js', '@@ -1,2 +5,2 @@', '+one', ' ctx', '+two', '@@ -9 +20 @@', '+three', '+++ /dev/null', '+ignored'].join('\n');
  const a = G.parseAdded(diff);
  assert.deepEqual(a['a.js'].map(x => [x.line, x.text]), [[5, 'one'], [6, 'two'], [20, 'three']]);
});

test('A-2 sizeVerdict: new or crossing = FAIL, already-over growing = WARN, shrinking = fine', () => {
  assert.equal(K.sizeVerdict('A', 401, null, 400), 'FAIL');
  assert.equal(K.sizeVerdict('A', 400, null, 400), null);
  assert.equal(K.sizeVerdict('M', 410, 390, 400), 'FAIL');
  assert.equal(K.sizeVerdict('M', 900, 880, 400), 'WARN');
  assert.equal(K.sizeVerdict('M', 870, 880, 400), null);
  assert.equal(K.countLines('a\nb\n'), 2);
  assert.equal(K.countLines('a\nb'), 2);
});
test('C-1 dates: toISOString used as a date is flagged; utc-ok and plain stamps are not', () => {
  const L = t => [{ line: 1, text: t }];
  assert.equal(K.dateHits(L('const d = new Date().toISOString().slice(0,10);')).length, 1);
  assert.equal(K.dateHits(L("x = d.toISOString().split('T')[0]")).length, 1);
  assert.equal(K.dateHits(L('x = d.toISOString().slice(0,10); // utc-ok')).length, 0);
  assert.equal(K.dateHits(L('stamp = new Date().toISOString();')).length, 0);
});
test('R-1 assetList reads the sw.js ASSETS array', () => {
  const sw = "const A = 1; const ASSETS = [ './', './index.html', './a/b.css',\n './c.js' ]; x";
  assert.deepEqual(K.assetList(sw), ['index.html', 'index.html', 'a/b.css', 'c.js']);
  assert.deepEqual(K.assetList('nothing'), []);
});
test('gates: security, compliance and design files are routed to their reviewer', () => {
  const g = K.gates(['firestore.rules', 'apps/diet.html', 'design/x.html', 'docs/a.md']);
  assert.deepEqual([g.security.length, g.compliance.length, g.design.length, g.live.length], [1, 1, 1, 2]);
});

test('O-1 links: broken, fine, external, anchors, code and fences', () => {
  const md = ['[ok](a.md)', '[bad](missing.md#x)', '[web](https://x.org/y)', '[top](#h)', '`[code](nope.md)`', '```', '[fenced](nope2.md)', '```', '[dir](sub/)'].join('\n');
  const have = new Set(['docs/a.md', 'docs/sub/']);
  const bad = D.brokenLinks('docs/x.md', md, p => have.has(p));
  assert.deepEqual(bad.map(b => b.target), ['missing.md#x']);
  assert.equal(bad[0].line, 2);
  assert.equal(D.brokenLinks('docs/x.md', '[r](/docs/a.md)', p => p === 'docs/a.md').length, 0);
  assert.equal(D.brokenLinks('docs/x.md', '[u](../README.md "title")', p => p === 'README.md').length, 0);
});
test('P-1 feature ids, home rows and verdict', () => {
  const list = '| ID | Feature |\n| TRN-001 | A |\n| TRN-002 | B |\n| DIET-003 | C |';
  assert.deepEqual(D.featureIds(list), ['TRN-001', 'TRN-002', 'DIET-003']);
  const map = '| TRN-001 | A | App | x | y |\n| TRN-002 | B | UNHOMED | x |\n| DIET-003 | C | Weird | x |';
  const homes = new Map(D.homeRows(map).map(r => [r.id, r.home]));
  assert.equal(homes.get('TRN-002'), 'UNHOMED');
  const v = D.featureVerdict(['TRN-001', 'TRN-002', 'DIET-003', 'TRN-009'], homes);
  assert.deepEqual([v.missing, v.unhomed, v.bad], [['TRN-009'], ['TRN-002'], ['DIET-003']]);
});

test('K-2 test fixtures: only the listed value, in the listed test file, of the password kind', () => {
  const { isFixture } = require('./k2-secrets');
  const list = [{ file: 'a/x.test.js', value: 'made-up-1' }], m = v => `password: '${v}'`;
  assert.equal(isFixture(list, 'a/x.test.js', 'hard-coded password', m('made-up-1')), true);
  assert.equal(isFixture(list, 'a/x.test.js', 'hard-coded password', m('other-value-2')), false);
  assert.equal(isFixture(list, 'a/y.test.js', 'hard-coded password', m('made-up-1')), false);
  assert.equal(isFixture(list, 'a/x.test.js', 'GitHub token', m('made-up-1')), false);
});

test('K-5 reviewed sites: one entry clears one write, and only while the statement is unchanged', () => {
  const k5 = require('./k5-unsafe');
  const one = 'el.innerHTML = c.f;\n', site = () => k5.scan(one, ['esc']).sites;
  const entry = () => [{ file: 'a.js', sha: site()[0].sha }];
  assert.equal(k5.clearReviewed('a.js', site(), entry()), 1);
  assert.equal(k5.clearReviewed('b.js', site(), entry()), 0);
  assert.equal(k5.clearReviewed('a.js', k5.scan(one + one, ['esc']).sites, entry()), 1);
  assert.equal(k5.clearReviewed('a.js', k5.scan('el.innerHTML = c.f; x(name);\n', ['esc']).sites, entry()), 0);
  const t = v => k5.scan('el.innerHTML = `<i>${a}</i>\n<b>${' + v + '}</b>`;\n', ['esc']).sites[0].sha;
  assert.notEqual(t('one'), t('two'));
});

