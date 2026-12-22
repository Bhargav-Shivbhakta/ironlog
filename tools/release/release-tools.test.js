'use strict';
// The release command lines: argument checks, refusals before anything is signed in, the secrets list, the config file reader.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const migrate = require('./migrate-app');
const setup = require('./owner-setup');
const secrets = require('./secrets-check');
const { APPS, NOT_READY, NEVER } = require('./apps');

test('migrate-app: dry run by default; people map; --old must be one of them; --run and --verify are exclusive', () => {
  const o = migrate.args(['schedule', '--people', 'alex=uA,sam=uB']);
  assert.equal(o.run, false); assert.equal(o.verify, false); assert.equal(o.old, 'alex'); assert.deepEqual(o.people, { alex: 'uA', sam: 'uB' });
  assert.equal(migrate.args(['schedule', '--people', 'Alex=uA', '--run', '--accept-gaps']).acceptGaps, true);
  assert.throws(() => migrate.args(['schedule']), /--people is required/);
  assert.throws(() => migrate.args(['schedule', '--people', 'alex=uA', '--old', 'sam']), /--old must be/);
  assert.throws(() => migrate.args(['schedule', '--people', 'alex=uA', '--run', '--verify']), /use one/);
  assert.throws(() => migrate.args(['schedule', '--people', 'alex=uA', '--delete']), /unknown option/);
  assert.throws(() => migrate.args([]), /usage/);
});
test('migrate-app reads the public web settings from assets/firebase-config.js (the one copy)', () => {
  const c = migrate.webConfig(); assert.equal(c.projectId, 'iron-log-bfc55'); assert.ok(c.apiKey && c.appId && c.authDomain);
});
test('owner-setup: dry run by default, two accounts required, --until parsed, names only typed', () => {
  const o = setup.args(['--owner', 'uA', '--partner', 'uB', '--person', 'Jo']);
  assert.equal(o.apply, false); assert.ok(!('partnerEdit' in o), 'the setup never gives edit (CEO 2026-12-22)'); assert.deepEqual(o.people, ['Jo']); assert.equal(o.untilMs, Date.parse('2099-12-31T23:59:59Z'));
  assert.equal(setup.args(['--owner', 'a', '--partner', 'b', '--apply']).apply, true); assert.throws(() => setup.args(['--owner', 'a', '--partner', 'b', '--no-partner-edit']), /unknown option/);
  assert.throws(() => setup.args(['--owner', 'a']), /usage/); assert.throws(() => setup.args(['--owner', 'a', '--partner', 'b', '--until', 'soon']), /YYYY-MM-DD/);
});
test('secrets-check: every secret the functions define, missing ones listed (names only)', () => {
  const all = secrets.need; assert.ok(all.includes('ANTHROPIC_API_KEY') && all.includes('PADDLE_WEBHOOK_SECRET'));
  assert.deepEqual(secrets.check(all.join('\n')).missing, []);
  const r = secrets.check('projects/1/secrets/ANTHROPIC_API_KEY\nPADDLE_ENV'); assert.ok(!r.missing.includes('ANTHROPIC_API_KEY') && !r.missing.includes('PADDLE_ENV') && r.missing.length === all.length - 2);
});
test('the app registry never writes the old tree, share settings, membership or the user doc', () => {
  for (const p of ['users/u', 'users/u/apps/hub/data/x', 'users/u/profiles/a', 'users/u/todo-profiles/A', 'users/u/shares/workouts', 'users/u/changes/c', 'users/u/grants/g', 'users/u/account/entitlement', 'users/u/private/aiKey', 'households/h', 'households/h/members/u', 'households/h/people/p'])
    assert.ok(NEVER.test(p), p);
  for (const [n, a] of Object.entries(APPS)) { assert.ok(a.door && a.writes && a.read && a.convert && a.checks, n); assert.ok(!a.writes.test('users/u/shares/x') && !a.writes.test('users/u/apps/x'), n); }
  for (const n of Object.keys(NOT_READY)) assert.ok(!APPS[n], n);
});

test('rules-diff: the live rule as the console shows it (other spacing, comments, quotes) equals the rollback file; any change is caught', () => {
  const rd = require('./rules-diff');
  const live = "rules_version = \"2\";\n\nservice cloud.firestore {\n  match /databases/{database}/documents {\n    // owner only\n    match /users/{userId}/{document=**} {\n      allow read, write: if request.auth != null && request.auth.uid == userId;\n    }\n  }\n}\n";
  assert.equal(rd.diff(live).same, true);
  assert.equal(rd.diff(live.replace('read, write', 'read')).same, false);
  assert.equal(rd.diff(live.replace('}\n  }\n}', '}\n    match /x/{y} { allow read: if true; }\n  }\n}')).same, false);
});
