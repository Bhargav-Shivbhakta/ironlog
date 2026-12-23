// The admin callables (functions/admin/): who may call them, what they accept, what they log, and what they never return.
'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
const fs = require('node:fs'); const path = require('node:path');
const { testCtx } = require('./support/ctx');
const admin = require('../admin/index'); const { FLAGS } = require('../admin/flags'); const landing = require('../admin/landing');
const account = require('../account/account'); const setAdmin = require('../scripts/set-admin');

const DAY = 86400000;
function mk(o = {}) {
  const ctx = testCtx(o); ctx.flags = async () => ctx._.db.read('config/flags') || {};
  const people = o.people || [];
  ctx.auth.listUsers = async () => ({ users: people }); ctx.auth.account = async (uid) => people.find((p) => p.uid === uid) || null;
  return ctx;
}
const as = (ctx, data = {}, o = {}) => ({ app: o.noApp ? undefined : { appId: 'web' }, data,
  auth: o.signedOut ? undefined : { uid: 'boss', token: { admin: o.admin === undefined ? true : o.admin, iat: Math.floor(ctx.now() / 1000), auth_time: Math.floor((ctx.now() - (o.age || 0)) / 1000) } } });
const code = async (p) => { try { await p; return 'ok'; } catch (e) { return e.code; } };
const logs = (ctx) => ctx._.db.paths('adminLog/').map((p) => ctx._.db.read(p));
const CFG = () => ({ variant: 'c1', signup: 'open', copy: { 'c1-day-story': { headline: 'Your whole home, in one app.' } } });
const CALLS = {
  setLanding: () => ({ config: CFG(), baseVersion: 0 }), restoreLanding: () => ({ version: 1, baseVersion: 0 }), setFlag: () => ({ flag: 'skinAi', value: true }),
  setBudget: () => ({ dayUsd: 10, monthUsd: 100, expectedDayUsd: 2 }), setSupport: () => ({ supportEmail: 'help@example.com', privacyEmail: 'privacy@example.com', securityEmail: 'sec@example.com' }),
  getStats: () => ({ section: 'flags' }),
  communityQueue: () => ({}), communityReview: () => ({ kind: 'routines', id: 'r1', to: 'live', seen: 1 }),
  waitlistList: () => ({}), waitlistDelete: () => ({ id: 'a'.repeat(64) }),
};

test('every callable refuses: no App Check, signed out, no claim, claim not exactly true, sign-in older than 10 minutes; nothing is written or logged', async () => {
  for (const [name, data] of Object.entries(CALLS)) {
    const ctx = mk();
    assert.equal(await code(admin[name](ctx, as(ctx, data(), { noApp: true }))), 'appcheck.required', name);
    assert.equal(await code(admin[name](ctx, as(ctx, data(), { signedOut: true }))), 'auth.required', name);
    for (const claim of [false, 'true', 1, null]) assert.equal(await code(admin[name](ctx, as(ctx, data(), { admin: claim }))), 'entitlement.required', `${name} ${claim}`);
    assert.equal(await code(admin[name](ctx, as(ctx, data(), { age: 11 * 60000 }))), 'auth.recentLogin', name);
    assert.deepEqual(ctx._.db.paths('adminLog/'), [], name); assert.equal(ctx._.db.read('site/landing'), undefined); assert.equal(ctx._.db.read('config/flags'), undefined);
  }
});
test('every exported callable is in the refusal test above', () => {
  assert.deepEqual(Object.keys(admin).sort(), Object.keys(CALLS).sort());
});
test('revoked sessions are refused', async () => {
  const ctx = mk({ revoked: { boss: Date.UTC(2027, 0, 1) } });
  assert.equal(await code(admin.getStats(ctx, as(ctx, { section: 'flags' }))), 'auth.revoked');
});

test('publish: validates, versions, logs before and after, keeps the public document free of who published', async () => {
  const ctx = mk();
  const one = await admin.setLanding(ctx, as(ctx, CALLS.setLanding()));
  assert.equal(one.version, 1); assert.equal(one.previous, null);
  const live = ctx._.db.read('site/landing'); assert.equal(live.variant, 'c1'); assert.ok(!JSON.stringify(live).includes('boss'));
  const two = await admin.setLanding(ctx, as(ctx, { config: { ...CFG(), variant: 'c3' }, baseVersion: 1 }));
  assert.equal(two.previous, 1);
  const last = logs(ctx).sort((a, b) => b.after.variant.localeCompare(a.after.variant))[0];
  assert.deepEqual([last.by, last.action, last.before.variant, last.after.variant], ['boss', 'setLanding', 'c1', 'c3']); assert.equal(last.at, ctx.now());
  assert.equal(await code(admin.setLanding(ctx, as(ctx, { config: CFG(), baseVersion: 1 }))), 'call.inFlight', 'a stale page cannot overwrite');
});
test('publish: refused input writes nothing', async () => {
  const ctx = mk();
  const bad = [{ ...CFG(), variant: 'c9' }, { ...CFG(), extra: 1 }, { ...CFG(), signup: 'closed' }, { ...CFG(), variant: 'custom' }, { ...CFG(), sections: ['pricing', 'pricing'] }, { ...CFG(), sections: ['nope'] },
    { ...CFG(), copy: { 'c1-day-story': { headline: 'x'.repeat(61) } } }, { ...CFG(), copy: { 'c1-day-story': { headline: '<img src=x onerror=alert(1)>' } } },
    { ...CFG(), announcement: { text: 'Hi', link: { label: 'Go', href: 'javascript:alert(1)' } } }, { ...CFG(), announcement: { text: 'Hi', link: { label: 'Go', href: '//evil.example' } } },
    { ...CFG(), abTest: { variants: ['c1', 'c1'], split: [50, 50] } }, { ...CFG(), abTest: { variants: ['c1', 'c2'], split: [60, 60] } }, { ...CFG(), prices: { app: { amount: 'x'.repeat(25) } } }, { ...CFG(), updatedBy: 'me' }, null, 'x', []];
  for (const config of bad) assert.equal(await code(admin.setLanding(ctx, as(ctx, { config, baseVersion: 0 }))), 'input.invalid', JSON.stringify(config));
  assert.equal(ctx._.db.read('site/landing'), undefined); assert.deepEqual(logs(ctx), []);
  await admin.setLanding(ctx, as(ctx, { config: { ...CFG(), announcement: { text: 'Hello', link: { label: 'Read', href: '/app/help/' } }, abTest: { variants: ['c1', 'mix'], split: [30, 70] }, prices: { app: { amount: '$3' } } }, baseVersion: 0 }));
});
test('history keeps the last 10, and any of them can be restored (as a new version, itself undoable)', async () => {
  const ctx = mk();
  for (let i = 0; i < 25; i++) await admin.setLanding(ctx, as(ctx, { config: { ...CFG(), copy: { 'c1-day-story': { headline: `v${i + 1}` } } }, baseVersion: i }));
  assert.equal(ctx._.db.paths('siteVersions/').length, 10);
  const seen = (await admin.getStats(ctx, as(ctx, { section: 'landing' }))).versions.map((v) => v.version); assert.deepEqual([seen.length, seen[0], seen[9]], [10, 25, 16]);
  const r = await admin.restoreLanding(ctx, as(ctx, { version: 16, baseVersion: 25 })); assert.equal(r.version, 26);
  assert.equal(ctx._.db.read('site/landing').copy['c1-day-story'].headline, 'v16');
  assert.equal(await code(admin.restoreLanding(ctx, as(ctx, { version: 15, baseVersion: 26 }))), 'not.found', 'older than the last 10');
  assert.equal(await code(admin.restoreLanding(ctx, as(ctx, { version: 1.5, baseVersion: 26 }))), 'input.invalid');
  assert.equal(await code(admin.restoreLanding(ctx, as(ctx, { version: 17, baseVersion: 25 }))), 'call.inFlight');
});
test('a restore that no longer passes the rules is refused and writes nothing', async () => {
  const ctx = mk(); await admin.setLanding(ctx, as(ctx, CALLS.setLanding()));
  ctx._.db.seed('siteVersions/00000001', { version: 1, config: { ...CFG(), variant: 'c9' }, at: 1, by: 'boss' });
  const before = logs(ctx).length;
  assert.equal(await code(admin.restoreLanding(ctx, as(ctx, { version: 1, baseVersion: 1 }))), 'input.invalid');
  assert.equal(ctx._.db.read('site/landing').version, 1); assert.equal(logs(ctx).length, before);
});
test('the landing page sees counters summed over shards, the last 30 days only', async () => {
  const ctx = mk(); const day = (ago) => new Date(ctx.now() - ago * 864e5).toISOString().slice(0, 10);
  const shard = (ago, n, view, signup) => ctx._.db.seed(`siteStats/${day(ago)}_${n}`, { day: day(ago), shard: n, variants: { mix: { view, signup } } });
  shard(0, 1, 5, 1); shard(0, 2, 3, 0); shard(29, 1, 2, 1); shard(30, 1, 100, 100);
  shard(0, 3, 0, 0); ctx._.db.seed(`siteStats/${day(0)}_4`, { day: day(0), shard: 4, variants: { c3: { view: 4, signup: 2 } } });
  const got = await admin.getStats(ctx, as(ctx, { section: 'landing' }));
  assert.deepEqual(got.counters, { mix: { views: 10, signups: 2 }, c3: { views: 4, signups: 2 } });
  assert.deepEqual(got.days, [{ day: day(0), variants: { mix: { views: 8, signups: 1 }, c3: { views: 4, signups: 2 } } }, { day: day(29), variants: { mix: { views: 2, signups: 1 } } }], 'per day, newest first');
});
test('a landing document seeded by hand is kept in history before the first publish', async () => {
  const ctx = mk(); ctx._.db.seed('site/landing', CFG());
  await admin.setLanding(ctx, as(ctx, { config: { ...CFG(), variant: 'c2' }, baseVersion: 0 }));
  await admin.restoreLanding(ctx, as(ctx, { version: 0, baseVersion: 1 }));
  assert.equal(ctx._.db.read('site/landing').variant, 'c1');
});

test('flags: only listed switches; dangerous ones need confirm; money stakes can only be turned off; other fields survive', async () => {
  const ctx = mk(); ctx._.db.seed('config/flags', { adapters: { plaid: { enabled: false, env: 'sandbox' } }, minAge: 18 });
  const set = (data) => code(admin.setFlag(ctx, as(ctx, data)));
  assert.equal(await set({ flag: 'aiBudget', value: true }), 'input.invalid');
  assert.equal(await set({ flag: '__proto__', value: true }), 'input.invalid');
  assert.equal(await set({ flag: 'skinAi', value: 'yes' }), 'input.invalid');
  assert.equal(await set({ flag: 'killSwitch.ai', value: true }), 'input.invalid', 'no confirm');
  assert.equal(await set({ flag: 'adapters.stripe.enabled', value: true, confirm: true }), 'input.invalid', 'locked');
  assert.equal(await set({ flag: 'adapters.stripe.enabled', value: false, confirm: true }), 'ok');
  assert.equal(await set({ flag: 'adapters.plaid.enabled', value: true }), 'ok');
  const f = ctx._.db.read('config/flags'); assert.deepEqual(f.adapters.plaid, { enabled: true, env: 'sandbox' }); assert.equal(f.minAge, 18);
  const l = logs(ctx).find((e) => e.target === 'adapters.plaid.enabled'); assert.deepEqual([l.before, l.after], [false, true]);
  assert.equal(new Set(FLAGS.map((x) => x.id)).size, FLAGS.length); for (const x of FLAGS) assert.ok(x.label && x.help && !/<|>/.test(x.help), x.id);
});
test('the AI switch set by hand is not undone by the automatic clear', async () => {
  const ctx = mk(); ctx._.db.seed('config/flags', { killSwitch: { ai: true }, auto: { ai: { prevKill: false, prevStep: 0, kill: true, step: 0 } } });
  await admin.setFlag(ctx, as(ctx, { flag: 'killSwitch.ai', value: true, confirm: true }));
  await require('../ops/spend').evaluate(ctx);
  assert.equal(ctx._.db.read('config/flags').killSwitch.ai, true);
});
test('budget: range checked, written to config/flags.aiBudget, logged, applied at once', async () => {
  const ctx = mk();
  for (const b of [{ dayUsd: 0, monthUsd: 100, expectedDayUsd: 1 }, { dayUsd: 200, monthUsd: 100, expectedDayUsd: 1 }, { dayUsd: 10, monthUsd: 100, expectedDayUsd: 20 }, { dayUsd: '10', monthUsd: 100, expectedDayUsd: 1 }, { dayUsd: Infinity, monthUsd: 100, expectedDayUsd: 1 }])
    assert.equal(await code(admin.setBudget(ctx, as(ctx, b))), 'input.invalid', JSON.stringify(b));
  await admin.setBudget(ctx, as(ctx, { dayUsd: 10, monthUsd: 100, expectedDayUsd: 2 }));
  assert.equal(ctx._.db.read('config/flags').aiBudget.dayUsd, 10);
  const c = await admin.getStats(ctx, as(ctx, { section: 'costs' })); assert.deepEqual(c.budget, { dayUsd: 10, monthUsd: 100, expectedDayUsd: 2 }); assert.ok(c.perPerson.ai.paid);
  assert.equal(logs(ctx)[0].before.dayUsd, 40);
});
test('support addresses: must be real addresses; public document holds nothing else', async () => {
  const ctx = mk();
  assert.equal(await code(admin.setSupport(ctx, as(ctx, { supportEmail: 'a@example.co.test', privacyEmail: '"><script>@x.co', securityEmail: 'a@example.co.test' }))), 'input.invalid');
  await admin.setSupport(ctx, as(ctx, CALLS.setSupport()));
  assert.deepEqual(Object.keys(ctx._.db.read('site/support')).sort(), ['privacyEmail', 'securityEmail', 'supportEmail', 'updatedAt']);
});

test('users: counts only; a uid lookup returns status and plan, never a name, email or saved content, and is logged', async () => {
  const t = Date.UTC(2026, 11, 17, 12); const sec = (ms) => Math.floor(ms / 1000);
  const people = [{ uid: 'u1', created: t - DAY, lastActive: t, verified: true }, { uid: 'u2', created: t - 2 * DAY, lastActive: t - 40 * DAY }, { uid: 'u3', created: t - 90 * DAY, lastActive: t }];
  const ctx = mk({ people });
  ctx._.db.seed('users/u1', { displayName: 'SECRETNAME', householdId: 'h1', ageBand: '30-44' }); ctx._.db.seed('users/u3', { displayName: 'x', householdId: 'h1' });
  ctx._.db.seed('users/u1/diary/d1', { name: 'SECRETMEAL' });
  ctx._.db.seed('entitlements/u1', { effective: { b: sec(t + DAY), d: sec(t + DAY), h: sec(t + DAY) }, subs: { s: { status: 'active' } }, grants: {} });
  ctx._.db.seed('entitlements/u2', { effective: { b: sec(t + DAY) }, subs: {}, grants: { trial: { b: t + DAY } }, trialUsed: true });
  const u = await admin.getStats(ctx, as(ctx, { section: 'users' }));
  assert.deepEqual([u.total, u.active30, u.activeHouseholds], [3, 2, 1]); assert.deepEqual(u.plans, { everything: 1, trial: 1, free: 1 });
  assert.equal(u.signups.length, 30); assert.equal(u.signups.reduce((a, d) => a + d.count, 0), 2);
  assert.ok(!/u1|SECRET/.test(JSON.stringify(u)), 'no ids, names or content in the counts');
  const one = await admin.getStats(ctx, as(ctx, { section: 'user', uid: 'u1' }));
  assert.deepEqual(Object.keys(one).sort(), ['admin', 'created', 'deletionOn', 'deletionPending', 'disabled', 'emailVerified', 'found', 'inHousehold', 'lastActive', 'plan', 'planUntil', 'trialUsed']);
  assert.ok(!/SECRET|30-44|h1/.test(JSON.stringify(one)));
  assert.deepEqual(await admin.getStats(ctx, as(ctx, { section: 'user', uid: 'nobody' })), { found: false });
  for (const uid of ['../x', 'a/b', '', 7]) assert.equal(await code(admin.getStats(ctx, as(ctx, { section: 'user', uid }))), 'input.invalid', String(uid));
  assert.equal(logs(ctx).filter((e) => e.action === 'lookupUser').length, 2);
});
test('health: uptime, backups with counts, newest errors; unknown section refused', async () => {
  const ctx = mk();
  ctx._.db.seed('ops/uptime', { at: 1, results: { site: { ok: true } }, streak: { site: 0 } });
  ctx._.db.seed('ops/backups/runs/2026-12-16', { day: '2026-12-16', startedAt: 1, counts: { top: { users: 2 } } });
  ctx._.db.seed('opsErrors/a', { last: 5, first: 1, count: 3, kind: 'error', door: 'diet', v: 'r1', lastSample: { message: 'boom', frames: [{ fn: 'f', file: 'a.js', line: 2 }] } });
  const h = await admin.getStats(ctx, as(ctx, { section: 'health' }));
  assert.equal(h.backups[0].counts.top.users, 2); assert.equal(h.errors[0].message, 'boom'); assert.equal(h.uptime.results.site.ok, true);
  for (const section of ['', 'users/u1', 'constructor', '__proto__']) assert.equal(await code(admin.getStats(ctx, as(ctx, { section }))), 'input.invalid', section);
});

test('stop new sign-ups: the switch refuses a new account; a finished one is not refused', async () => {
  const accept = { terms: true, privacy: true, notMedical: true, healthData: true };
  for (const seed of [['config/flags', { killSwitch: { signups: true } }]]) {
    const ctx = mk(); ctx._.db.seed(...seed);
    const r = (uid) => ({ auth: { uid, token: { iat: Math.floor(ctx.now() / 1000) } }, app: { appId: 'web' }, data: { birthDate: '1990-01-01', accept } });
    assert.equal(await code(account.completeSignup(ctx, r('new'))), 'feature.off', seed[0]);
    assert.equal(await code(account.signupTicket(ctx, { app: { appId: 'web' }, data: { email: 'a@example.com', birthDate: '1990-01-01', accept } })), 'feature.off');
    ctx._.db.seed('users/old', { ageBand: '30-44' });
    assert.equal(await code(account.completeSignup(ctx, r('old'))), 'ok');
  }
});
test('set-admin keeps the other claims and signs the account out when removing', async () => {
  let claims = { ent: { b: 1 } }; let revoked = 0;
  const auth = { getUser: async () => ({ customClaims: claims }), setCustomUserClaims: async (_, c) => { claims = c; }, revokeRefreshTokens: async () => { revoked++; } };
  await setAdmin.run(auth, 'u'); assert.deepEqual(claims, { ent: { b: 1 }, admin: true });
  await setAdmin.run(auth, 'u', { remove: true }); assert.deepEqual(claims, { ent: { b: 1 } }); assert.equal(revoked, 1);
});
test('the server checks with the same rules the landing page ships (run tools/admin/sync-landing.js if this fails)', () => {
  const root = path.join(__dirname, '..', '..');
  for (const [from, to] of require('../../tools/admin/sync-landing').PAIRS) assert.equal(fs.readFileSync(path.join(root, to), 'utf8'), fs.readFileSync(path.join(root, from), 'utf8'), to);
});

test('community review: lists what waits and what was reported without who wrote it; a decision sets the state, clears reports and logs; Undo restores both; a changed post is refused', async () => {
  const ctx = mk(); const db = ctx.db;
  await db.doc('community/routines/items/r1').set({ state: 'pending', title: 'Night', by: '', am: [], pm: ['Cleanser'], other: [], at: 5 });
  await db.doc('community/reviews/items/v1').set({ state: 'live', key: 'gel', product: 'Gel', stars: 2, text: 'ok', by: 'Sam', at: 7 });
  await db.doc('community/reports/items/v1_A').set({ item: 'v1', kind: 'reviews', reason: 'spam', by: 'A' });
  const q = await admin.communityQueue(ctx, as(ctx));
  assert.deepEqual(q.items.map((x) => [x.id, x.state, x.reasons]), [['r1', 'pending', []], ['v1', 'live', ['spam']]]); assert.ok(!JSON.stringify(q).includes('"A"'));
  const yes = await admin.communityReview(ctx, as(ctx, { kind: 'routines', id: 'r1', to: 'live', seen: 5 }));
  assert.equal(yes.previous, 'pending'); assert.equal(ctx._.db.read('community/routines/items/r1').state, 'live');
  const hide = await admin.communityReview(ctx, as(ctx, { kind: 'reviews', id: 'v1', to: 'hidden', seen: 7 }));
  assert.deepEqual(hide.cleared, ['v1_A']); assert.equal(ctx._.db.read('community/reports/items/v1_A').handled, true);
  await admin.communityReview(ctx, as(ctx, { kind: 'reviews', id: 'v1', to: hide.previous, seen: 7, restore: hide.cleared }));
  assert.equal(ctx._.db.read('community/reviews/items/v1').state, 'live'); assert.equal(ctx._.db.read('community/reports/items/v1_A').handled, false);
  assert.equal(await code(admin.communityReview(ctx, as(ctx, { kind: 'routines', id: 'r1', to: 'rejected', seen: 4 }))), 'input.invalid');
  assert.equal(await code(admin.communityReview(ctx, as(ctx, { kind: 'routines', id: 'nope', to: 'live', seen: 1 }))), 'not.found');
  assert.equal(await code(admin.communityReview(ctx, as(ctx, { kind: 'users', id: 'r1', to: 'live', seen: 5 }))), 'input.invalid');
  assert.equal(logs(ctx).filter((l) => l.action === 'communityReview').length, 3);
});

test('waitlist: newest first, email shown only to the admin, the reading is logged with a count and no address', async () => {
  const ctx = mk(); const h = (c) => c.repeat(64);
  ctx._.db.seed(`waitlist/${h('a')}`, { email: 'first@example.test', variant: 'mix', first: 10, last: 30 });
  ctx._.db.seed(`waitlist/${h('b')}`, { email: 'second@example.test', variant: 'c3', first: 20, last: 20 });
  const r = await admin.waitlistList(ctx, as(ctx));
  assert.deepEqual(r.items.map((x) => [x.id, x.email, x.variant, x.first, x.last]), [[h('b'), 'second@example.test', 'c3', 20, 20], [h('a'), 'first@example.test', 'mix', 10, 30]]);
  assert.deepEqual([r.total, r.truncated], [2, false]);
  const l = logs(ctx); assert.equal(l.length, 1); assert.deepEqual([l[0].action, l[0].after], ['waitlistList', { count: 2 }]); assert.ok(!JSON.stringify(l).includes('@'));
});
test('waitlist delete: one address by its id, logged without the address; bad or missing ids refused and nothing changes', async () => {
  const ctx = mk(); const id = 'c'.repeat(64);
  ctx._.db.seed(`waitlist/${id}`, { email: 'gone@example.test', variant: 'mix', first: 1, last: 1 }); ctx._.db.seed(`waitlist/${'d'.repeat(64)}`, { email: 'stay@example.test', first: 2, last: 2 });
  for (const bad of ['', 'C'.repeat(64), 'c'.repeat(63), '../x', 7, null, { id }]) assert.equal(await code(admin.waitlistDelete(ctx, as(ctx, { id: bad }))), 'input.invalid', String(bad));
  assert.equal(await code(admin.waitlistDelete(ctx, as(ctx, { id: 'e'.repeat(64) }))), 'not.found');
  assert.deepEqual(logs(ctx), []);
  assert.deepEqual(await admin.waitlistDelete(ctx, as(ctx, { id })), { removed: id });
  assert.equal(ctx._.db.read(`waitlist/${id}`), undefined); assert.ok(ctx._.db.read(`waitlist/${'d'.repeat(64)}`));
  const l = logs(ctx); assert.deepEqual([l.length, l[0].action, l[0].target, l[0].by], [1, 'waitlistDelete', `waitlist/${id}`, 'boss']); assert.ok(!JSON.stringify(l).includes('@'));
  assert.equal(await code(admin.waitlistDelete(ctx, as(ctx, { id }))), 'not.found', 'twice');
});
