// tools/ci/terms.js (launch audit B10): the CI snapshot's private-term guard fails CLOSED when the local terms file is missing.
const test = require('node:test'); const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const T = require('./terms');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'terms-'));

test('no local terms file: the snapshot is refused, with how to make the file', () => {
  const r = T.load(path.join(tmp(), 'missing.txt'));
  assert.equal(r.ok, false); assert.match(r.why, /private-terms\.local\.txt/); assert.match(r.why, /never commit/i);
});
test('a file with only comments or blanks is refused too (an empty list protects nothing)', () => {
  const f = path.join(tmp(), 't.txt'); fs.writeFileSync(f, '# one term a line\n\n  \n'); assert.equal(T.load(f).ok, false);
});
test('terms are found case-blind in any file; the allowed context (the repo address) is not a hit', () => {
  const f = path.join(tmp(), 't.txt'); fs.writeFileSync(f, '# comment\nZebraword\n'); const r = T.load(f); assert.equal(r.ok, true); assert.deepEqual(r.terms, ['zebraword']);
  assert.equal(T.hit('a line with ZEBRAWORD in it', r.terms), true); assert.equal(T.hit('nothing here', r.terms), false);
  assert.equal(T.hit('see https://github.com/Someone-Zebraword/ironlog', r.terms, /Someone-Zebraword\/ironlog/), false);
  assert.equal(T.hit('Zebraword and https://github.com/Someone-Zebraword/ironlog', r.terms, /Someone-Zebraword\/ironlog/), true);
});
test('submit.js uses it before anything is pushed, and the file stays out of git', () => {
  const s = fs.readFileSync(path.join(__dirname, 'submit.js'), 'utf8');
  assert.match(s, /require\('\.\/terms'\)/); assert.ok(s.indexOf("T.load(") < s.indexOf("'push'"), 'checked before the push');
  assert.match(fs.readFileSync(path.join(__dirname, '../../.gitignore'), 'utf8'), /^tools\/check\/private-terms\.local\.txt$/m);
});
