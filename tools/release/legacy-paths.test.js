'use strict';
// Static proof for the rules replay (test/rules/legacy.test.js): every Firestore path the OLD Home Hub code builds sits under one of
// the ten old top-level collections that firestore.rules keeps writable for the owner, and none of those names is a new kind.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { LEGACY_TOP, OLD_DOCS, OLD_CODE } = require('./legacy-paths');
const ROOT = path.join(__dirname, '..', '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const RULES = read('firestore.rules');

// every file of the old app that talks to Firestore is in the inventory (a new old-app file would be missed otherwise)
const oldFiles = () => ['index.html', 'budget.html', ...['apps', 'assets', 'gym'].flatMap((d) => fs.readdirSync(path.join(ROOT, d)).filter((f) => /\.(html|js)$/.test(f)).map((f) => d + '/' + f))];
test('the inventory lists every old file that uses Firestore', () => {
  const uses = oldFiles().filter((f) => /firestore\(\)|\.collection\(|db\.doc\(|jdoc\(/.test(read(f)));
  for (const f of uses) assert.ok(OLD_CODE.includes(f), 'missing from OLD_CODE: ' + f);
  for (const f of OLD_CODE) assert.ok(fs.existsSync(path.join(ROOT, f)), 'listed but gone: ' + f);
});

test('every top-level collection the old code opens under users/{uid} is one of the ten old names', () => {
  const found = new Set();
  for (const f of OLD_CODE) {
    const s = read(f);
    // db.collection('users').doc(<uid>).collection('<name>')  and  uref().collection('<name>')
    for (const m of s.matchAll(/collection\(['"]users['"]\)\s*\.doc\([^)]*\)\s*\.collection\(\s*(['"])([^'"]+)\1/g)) found.add(m[2]);
    for (const m of s.matchAll(/uref\(\)\s*\.collection\(\s*(['"])([^'"]+)\1/g)) found.add(m[2]);
    // 'users/' + uid + '/<name>/...'
    for (const m of s.matchAll(/['"`]users\/['"`]\s*\+\s*[\w.]+\s*\+\s*['"`]\/([\w-]+)/g)) found.add(m[1]);
    // profileRef('<group>', key)
    for (const m of s.matchAll(/profileRef\(\s*(['"])([^'"]+)\1/g)) found.add(m[2]);
    // PATH=['apps', ...] (seed loaders)
    for (const m of s.matchAll(/PATH\s*=\s*\[\s*(['"])([^'"]+)\1/g)) found.add(m[2]);
    // a variable collection name right under the user doc must be a profileRef group (checked above), nothing else
    for (const m of s.matchAll(/collection\(['"]users['"]\)\s*\.doc\([^)]*\)\s*\.collection\(\s*([A-Za-z_$][\w$]*)\s*\)/g)) assert.equal(m[1], 'group', f + ': variable top-level collection ' + m[1]);
    // the only top-level collection is `users`
    for (const m of s.matchAll(/(?:\bdb|firestore\(\))\s*\.collection\(\s*(['"])([^'"]+)\1/g)) assert.equal(m[2], 'users', f + ': top-level ' + m[2]);
  }
  assert.ok(found.size >= 8, 'the scan found the old collections: ' + [...found].join(','));
  for (const c of found) assert.ok(LEGACY_TOP.includes(c), 'old path outside the kept list: ' + c);
  for (const d of OLD_DOCS) assert.ok(LEGACY_TOP.includes(d.split('/')[0]), d);
});

test('firestore.rules keeps exactly these ten names writable, and none of them is a new kind', () => {
  const m = /function legacyTop\(c\) \{\s*return c in \[([^\]]+)\]/.exec(RULES); assert.ok(m, 'legacyTop in firestore.rules');
  const names = m[1].split(',').map((x) => x.trim().replace(/'/g, '')).filter(Boolean);
  assert.deepEqual([...names].sort(), [...LEGACY_TOP].sort());
  assert.match(RULES, /match \/users\/\{uid\}\/\{top\}\/\{rest=\*\*\} \{\s*allow read, write: if signedIn\(\) && me\(\) == uid && legacyTop\(top\);\s*\}/);
  for (const fn of ['shareableKind', 'neverShareable', 'specialKind', 'householdKind', 'circleKind']) {
    const body = new RegExp('function ' + fn + '\\(k\\) \\{([\\s\\S]*?)\\}').exec(RULES)[1];
    for (const n of LEGACY_TOP) assert.ok(!body.includes("'" + n + "'"), n + ' is also a new kind in ' + fn);
  }
  const kinds = read('data/kinds.js');
  for (const n of LEGACY_TOP) assert.ok(!new RegExp('^' + n + '\\s', 'm').test(kinds), n + ' is a kind in data/kinds.js');
});
