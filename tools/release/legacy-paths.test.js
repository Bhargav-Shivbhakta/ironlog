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
  // launch review SC-2: writes only at depth 2 and 4, only for the owners in config/legacyHub, size-limited (test/rules/legacy-owners.test.js)
  for (const at of ['\\{a\\}', '\\{a\\}\\/\\{b\\}\\/\\{c\\}']) assert.match(RULES, new RegExp('match \\/users\\/\\{uid\\}\\/\\{top\\}\\/' + at + ' \\{\\s*allow create, update: if legacyTop\\(top\\) && legacyOwner\\(uid\\) && legacySized\\(\\);\\s*allow delete: if legacyTop\\(top\\) && legacyOwner\\(uid\\);\\s*\\}'));
  assert.doesNotMatch(RULES, /\{rest=\*\*\}/, 'no old-Hub rule at any depth');
  for (const d of OLD_DOCS) assert.ok([2, 4].includes(d.split('/').length), 'old path at a depth the rules do not open: ' + d);
  for (const fn of ['shareableKind', 'neverShareable', 'specialKind', 'householdKind', 'circleKind']) {
    const body = new RegExp('function ' + fn + '\\(k\\) \\{([\\s\\S]*?)\\}').exec(RULES)[1];
    for (const n of LEGACY_TOP) assert.ok(!body.includes("'" + n + "'"), n + ' is also a new kind in ' + fn);
  }
  const kinds = read('data/kinds.js');
  for (const n of LEGACY_TOP) assert.ok(!new RegExp('^' + n + '\\s', 'm').test(kinds), n + ' is a kind in data/kinds.js');
});

// Review H1: a field override in firestore.indexes.json replaces the automatic single-field indexes of that field. Every old query must
// still find its index after `firebase deploy --only firestore:indexes`.
const { OLD_QUERIES } = require('./legacy-paths');
const CLAUSE = /\.(where|orderBy|limit|limitToLast|startAt|startAfter|endAt|endBefore)\(/g;
test('the old-query inventory matches the code: every where/orderBy clause in the old files is listed (and nothing else queries)', () => {
  const per = {}; for (const q of OLD_QUERIES) per[q.file] = (per[q.file] || 0) + q.count;
  for (const f of OLD_CODE) {
    const n = (read(f).match(CLAUSE) || []).length;
    assert.equal(n, per[f] || 0, f + ': ' + n + ' query clauses in the code, ' + (per[f] || 0) + ' in OLD_QUERIES');
  }
  for (const m of read('gym/index.html').matchAll(/\.orderBy\(\s*'([^']+)'\s*,\s*'(asc|desc)'\s*\)/g)) assert.ok(OLD_QUERIES.some((q) => q.field === m[1] && q.order === (m[2] === 'desc' ? 'DESCENDING' : 'ASCENDING')), m[0]);
  for (const f of OLD_CODE) assert.ok(!/collectionGroup\(/.test(read(f)), f + ' runs a collection-group query');
});
test('firestore.indexes.json keeps the index of every old query; every field override keeps all automatic collection indexes', () => {
  const ix = JSON.parse(read('firestore.indexes.json'));
  for (const q of OLD_QUERIES) {
    const ov = ix.fieldOverrides.find((o) => o.collectionGroup === q.group && o.fieldPath === q.field);
    if (q.field === '__name__') { assert.ok(!ov, 'no override on the document id of ' + q.group); continue; }
    if (!ov) continue;                                                               // no override: the automatic indexes stay
    assert.ok(ov.indexes.some((i) => i.queryScope === 'COLLECTION' && i.order === q.order), `${q.group}.${q.field} ${q.order} (${q.what}) kept`);
  }
  for (const o of ix.fieldOverrides) for (const want of [{ order: 'ASCENDING' }, { order: 'DESCENDING' }, { arrayConfig: 'CONTAINS' }])
    assert.ok(o.indexes.some((i) => i.queryScope === 'COLLECTION' && (want.order ? i.order === want.order : i.arrayConfig === want.arrayConfig)), `${o.collectionGroup}.${o.fieldPath} keeps ${JSON.stringify(want)}`);
  // and no field override, TTL or composite touches another old collection group by accident
  const oldGroups = new Set(['apps', 'data', 'profiles', 'workoutLogs', 'cardioLogs', 'dailyLogs', 'meta', ...LEGACY_TOP]);
  for (const o of ix.fieldOverrides) assert.ok(!oldGroups.has(o.collectionGroup) || o.collectionGroup === 'trash', 'override on old group ' + o.collectionGroup);
});

test('the server\'s deletion guard (functions/config/legacy.js) knows the same ten old names (review H2)', () => {
  assert.deepEqual([...require('../../functions/config/legacy').LEGACY_TOP].sort(), [...LEGACY_TOP].sort());
});
