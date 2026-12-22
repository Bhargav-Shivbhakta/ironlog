'use strict';
// The release workflow (.github/workflows/release.yml) and its helpers: inputs -> plan, the owners secret, the index-deletion guard,
// RELEASED and cache-version edits, the held routing patch (packed, applied from memory, deletions checked) and the privacy check on a
// made-up old Hub in a temporary git repo; the live probe, live-rules and preflight on fakes; and EVERY cloud step's own shell script run
// in dry-run and apply mode with stub `firebase`, `gcloud` and admin-tool commands: a dry run never writes. Made-up names and uids only.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib');
const { execFileSync, spawnSync } = require('child_process');
const R = require('./release-ops');
const ROOT = path.join(__dirname, '..', '..');
const WF = fs.readFileSync(path.join(ROOT, '.github/workflows/release.yml'), 'utf8');

const UA = 'a'.repeat(20) + 'Uid00001', UB = 'b'.repeat(20) + 'Uid00002';           // uid-shaped, made up
const OWNERS = `alex=${UA},sam=${UB}`;

// ---- plan ----
test('plan: steps in fixed order, release1 expands, unknown names refused, dry run by default needs no COPY', () => {
  const p = R.plan({ steps: 'rules, backup', apps: 'release1', mode: 'dry-run' });
  assert.deepEqual(p.errors, []); assert.deepEqual(p.steps, ['backup', 'rules']); assert.deepEqual(p.apps, R.RELEASE1); assert.equal(p.apply, false); assert.equal(p.copyNow, false);
  assert.deepEqual(R.plan({ steps: 'all', apps: 'todo', mode: 'dry-run' }).steps, R.STEPS);
  assert.match(R.plan({ steps: 'deploy-everything', apps: '', mode: 'dry-run' }).errors.join(), /unknown step/);
  assert.match(R.plan({ steps: 'copy', apps: 'todo,nope', mode: 'dry-run' }).errors.join(), /unknown app "nope"/);
  assert.match(R.plan({ steps: 'copy', apps: '', mode: 'dry-run' }).errors.join(), /at least one app/);
  assert.match(R.plan({ steps: 'rules', apps: '', mode: 'yes' }).errors.join(), /dry-run or apply/);
  assert.deepEqual(R.plan({ steps: 'rules', apps: '', mode: 'dry-run' }).errors, [], 'cloud steps alone need no app');
});
test('plan: copy happens only in apply mode with COPY typed; turn-on after a copy dry run is refused; turn-on alone verifies first', () => {
  assert.equal(R.plan({ steps: 'copy', apps: 'todo', mode: 'apply', confirm: 'copy' }).copyNow, false);
  assert.equal(R.plan({ steps: 'copy', apps: 'todo', mode: 'dry-run', confirm: 'COPY' }).copyNow, false);
  assert.equal(R.plan({ steps: 'copy', apps: 'todo', mode: 'apply', confirm: 'COPY' }).copyNow, true);
  assert.match(R.plan({ steps: 'copy,turn-on', apps: 'todo', mode: 'apply', confirm: '' }).errors.join(), /type COPY/);
  const t = R.plan({ steps: 'turn-on', apps: 'todo', mode: 'apply' }); assert.equal(t.verifyGate, true); assert.deepEqual(t.cloudSteps, ['copy']); assert.equal(t.cloud, true);
  assert.equal(R.plan({ steps: 'turn-on', apps: 'todo', mode: 'dry-run' }).cloud, false, 'a turn-on dry run needs no Google sign-in');
});
test('plan: doors from apps (water and clock are their own doors); the Today door only with today, calendar and notes; a rollback may take it out alone', () => {
  assert.deepEqual(R.plan({ steps: 'turn-on', apps: 'water,clock,todo', mode: 'dry-run' }).doors, ['water', 'clock', 'todo']);
  assert.match(R.plan({ steps: 'turn-on', apps: 'calendar', mode: 'dry-run' }).errors.join(), /today, calendar and notes/);
  assert.deepEqual(R.plan({ steps: 'turn-on', apps: 'today,calendar,notes', mode: 'dry-run' }).doors, ['today']);
  assert.deepEqual(R.plan({ steps: '', apps: 'calendar', mode: 'apply', rollback: true }).doors, ['today']);
  assert.match(R.plan({ steps: '', apps: '', mode: 'apply', rollback: true }).errors.join(), /rollback/);
});
test('plan CLI: outputs for the workflow, errors as ::error:: lines', () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rel-')), 'out');
  const r = spawnSync(process.execPath, [path.join(__dirname, 'release-ops.js'), 'plan'], { env: { ...process.env, STEPS: 'backup,copy', APPS: 'todo', MODE: 'apply', CONFIRM: 'COPY', GITHUB_OUTPUT: out }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr); const o = fs.readFileSync(out, 'utf8');
  for (const l of ['do_backup=true', 'do_rules=false', 'do_copy=true', 'apps=todo', 'doors=todo', 'apply=true', 'copy_now=true', 'cloud=true', 'cloud_steps=backup,copy']) assert.ok(o.includes(l + '\n'), l);
  const bad = spawnSync(process.execPath, [path.join(__dirname, 'release-ops.js'), 'plan'], { env: { ...process.env, STEPS: 'oops', APPS: '', MODE: 'dry-run', GITHUB_OUTPUT: '' }, encoding: 'utf8' });
  assert.equal(bad.status, 1); assert.match(bad.stdout, /::error::unknown step/);
});

// ---- owners secret ----
test('OWNER_UIDS: two name=uid pairs, the old login first; bad shapes refused; every value masked', () => {
  const o = R.owners(` Alex=${UA} , sam=${UB}`); assert.equal(o.owner, UA); assert.equal(o.partner, UB); assert.equal(o.people, `alex=${UA},sam=${UB}`);
  for (const bad of ['', `alex=${UA}`, `alex=${UA},sam=${UA}`, `alex=short,sam=${UB}`, `alex=${UA},sam=${UB},kim=${UB}`, `=${UA},sam=${UB}`]) assert.throws(() => R.owners(bad), /OWNER_UIDS/, bad);
  const m = R.maskLines({ OWNER_UIDS: `Alex=${UA},sam=${UB}`, HOUSEHOLD_PEOPLE: 'Jo, Kim' });
  for (const v of [UA, UB, 'Alex', 'alex', 'sam', 'Jo', 'Kim']) assert.ok(m.includes('::add-mask::' + v), v);
  assert.deepEqual(R.maskLines({}), []);
});

// ---- indexes ----
test('indexes: the project index list equal to the file = nothing to delete; an extra live index or field override is counted (__name__ ignored)', () => {
  const file = JSON.parse(fs.readFileSync(path.join(ROOT, 'firestore.indexes.json'), 'utf8'));
  assert.deepEqual(R.indexesToDelete(file, file), { indexes: 0, fieldOverrides: 0 });
  const withName = { ...file, indexes: file.indexes.map((i) => ({ ...i, fields: [...i.fields, { fieldPath: '__name__', order: 'ASCENDING' }] })) };
  assert.equal(R.indexesToDelete(withName, file).indexes, 0);
  const extra = { indexes: [...file.indexes, { collectionGroup: 'zzz', queryScope: 'COLLECTION', fields: [{ fieldPath: 'a', order: 'ASCENDING' }, { fieldPath: 'b', order: 'DESCENDING' }] }], fieldOverrides: [...(file.fieldOverrides || []), { collectionGroup: 'zzz', fieldPath: 'big', indexes: [] }] };
  assert.deepEqual(R.indexesToDelete(extra, file), { indexes: 1, fieldOverrides: 1 });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ix-')); fs.writeFileSync(path.join(dir, 'live.json'), 'i  firestore: reading\n' + JSON.stringify(extra));
  const r = spawnSync(process.execPath, [path.join(__dirname, 'release-ops.js'), 'indexes', path.join(dir, 'live.json')], { encoding: 'utf8' });
  assert.equal(r.status, 1); assert.match(r.stdout, /delete 1 index\(es\) and 1 field override/);
});

// ---- RELEASED and versions ----
test('RELEASED: add keeps order and skips repeats, remove, clear; unknown door ids refused; the shipped file parses', () => {
  const src = fs.readFileSync(path.join(ROOT, 'app/config.js'), 'utf8'); R.releasedOf(src);
  let s = R.setReleased(src, { add: ['todo', 'clock'] }); assert.deepEqual(R.releasedOf(s), [...new Set([...R.releasedOf(src), 'todo', 'clock'])]);
  s = R.setReleased(s, { add: ['todo'] }); assert.equal(R.releasedOf(s).filter((d) => d === 'todo').length, 1);
  assert.ok(!R.releasedOf(R.setReleased(s, { remove: ['todo'] })).includes('todo'));
  assert.deepEqual(R.releasedOf(R.setReleased(s, { clear: true })), []);
  assert.throws(() => R.setReleased(src, { add: ['calendar'] }), /unknown door/);
  assert.equal(s.split('\n').length, src.split('\n').length, 'one line changes');
});
test('cache versions: CACHE_NAME +1 (never below --above), ?v= of the three release scripts only, stamps checked', () => {
  assert.match(R.bumpSw("const CACHE_NAME = 'fit-hub-v125';\nx"), /'fit-hub-v126'/); assert.match(R.bumpSw("const CACHE_NAME = 'fit-hub-v125';", 130), /'fit-hub-v131'/);
  assert.throws(() => R.bumpSw('nothing'), /CACHE_NAME/);
  const page = '<script src="../app/config.js?v=20261221a"></script><script src="../app/old-routing.js?v=1"></script><script src="app/old-writes.js?v=x"></script><script src="../assets/app.js?v=7"></script>';
  const r = R.bumpPage(page, '2026122251'); assert.equal(r.n, 3); assert.ok(r.out.includes('assets/app.js?v=7')); assert.equal((r.out.match(/\?v=2026122251/g) || []).length, 3);
  assert.throws(() => R.bumpPage(page, 'bad stamp!'), /stamp/);
});

// ---- the held routing patch and the privacy check, on a made-up old Hub in a temporary repo ----
function oldHub() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oldhub-')), w = (f, t) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), t); };
  const g = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
  w('index.html', '<html><head>\n<meta charset="utf-8">\n<title>Zelda and Quill hub</title>\n<script src="assets/hub.js"></script>\n</head></html>\n');
  w('apps/todo.html', '<html><head>\n<meta charset="UTF-8">\n<title>Zelda tasks</title>\n<script src="../assets/todo.js"></script>\n</head></html>\n');
  w('gym/index.html', '<html><head>\n<meta charset="UTF-8">\n</head></html>\n');
  w('budget.html', '<html>Zelda budget copy</html>\n');
  w('sw.js', "const CACHE_NAME = 'fit-hub-v9';\nconst ASSETS = ['./index.html'];\n");
  w('app/config.js', "  var RELEASED = [];\n  var DOORS = ['today', 'todo', 'clock'];\n");
  w('app/old-routing.js', '// old routing\n'); w('app/old-writes.js', '// old writes\n');
  g('init', '-q'); g('add', '-A'); g('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'old hub');
  return { dir, g, w };
}
// a patch made the way the lead makes it: edit, git diff (with the budget.html deletion), restore
function makePatch(hub, edits) {
  for (const [f, fn] of Object.entries(edits)) { const p = path.join(hub.dir, f); if (fn === null) fs.rmSync(p); else fs.writeFileSync(p, fn(fs.readFileSync(p, 'utf8'))); }
  const patch = hub.g('diff', 'HEAD'); hub.g('checkout', '-q', '--', '.'); return patch;
}
const ROUTING = {
  'index.html': (t) => t.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n  <script src="app/config.js?v=20261221a"></script>\n  <script src="app/old-routing.js?v=20261221a"></script>\n  <script src="app/old-writes.js?v=20261222a"></script>'),
  'apps/todo.html': (t) => t.replace('<meta charset="UTF-8">', '<meta charset="UTF-8"><script src="../app/config.js?v=20261221a"></script><script src="../app/old-routing.js?v=20261221a"></script>'),
  'sw.js': (t) => t.replace("['./index.html']", "['./index.html', './app/config.js', './app/old-routing.js']"),
  'budget.html': null,
};
test('routing patch: pack (deletion as a checked header, gzip, base64, under the secret limit), apply from memory, already applied = skipped', () => {
  const hub = oldHub(), patch = makePatch(hub, ROUTING), f = path.join(hub.dir, '..', path.basename(hub.dir) + '.patch'); fs.writeFileSync(f, patch);
  const b64 = R.pack(f); assert.ok(b64.length < 48000); const text = R.decodePatch(b64);
  assert.match(text, /^Delete: budget\.html [0-9a-f]{7,}$/m); assert.ok(!/Zelda budget copy/.test(text), 'the deleted file\'s text is not carried');
  assert.equal(R.decodePatch(Buffer.from(patch).toString('base64')), patch, 'plain base64 accepted too');
  assert.throws(() => R.decodePatch(''), /empty/); assert.throws(() => R.decodePatch(Buffer.from('hello').toString('base64')), /not a git patch/);
  assert.equal(R.applyRouting(b64, { check: true, cwd: hub.dir }).skipped, false); assert.equal(hub.g('status', '--porcelain'), '', '--check changes nothing');
  const r = R.applyRouting(b64, { cwd: hub.dir }); assert.equal(r.deletes, 1);
  assert.ok(!fs.existsSync(path.join(hub.dir, 'budget.html'))); assert.match(fs.readFileSync(path.join(hub.dir, 'index.html'), 'utf8'), /old-routing\.js/);
  assert.ok(hub.g('diff', '--cached', '--name-only').includes('budget.html'), 'staged');
  assert.equal(R.applyRouting(b64, { cwd: hub.dir }).skipped, true, 'a later release skips it');
  assert.equal(fs.readdirSync(hub.dir).filter((x) => /\.patch$/.test(x)).length, 0, 'no patch file in the tree');
});
test('routing patch: refused (nothing changed) when it does not fit main or the deleted file is not the expected one', () => {
  const hub = oldHub(), b64 = Buffer.from(R.packText(makePatch(hub, ROUTING))).toString('base64');
  hub.w('index.html', '<html>changed meanwhile</html>\n'); hub.g('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qam', 'moved');
  assert.throws(() => R.applyRouting(b64, { cwd: hub.dir }), /does not fit/); assert.equal(hub.g('status', '--porcelain'), '');
  const hub2 = oldHub(), b2 = Buffer.from(R.packText(makePatch(hub2, ROUTING))).toString('base64');
  hub2.w('budget.html', '<html>other</html>\n'); hub2.g('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qam', 'budget changed');
  assert.throws(() => R.applyRouting(b2, { cwd: hub2.dir }), /deletes a file that is not as expected/); assert.ok(fs.existsSync(path.join(hub2.dir, 'budget.html')));
  const hub3 = oldHub(), evil = Buffer.from('Delete: app/config.js ' + hub3.g('rev-parse', 'HEAD:app/config.js').trim() + '\n' + R.packText(makePatch(hub3, ROUTING))).toString('base64');
  R.applyRouting(evil, { cwd: hub3.dir }); assert.ok(fs.existsSync(path.join(hub3.dir, 'app/config.js')), 'only an old .html page can be deleted by a header');
});
test('privacy: the applied routing + RELEASED + bumps add nothing new; a new name, an email, a uid-like token or an OWNER_UIDS value is caught (line numbers only)', () => {
  const hub = oldHub(), b64 = R.pack((() => { const f = path.join(os.tmpdir(), 'p-' + Date.now()); fs.writeFileSync(f, makePatch(hub, ROUTING)); return f; })());
  R.applyRouting(b64, { cwd: hub.dir });
  fs.writeFileSync(path.join(hub.dir, 'app/config.js'), R.setReleased(fs.readFileSync(path.join(hub.dir, 'app/config.js'), 'utf8'), { add: ['todo', 'clock'] }));
  R.bumpTree('2026122251', hub.dir, ['index.html', 'apps/todo.html', 'gym/index.html']);
  hub.g('add', '-A', '--', 'app/config.js', 'sw.js', 'index.html', 'apps', 'gym');
  const ok = R.privacyStaged({ OWNER_UIDS: OWNERS }, hub.dir); assert.deepEqual(ok.problems, []); assert.ok(ok.lines >= 6);
  for (const [bad, why] of [['<p>Hello Quentin</p>', /word/], ['<a href="mailto:zelda@example.test">x</a>', /email/], ['<i data-x="' + 'Q'.repeat(28) + '"></i>', /uid-like/], ['<i data-x="' + UA + '"></i>', /OWNER_UIDS/]]) {
    hub.w('gym/index.html', fs.readFileSync(path.join(hub.dir, 'gym/index.html'), 'utf8') + bad + '\n'); hub.g('add', 'gym/index.html');
    const r = R.privacyStaged({ OWNER_UIDS: OWNERS }, hub.dir); assert.ok(r.problems.some((p) => p.file === 'gym/index.html' && why.test(p.why)), bad);
    assert.ok(!JSON.stringify(r).includes('Quentin') && !JSON.stringify(r).includes('zelda@'), 'the report never repeats the text');
    hub.g('checkout', 'HEAD', '--', 'gym/index.html'); R.bumpTree('2026122251', hub.dir, ['gym/index.html'], 0); hub.g('add', 'gym/index.html');
  }
  const name = R.addedByFile('diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -1,0 +5,2 @@\n+one\n+two\n'); assert.deepEqual(name.x, [[5, 'one'], [6, 'two']]);
});
test('privacy --base: a routing rollback may bring back the old files (their words were public before the release)', () => {
  const hub = oldHub(), before = hub.g('rev-parse', 'HEAD').trim(), b64 = Buffer.from(R.packText(makePatch(hub, ROUTING))).toString('base64');
  R.applyRouting(b64, { cwd: hub.dir }); hub.g('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'release', '-m', 'Release-Workflow: turn-on', '-m', 'Release-Routing: applied');
  hub.g('revert', '--no-commit', 'HEAD');
  assert.ok(R.privacyStaged({}, hub.dir).problems.length > 0, 'against HEAD the restored budget.html words look new');
  assert.deepEqual(R.privacyStaged({}, hub.dir, before).problems, [], 'against the commit before the release: nothing new');
});

// ---- live probe, live rules, preflight (fakes) ----
test('live probe: compares the live config, sw.js, Hub page and doors with this checkout', () => {
  const P = require('./live-probe'), exp = { released: ['clock', 'todo'], cache: 'fit-hub-v9', configV: '2026122251', routed: true };
  const live = { config: "var RELEASED = ['todo', 'clock'];", sw: "const CACHE_NAME = 'fit-hub-v9';", hub: '<script src="app/config.js?v=2026122251"></script><script src="app/old-routing.js?v=1">', doors: { todo: { status: 200, text: '<html data-door="todo">' } } };
  assert.ok(P.compare(exp, live).every((r) => r[0]));
  assert.equal(P.compare(exp, { ...live, config: "var RELEASED = ['todo'];" }).filter((r) => !r[0]).length, 1);
  assert.equal(P.compare(exp, { ...live, doors: { todo: { status: 404, text: '' } } }).filter((r) => !r[0]).length, 1);
  assert.equal(P.compare({ ...exp, routed: false }, live).filter((r) => !r[0]).length, 1, 'after a routing rollback the Hub must not load it');
  const e = P.expected(); assert.ok(Array.isArray(e.released) && /^fit-hub-v\d+$/.test(e.cache));
  for (const d of Object.keys(P.OLD_PAGE)) assert.ok(fs.existsSync(path.join(ROOT, P.OLD_PAGE[d])), P.OLD_PAGE[d]);
});
test('live rules: rollback file or this firestore.rules = go; anything else = stop; read through the Rules API', async () => {
  const L = require('./live-rules'), rb = fs.readFileSync(path.join(__dirname, 'rollback/firestore.rules'), 'utf8'), repo = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
  assert.equal(L.verdict({ text: rb.replace(/\n/g, '\n\n') }, rb, repo).ok, true); assert.equal(L.verdict({ text: repo }, rb, repo).ok, true);
  assert.equal(L.verdict({ text: 'service cloud.firestore { match /{d=**} { allow read, write: if true; } }' }, rb, repo).ok, false);
  const calls = [], fake = async (u) => { calls.push(u); return u.endsWith('/releases/cloud.firestore') ? { ok: true, status: 200, json: async () => ({ rulesetName: 'projects/p/rulesets/r1' }) } : { ok: true, status: 200, json: async () => ({ source: { files: [{ content: rb }] } }) }; };
  assert.equal((await L.liveRules('demo-p', 'tok', fake)).text, rb); assert.equal(calls.length, 2);
  assert.equal((await L.liveRules('demo-p', 'tok', async () => ({ ok: false, status: 404 }))).none, true);
});
test('preflight: permissions per step with the role to add; a permission Google does not know is asked one by one', async () => {
  const S = require('./sa-preflight'); assert.equal(S.needFor(['functions']).get('iam.serviceAccounts.actAs'), 'Service Account User');
  assert.equal(S.needFor(['backup']).get('datastore.databases.export'), 'Cloud Datastore Import Export Admin'); assert.equal(S.needFor([]).size, 0);
  const fake = async (u, o) => { const p = JSON.parse(o.body).permissions; if (p.length > 1) return { ok: false, status: 400 }; return p[0] === 'x.bad' ? { ok: false, status: 400 } : { ok: true, status: 200, json: async () => ({ permissions: p[0] === 'a.b' ? ['a.b'] : [] }) }; };
  const r = await S.test('p', 't', ['a.b', 'c.d', 'x.bad'], fake); assert.deepEqual([...r.granted], ['a.b']); assert.deepEqual(r.unknown, ['x.bad']);
});

// ---- the workflow file itself ----
function stepsOf(yml) {
  const lines = yml.split('\n'), out = []; let cur = null;
  for (let i = 0; i < lines.length; i++) {
    const m = /^ {6}- name: (.+)$/.exec(lines[i]) || /^ {6}- uses: (.+)$/.exec(lines[i]); if (m) { cur = { name: m[1], env: {}, run: null, if: null }; out.push(cur); continue; }
    if (!cur) continue;
    if (/^ {8}if: /.test(lines[i])) cur.if = lines[i].slice(12);
    if (/^ {8}run: \|$/.test(lines[i])) { const body = []; while (i + 1 < lines.length && (/^ {10}/.test(lines[i + 1]) || lines[i + 1] === '')) body.push(lines[++i].slice(10)); cur.run = body.join('\n'); }
    else if (/^ {8}run: /.test(lines[i])) cur.run = lines[i].slice(13);
    if (/^ {8}env:$/.test(lines[i])) while (/^ {10}[A-Z_]+: /.test(lines[i + 1] || '')) { const [k, ...v] = lines[++i].trim().split(': '); cur.env[k] = v.join(': '); }
  }
  return out;
}
test('workflow: manual only, both jobs behind the release environment, dry run by default, actions pinned, no input or secret inside a script', () => {
  assert.match(WF, /^on:\n {2}workflow_dispatch:/m); assert.ok(!/^\s+(push|pull_request|pull_request_target|schedule|workflow_run):/m.test(WF));
  assert.equal((WF.match(/^ {4}environment: release$/gm) || []).length, 2); assert.match(WF, /options: \[dry-run, apply\]\n\s+default: dry-run/);
  for (const u of WF.match(/uses: \S+/g)) assert.match(u, /@[0-9a-f]{40}$/, u);
  const steps = stepsOf(WF); assert.ok(steps.length > 20);
  for (const s of steps) if (s.run) assert.ok(!/\$\{\{/.test(s.run), 'expressions only in env:, never inside a script: ' + s.name);
  for (const s of steps) for (const [k, v] of Object.entries(s.env)) if (/secrets\./.test(v)) assert.ok(['OWNER_UIDS', 'HOUSEHOLD_PEOPLE', 'ROUTING_PATCH', 'HAS_KEY'].includes(k), s.name + ' ' + k);
  assert.ok(!/--force/.test(WF.replace(/functions:artifacts:setpolicy[^\n]*--force/g, '').replace(/never --force|no --force/g, '')), 'no --force except the image cleanup policy');
  assert.ok(!/git add -A(?! --)/.test(WF) && !/git add \.(\s|$)/.test(WF), 'only named paths are staged (the Google credentials file is never committed)');
  assert.ok(!/ROUTING_PATCH[^\n]*>/.test(WF) && !/echo "\$ROUTING_PATCH"/.test(WF), 'the patch is never written to a file or the log');
  const order = ['1 Backup', '2 Legacy owners list', '3 Rules and storage rules', '4 Indexes', '5 Functions', '6 Owner setup', '7 Data copy', '8 Turn on - routing, RELEASED, cache versions, checks', '9 Post-release checks (live site)'];
  const at = order.map((n) => steps.findIndex((s) => s.name === n)); assert.ok(at.every((x, i) => x > -1 && (i === 0 || x > at[i - 1])), 'steps 1-9 in order');
});

// every cloud step's own script, in a sandbox: stub firebase / gcloud, stub admin tools (node scripts that need Google), real release tools
function sandbox() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wf-')), bin = path.join(dir, 'bin'), log = path.join(dir, 'calls.log'); fs.mkdirSync(bin);
  const ix = fs.readFileSync(path.join(ROOT, 'firestore.indexes.json'), 'utf8');
  fs.writeFileSync(path.join(dir, 'indexes.json'), ix);
  const stub = (name, body) => { fs.writeFileSync(path.join(bin, name), '#!/usr/bin/env bash\necho "' + name + ' $*" >> "' + log + '"\n' + body + '\n'); fs.chmodSync(path.join(bin, name), 0o755); };
  stub('gcloud', `case "$*" in *"buckets describe"*) echo US;; *"databases describe"*) echo POINT_IN_TIME_RECOVERY_DISABLED;; *"secrets list"*) echo projects/1/secrets/ANTHROPIC_API_KEY;; *"print-access-token"*) echo tok;; esac`);
  stub('firebase', `case "$*" in *"firestore:indexes"*) cat "${dir}/indexes.json";; esac`);
  const realNode = process.execPath;
  // node: the admin tools only print what they would; everything else is the real node
  stub('node', `case "$*" in *migrate-app.js*) if [ -n "$STUB_NO_HOUSEHOLD" ]; then echo "error: no household for this account yet: run tools/release/owner-setup.js first"; exit 2; fi;; esac
case "$*" in *legacy-owners.js*|*owner-setup.js*|*migrate-app.js*|*live-rules.js*|*sa-preflight.js*) case "$*" in *--apply*|*--run*) echo "OWNER SETUP COMPLETE"; echo "VERIFY PASS";; *) echo "DRY RUN";; esac;; *) exec "${realNode}" "$@";; esac`);
  return { dir, bin, log, calls: () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '') };
}
function runStep(step, sb, env) {
  const summary = path.join(sb.dir, 'summary.md');
  const r = spawnSync('bash', ['-e', '-c', step.run], { cwd: ROOT, encoding: 'utf8', env: { PATH: sb.bin + ':' + process.env.PATH, HOME: os.tmpdir(), PROJECT: 'demo-release', RUNNER_TEMP: sb.dir, GITHUB_STEP_SUMMARY: summary, GITHUB_RUN_NUMBER: '7', ...env } });
  return { ...r, summary: fs.existsSync(summary) ? fs.readFileSync(summary, 'utf8') : '' };
}
const WRITES = /^(gcloud firestore export|gcloud firestore databases update|gcloud secrets create|firebase deploy(?!.*--dry-run)|firebase functions:artifacts|node .*(--apply|--run))/m;
for (const name of ['1 Backup', '2 Legacy owners list', '3 Rules and storage rules', '4 Indexes', '5 Functions', '6 Owner setup', '7 Data copy']) {
  test(`workflow step "${name}": the dry run calls no write; apply mode does the writes`, () => {
    const step = stepsOf(WF).find((s) => s.name === name); assert.ok(step && step.run, name);
    const env = { BUCKET: 'demo-bucket', OWNER_UIDS: OWNERS, HOUSEHOLD_PEOPLE: 'Jo', APPS: 'todo,clock', ZONE: 'UTC' };
    const dry = sandbox(), d = runStep(step, dry, { ...env, APPLY: 'false', COPY_NOW: 'false' });
    assert.equal(d.status, 0, d.stderr + d.stdout); assert.ok(!WRITES.test(dry.calls()), 'dry run wrote: ' + (dry.calls().match(WRITES) || [])[0]); assert.ok(d.summary.length > 0, 'it reports in the run summary');
    assert.ok(!d.stdout.includes(UA) && !d.summary.includes(UA), 'no uid in the log or summary');
    const wet = sandbox(), a = runStep(step, wet, { ...env, APPLY: 'true', COPY_NOW: 'true' });
    assert.equal(a.status, 0, a.stderr + a.stdout); assert.ok(WRITES.test(wet.calls()), 'apply mode should write');
  });
}
test('workflow step "4 Indexes": stops before any deploy when the project has an index the file lacks', () => {
  const step = stepsOf(WF).find((s) => s.name === '4 Indexes'), sb = sandbox(), file = JSON.parse(fs.readFileSync(path.join(sb.dir, 'indexes.json'), 'utf8'));
  file.indexes.push({ collectionGroup: 'zzz', queryScope: 'COLLECTION', fields: [{ fieldPath: 'a', order: 'ASCENDING' }, { fieldPath: 'b', order: 'ASCENDING' }] }); fs.writeFileSync(path.join(sb.dir, 'indexes.json'), JSON.stringify(file));
  const r = runStep(step, sb, { APPLY: 'true' }); assert.notEqual(r.status, 0); assert.ok(!/firebase deploy/.test(sb.calls())); assert.match(r.summary, /STOPPED/);
});
test('workflow step "5 Functions": missing secrets listed in the summary, created as off only on apply, never a failure', () => {
  const step = stepsOf(WF).find((s) => s.name === '5 Functions'), dry = sandbox(), d = runStep(step, dry, { APPLY: 'false' });
  assert.equal(d.status, 0); assert.match(d.summary, /Missing secrets/); assert.match(d.summary, /`PADDLE_API_KEY`/); assert.ok(!/ANTHROPIC_API_KEY`/.test(d.summary), 'an existing one is not listed');
  const wet = sandbox(); runStep(step, wet, { APPLY: 'true' }); assert.match(wet.calls(), /gcloud secrets create PADDLE_API_KEY --data-file=\S+off\.txt/);
});
test('workflow step "7 Data copy": clock needs the owners\' time zone; the copy runs only with COPY', () => {
  const step = stepsOf(WF).find((s) => s.name === '7 Data copy'), sb = sandbox();
  assert.notEqual(runStep(step, sb, { OWNER_UIDS: OWNERS, APPS: 'clock', ZONE: '', COPY_NOW: 'false' }).status, 0);
  const sb2 = sandbox(); runStep(step, sb2, { OWNER_UIDS: OWNERS, APPS: 'todo', ZONE: '', COPY_NOW: 'false' }); assert.ok(!/--run/.test(sb2.calls()) && /migrate-app\.js todo --admin/.test(sb2.calls()));
});
test('workflow step "7 Data copy": before the owner setup a dry run notes it and goes on; an apply run stops', () => {
  const step = stepsOf(WF).find((s) => s.name === '7 Data copy'), env = { OWNER_UIDS: OWNERS, APPS: 'todo', ZONE: '', STUB_NO_HOUSEHOLD: '1' };
  const d = runStep(step, sandbox(), { ...env, COPY_NOW: 'false' }); assert.equal(d.status, 0); assert.match(d.summary, /household does not exist yet/);
  assert.notEqual(runStep(step, sandbox(), { ...env, COPY_NOW: 'true' }).status, 0);
});
