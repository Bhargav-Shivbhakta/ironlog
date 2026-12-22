#!/usr/bin/env node
'use strict';
// The release workflow's own logic (.github/workflows/release.yml, docs/RELEASE-BROWSER.md), kept here so it is tested
// (tools/release/release-ops.test.js) and the workflow stays a thin list of steps. Prints counts, step names and file names only:
// the repo and its Actions logs are PUBLIC, so never a uid, a name, an email or a line of the held routing patch.
//   node tools/release/release-ops.js plan                 steps/apps/mode from env (STEPS, APPS, MODE, CONFIRM) -> $GITHUB_OUTPUT
//   node tools/release/release-ops.js mask                 ::add-mask:: for every value in OWNER_UIDS and HOUSEHOLD_PEOPLE
//   node tools/release/release-ops.js owner <owner|partner> prints that uid (for a shell variable; masked by `mask` first)
//   node tools/release/release-ops.js indexes <live.json>  exit 1 if the project has an index or field override firestore.indexes.json lacks
//   node tools/release/release-ops.js released --add|--remove <door,...>|--clear        edit RELEASED in app/config.js
//   node tools/release/release-ops.js bump <stamp>         CACHE_NAME +1 in /sw.js, ?v=<stamp> for app/config.js, old-routing.js, old-writes.js
//   node tools/release/release-ops.js routing [--check]    apply the held patch from env ROUTING_PATCH (base64, gzip allowed) via stdin
//   node tools/release/release-ops.js pack <patch-file>    (lead, on the workspace) the ROUTING_PATCH value: base64(gzip(patch)) to stdout
//   node tools/release/release-ops.js privacy [--base <rev>] the staged diff adds nothing personal beyond what the old live files hold
//   node tools/release/release-ops.js cache-number         the number in /sw.js CACHE_NAME
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..');

const STEPS = ['backup', 'legacy-owners', 'rules', 'indexes', 'functions', 'owner-setup', 'copy', 'turn-on', 'checks'];
const DOORS = ['today', 'training', 'diet', 'todo', 'schedule', 'grocery', 'budget', 'skin', 'chores', 'pledge', 'water', 'clock'];
const RELEASE1 = ['clock', 'pledge', 'chores', 'budget', 'schedule', 'todo', 'water', 'skin', 'diet'];
// the Today door shows Today, Calendar and Notes: all three are copied before it is listed (docs/RELEASE.md B)
const TODAY_NEEDS = ['today', 'calendar', 'notes'];

const list = (s) => String(s || '').split(/[\s,]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);

// ---- inputs -> which steps run, which apps, which doors ----
// rollback: only the apps -> doors part (taking the Today door out alone is fine)
const CLOUD = ['backup', 'legacy-owners', 'rules', 'indexes', 'functions', 'owner-setup', 'copy'];
function plan({ steps, apps, mode, confirm, rollback = false }, appTable = require('./apps').APPS) {
  const errors = [];
  let st = list(steps); if (st.includes('all')) st = STEPS.slice();
  for (const s of st) if (!STEPS.includes(s)) errors.push('unknown step "' + s + '" (steps: all, ' + STEPS.join(', ') + ')');
  let ap = list(apps); if (ap.includes('release1')) ap = [...new Set([...ap.filter((a) => a !== 'release1'), ...RELEASE1])];
  for (const a of ap) if (!appTable[a]) errors.push('unknown app "' + a + '" (apps: release1, ' + Object.keys(appTable).join(', ') + ')');
  if (!['dry-run', 'apply'].includes(mode)) errors.push('mode must be dry-run or apply');
  const needApps = st.some((s) => ['copy', 'turn-on', 'checks'].includes(s));
  if ((needApps || rollback) && !ap.length) errors.push((rollback ? 'a rollback' : 'the copy, turn-on and checks steps') + ' need(s) at least one app');
  const doors = [...new Set(ap.filter((a) => appTable[a]).map((a) => appTable[a].door))].filter((d) => DOORS.includes(d));
  if (!rollback && doors.includes('today') && !TODAY_NEEDS.every((a) => ap.includes(a))) errors.push('the Today door needs today, calendar and notes copied together (docs/RELEASE.md B)');
  const copyNow = mode === 'apply' && confirm === 'COPY';
  if (mode === 'apply' && st.includes('turn-on') && st.includes('copy') && !copyNow) errors.push('turn-on after a copy dry run: type COPY in "confirm", or run turn-on without the copy step (it then verifies the earlier copy first)');
  const chosen = STEPS.filter((s) => st.includes(s));
  // turning on without copying in the same run: every app is verified again first (read only), which needs the cloud sign-in
  const verifyGate = mode === 'apply' && chosen.includes('turn-on') && !chosen.includes('copy');
  const cloudSteps = chosen.filter((s) => CLOUD.includes(s)).concat(verifyGate ? ['copy'] : []);
  return { errors, steps: chosen, apps: ap, doors, apply: mode === 'apply', copyNow, verifyGate, cloud: cloudSteps.length > 0, cloudSteps };
}

// ---- OWNER_UIDS = "<old-name>=<uid>,<partner-name>=<uid>" (the old login first); HOUSEHOLD_PEOPLE = "Name,Name" ----
const UID = /^[A-Za-z0-9]{20,128}$/;
function owners(raw) {
  const pairs = String(raw || '').split(',').map((x) => x.trim()).filter(Boolean).map((kv) => kv.split('=').map((y) => y.trim()));
  if (pairs.length !== 2 || pairs.some((p) => p.length !== 2 || !/^[a-z][a-z0-9 _-]{0,40}$/i.test(p[0]) || !UID.test(p[1])))
    throw new Error('OWNER_UIDS must be "<old-profile-name>=<uid>,<partner-profile-name>=<uid>" (the old login first; uids from Authentication > Users)');
  if (pairs[0][1] === pairs[1][1]) throw new Error('OWNER_UIDS: the two uids must differ');
  return { people: pairs.map((p) => p[0].toLowerCase() + '=' + p[1]).join(','), owner: pairs[0][1], partner: pairs[1][1], names: pairs.map((p) => p[0]) };
}
function maskLines(env) {
  const out = [];
  if (env.OWNER_UIDS) { const o = owners(env.OWNER_UIDS); out.push(o.owner, o.partner, ...o.names, ...o.names.map((n) => n.toLowerCase())); }
  for (const n of String(env.HOUSEHOLD_PEOPLE || '').split(',').map((x) => x.trim()).filter(Boolean)) out.push(n);
  return [...new Set(out)].map((v) => '::add-mask::' + v);
}

// ---- indexes: what the CLI would offer to delete (live minus file; same matching idea as firebase-tools: group, scope, fields) ----
function indexKey(ix) {
  const fields = (ix.fields || []).filter((f) => f.fieldPath !== '__name__').map((f) => f.fieldPath + ':' + (f.order || f.arrayConfig || (f.vectorConfig ? 'vector' + JSON.stringify(f.vectorConfig) : '')));
  return [ix.collectionGroup, ix.queryScope || 'COLLECTION', ...fields].join('|');
}
const overrideKey = (o) => o.collectionGroup + '|' + o.fieldPath;
function indexesToDelete(live, file) {
  const want = new Set((file.indexes || []).map(indexKey)), wantO = new Set((file.fieldOverrides || []).map(overrideKey));
  return { indexes: (live.indexes || []).filter((i) => !want.has(indexKey(i))).length, fieldOverrides: (live.fieldOverrides || []).filter((o) => !wantO.has(overrideKey(o))).length };
}

// ---- app/config.js RELEASED ----
const RELEASED_RE = /var RELEASED = \[([^\]]*)\];/;
function releasedOf(src) { const m = RELEASED_RE.exec(src); if (!m) throw new Error('RELEASED line not found in app/config.js'); return list(m[1].replace(/['"]/g, '')); }
function setReleased(src, { add = [], remove = [], clear = false }) {
  for (const d of [...add, ...remove]) if (!DOORS.includes(d)) throw new Error('unknown door id ' + d);
  let cur = clear ? [] : releasedOf(src).filter((d) => !remove.includes(d));
  for (const d of add) if (!cur.includes(d)) cur.push(d);
  return src.replace(RELEASED_RE, 'var RELEASED = [' + cur.map((d) => "'" + d + "'").join(', ') + '];');
}

// ---- cache versions: /sw.js CACHE_NAME 'fit-hub-vN' -> N+1; ?v= of the three release scripts in every old page that loads them ----
const OLD_PAGES = () => ['index.html', 'gym/index.html', ...fs.readdirSync(path.join(ROOT, 'apps')).filter((f) => f.endsWith('.html')).map((f) => 'apps/' + f)];
const BUMPED = ['app/config.js', 'app/old-routing.js', 'app/old-writes.js'];
const cacheNumber = (src) => { const m = /const CACHE_NAME = '([a-z-]+-v)(\d+)';/.exec(src); if (!m) throw new Error('CACHE_NAME not found in sw.js'); return { m, n: Number(m[2]) }; };
// above: never reuse a number a phone may already hold (a rollback that reverted sw.js moves on past the highest one published)
function bumpSw(src, above = 0) {
  const { m, n } = cacheNumber(src);
  return src.replace(m[0], `const CACHE_NAME = '${m[1]}${Math.max(n, above) + 1}';`);
}
function bumpPage(src, stamp) {
  if (!/^[0-9a-z]{4,24}$/.test(stamp)) throw new Error('bad stamp');
  let n = 0; const out = src.replace(/((?:\.\.\/)?app\/(?:config|old-routing|old-writes)\.js)\?v=[0-9A-Za-z._-]+/g, (all, f) => { n++; return f + '?v=' + stamp; });
  return { out, n };
}
function bumpTree(stamp, root = ROOT, pages = OLD_PAGES(), above = 0) {
  const sw = path.join(root, 'sw.js'); fs.writeFileSync(sw, bumpSw(fs.readFileSync(sw, 'utf8'), above));
  let files = 0, refs = 0;
  for (const f of pages) { const p = path.join(root, f); if (!fs.existsSync(p)) continue; const r = bumpPage(fs.readFileSync(p, 'utf8'), stamp); if (r.n) { fs.writeFileSync(p, r.out); files++; refs += r.n; } }
  return { files, refs };
}

// ---- the held routing patch: a secret, applied from memory through git's stdin, never written as a file ----
function decodePatch(b64) {
  const raw = Buffer.from(String(b64 || '').replace(/\s+/g, ''), 'base64'); if (!raw.length) throw new Error('ROUTING_PATCH is empty: add it as a secret of the "release" environment');
  const text = raw[0] === 0x1f && raw[1] === 0x8b ? zlib.gunzipSync(raw).toString('utf8') : raw.toString('utf8');
  if (!/^diff --git /m.test(text)) throw new Error('ROUTING_PATCH is not a git patch (base64 of the patch, or of its gzip)');
  return text;
}
const touchedOf = (patch) => [...patch.matchAll(/^diff --git a\/(\S+) b\/(\S+)$/gm)].map((m) => m[1]);
const alreadyRouted = (root = ROOT) => /app\/old-routing\.js/.test(fs.readFileSync(path.join(root, 'index.html'), 'utf8'));
function git(args, opts = {}) { return execFileSync('git', args, { cwd: opts.cwd || ROOT, input: opts.input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }); }
// A deleted file's whole old text makes the patch too big for a secret (48 KB): `pack` replaces each deletion with a header line
// "Delete: <path> <blob id>" before the first diff (git apply skips text before it), and the runner checks the blob id and runs git rm.
const DELETE_RE = /^Delete: ([A-Za-z0-9_][A-Za-z0-9_./-]*\.html) ([0-9a-f]{7,40})$/gm;
function applyRouting(b64, { check = false, cwd = ROOT } = {}) {
  if (alreadyRouted(cwd)) return { skipped: true, files: 0, deletes: 0 };        // a later release: the Hub is wired already
  const patch = decodePatch(b64), files = touchedOf(patch), deletes = [...patch.matchAll(DELETE_RE)].map((m) => [m[1], m[2]]);
  for (const [f, blob] of deletes) {
    let have = ''; try { have = git(['rev-parse', 'HEAD:' + f], { cwd }).trim(); } catch (e) { /* not tracked */ }
    if (f.includes('..') || f.startsWith('app/') || !have.startsWith(blob)) throw new Error('the held routing patch deletes a file that is not as expected (' + f + '): it must be rebuilt by the lead; nothing changed');
  }
  try { git(['apply', '--check', '-'], { input: patch, cwd }); } catch (e) { throw new Error('the held routing patch does not fit this main (git apply --check failed): it must be rebuilt by the lead; nothing changed'); }
  if (!check) { git(['apply', '--index', '-'], { input: patch, cwd }); for (const [f] of deletes) git(['rm', '-q', '--', f], { cwd }); }
  return { skipped: false, files: files.length + deletes.length, deletes: deletes.length + (patch.match(/^deleted file mode/gm) || []).length };
}
function packText(text) {
  const parts = text.split(/(?=^diff --git )/m), head = [], keep = [];
  for (const part of parts) {
    const m = /^diff --git a\/(\S+) b\/\S+\ndeleted file mode \d+\nindex ([0-9a-f]+)\.\.0+\n/.exec(part);
    if (m) head.push('Delete: ' + m[1] + ' ' + m[2]); else if (/^diff --git /.test(part)) keep.push(part);
  }
  return (head.length ? head.join('\n') + '\n' : '') + keep.join('');
}
function pack(file) {
  const b64 = zlib.gzipSync(packText(fs.readFileSync(file, 'utf8')), { level: 9 }).toString('base64');
  if (b64.length > 48000) throw new Error('packed patch is ' + b64.length + ' characters: over the 48 KB secret limit');
  return b64;
}

// ---- privacy: every word the staged change ADDS must already be in the old live files (or the files it links), and it adds no
//      email, no uid-like token, no key, and none of the OWNER_UIDS values. Reports file and line counts only, never the text. ----
const WORD = /[A-Za-z][A-Za-z_-]{2,}/g;                                    // letters only: version numbers and stamps are not words
const HARD = [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/, /\b[A-Za-z0-9]{28}\b/, /AIza[0-9A-Za-z_-]{35}|-----BEGIN [A-Z ]*PRIVATE KEY-----|sk-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{30,}/];
function addedByFile(diff) {
  const out = {}; let file = null, line = 0;
  for (const l of diff.split('\n')) {
    let m;
    if ((m = /^\+\+\+ (?:b\/(.+)|\/dev\/null)$/.exec(l))) { file = m[1] || null; continue; }
    if (/^--- /.test(l)) continue;
    if ((m = /^@@ -\d+(?:,\d+)? \+(\d+)/.exec(l))) { line = Number(m[1]); continue; }
    if (!file) continue;
    if (l.startsWith('+')) { (out[file] = out[file] || []).push([line, l.slice(1)]); line++; } else if (!l.startsWith('-')) line++;
  }
  return out;
}
function privacy(diff, baseText, secrets = []) {
  const known = new Set((baseText.match(WORD) || []).map((w) => w.toLowerCase())), problems = [];
  const added = addedByFile(diff);
  for (const [file, lines] of Object.entries(added)) for (const [n, text] of lines) {
    const newWords = (text.match(WORD) || []).filter((w) => !known.has(w.toLowerCase()));
    if (newWords.length) problems.push({ file, line: n, why: newWords.length + ' word(s) the old files do not contain' });
    if (HARD.some((re) => re.test(text) && !(text.match(re) || []).every((x) => baseText.includes(x)))) problems.push({ file, line: n, why: 'an email, uid-like token or key' });
    if (secrets.some((s) => s && text.includes(s))) problems.push({ file, line: n, why: 'a value of OWNER_UIDS' });
  }
  return { files: Object.keys(added).length, lines: Object.values(added).reduce((a, l) => a + l.length, 0), problems };
}
// base: the commit whose versions of the touched files count as "already public" (HEAD for a release; for a routing rollback the commit
// before the release, whose old files the revert brings back)
function privacyStaged(env = process.env, cwd = ROOT, baseRev = 'HEAD') {
  const diff = git(['diff', '--cached', '--unified=0', '--no-color', 'HEAD'], { cwd });
  const files = [...new Set([...diff.matchAll(/^diff --git a\/(\S+) b\//gm)].map((m) => m[1]))];
  const linked = [...new Set([...diff.matchAll(/(?:\.\.\/|\.\/)?((?:app|assets|apps|gym)\/[A-Za-z0-9_./-]+\.(?:js|css|html|json|webmanifest))/g)].map((m) => m[1]))];
  let base = files.concat(linked).join('\n') + '\n';
  for (const f of [...files, ...linked]) { try { base += git(['show', baseRev + ':' + f], { cwd }) + '\n'; } catch (e) { /* a file that is new in this change: its own words are not "already public" */ } }
  const secrets = []; if (env.OWNER_UIDS) { const o = owners(env.OWNER_UIDS); secrets.push(o.owner, o.partner); }
  return privacy(diff, base, secrets);
}

// ---- CLI ----
function main(argv, env = process.env) {
  const [cmd, ...rest] = argv, out = (s) => process.stdout.write(s + '\n');
  if (cmd === 'plan') {
    const p = plan({ steps: rest.includes('--rollback') ? '' : env.STEPS, apps: env.APPS, mode: env.MODE, confirm: env.CONFIRM, rollback: rest.includes('--rollback') });
    if (p.errors.length) { p.errors.forEach((e) => out('::error::' + e)); return 1; }
    const o = [...STEPS.map((s) => 'do_' + s.replace(/-/g, '_') + '=' + p.steps.includes(s)), 'apps=' + p.apps.join(','), 'doors=' + p.doors.join(','), 'apply=' + p.apply, 'copy_now=' + p.copyNow, 'verify_gate=' + p.verifyGate, 'cloud=' + p.cloud, 'cloud_steps=' + p.cloudSteps.join(',')];
    if (env.GITHUB_OUTPUT) fs.appendFileSync(env.GITHUB_OUTPUT, o.join('\n') + '\n'); else o.forEach(out);
    out(`plan: ${p.apply ? 'APPLY' : 'DRY RUN'}; steps ${p.steps.join(', ') || 'none'}; apps ${p.apps.join(', ') || 'none'}; doors ${p.doors.join(', ') || 'none'}` + (p.apply && p.steps.includes('copy') && !p.copyNow ? '; copy: dry run only (type COPY in "confirm" to copy)' : ''));
    return 0;
  }
  if (cmd === 'mask') { maskLines(env).forEach(out); return 0; }
  if (cmd === 'owner') { const o = owners(env.OWNER_UIDS); if (!['owner', 'partner', 'people'].includes(rest[0])) throw new Error('owner <owner|partner|people>'); out(o[rest[0]]); return 0; }
  if (cmd === 'indexes') {
    const t = fs.readFileSync(rest[0], 'utf8'), live = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));     // the CLI may print a line before the JSON
    const file = JSON.parse(fs.readFileSync(path.join(ROOT, 'firestore.indexes.json'), 'utf8'));
    const d = indexesToDelete(live, file);
    out(`live: ${(live.indexes || []).length} indexes, ${(live.fieldOverrides || []).length} field overrides; the CLI would offer to delete ${d.indexes} index(es) and ${d.fieldOverrides} field override(s)`);
    return d.indexes || d.fieldOverrides ? 1 : 0;
  }
  if (cmd === 'released') {
    const f = path.join(ROOT, 'app/config.js'), src = fs.readFileSync(f, 'utf8'), o = { add: [], remove: [], clear: false };
    for (let i = 0; i < rest.length; i++) { if (rest[i] === '--add') o.add = list(rest[++i]); else if (rest[i] === '--remove') o.remove = list(rest[++i]); else if (rest[i] === '--clear') o.clear = true; else throw new Error('unknown option ' + rest[i]); }
    const next = setReleased(src, o); fs.writeFileSync(f, next); out('RELEASED = ' + releasedOf(next).join(', ')); return 0;
  }
  if (cmd === 'bump') { const i = rest.indexOf('--above'), r = bumpTree(rest[0], ROOT, OLD_PAGES(), i > -1 ? Number(rest[i + 1]) : 0); out(`bumped CACHE_NAME and ${r.refs} ?v= reference(s) in ${r.files} page(s)`); return 0; }
  if (cmd === 'routing') {
    const r = applyRouting(env.ROUTING_PATCH, { check: rest.includes('--check') });
    out(r.skipped ? 'routing: the old Hub already loads app/old-routing.js (applied in an earlier release): skipped' : `routing: the held patch ${rest.includes('--check') ? 'fits' : 'is applied'} (${r.files} files, ${r.deletes} deleted)`);
    if (env.GITHUB_OUTPUT && !rest.includes('--check')) fs.appendFileSync(env.GITHUB_OUTPUT, 'routing_applied=' + !r.skipped + '\n');
    return 0;
  }
  if (cmd === 'pack') { out(pack(rest[0])); return 0; }
  if (cmd === 'cache-number') { out(String(cacheNumber(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8')).n)); return 0; }
  if (cmd === 'privacy') {
    const i = rest.indexOf('--base'), r = privacyStaged(env, ROOT, i > -1 ? rest[i + 1] : 'HEAD');
    out(`privacy: ${r.lines} added line(s) in ${r.files} file(s); ${r.problems.length} problem(s)`);
    for (const p of r.problems) out(`  ${p.file} line ${p.line}: ${p.why}`);
    return r.problems.length ? 1 : 0;
  }
  throw new Error('commands: plan, mask, owner, indexes, released, bump, routing, pack, privacy');
}
if (require.main === module) { try { process.exit(main(process.argv.slice(2))); } catch (e) { console.error('error: ' + e.message); process.exit(2); } }
module.exports = { cacheNumber, plan, owners, maskLines, indexesToDelete, indexKey, releasedOf, setReleased, bumpSw, bumpPage, bumpTree, decodePatch, applyRouting, alreadyRouted, pack, packText, privacy, addedByFile, privacyStaged, main, STEPS, DOORS, RELEASE1 };
