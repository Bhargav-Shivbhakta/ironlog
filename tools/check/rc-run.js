// Runners that call existing tools: unit tests (node --test), the legacy tools/check scripts (with the baseline ratchet),
// ui-check on changed design pages, and the Firestore rules tests (emulator).
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const L = require('./lib'), G = require('./rc-git');
const C = require('./rc-config.json');
const withPw = { ...process.env, NODE_PATH: [process.env.NODE_PATH, safe(() => cp.execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim())].filter(Boolean).join(path.delimiter) };
function safe(f) { try { return f(); } catch (e) { return ''; } }
const tail = (s, n) => String(s || '').split('\n').filter(Boolean).slice(-n);

// Q-1: node --test on core, data, engines, features (and doors, native); the emulator test is left to the rules job.
function runUnitTests() {
  const files = L.listFiles(C.tests.include, C.tests.exclude);
  const r = cp.spawnSync('node', ['--test', '--test-reporter=tap', ...files], { cwd: L.ROOT, encoding: 'utf8', maxBuffer: 256e6 });
  const n = k => +((r.stdout.match(new RegExp('^# ' + k + ' (\\d+)', 'm')) || [])[1] || 0);
  const pass = n('pass'), fail = n('fail'), total = n('tests');
  const failing = [...r.stdout.matchAll(/^not ok \d+ - (.+)$/gm)].map(m => [m[1].slice(0, 100)]);
  const ok = r.status === 0 && total > 0 && fail === 0;
  return { id: 'Q-1', title: 'Unit tests (core, data, engines, features)', status: ok ? 'PASS' : 'FAIL',
    summary: `${pass} of ${total} tests pass, ${fail} fail, in ${files.length} files`, head: ['failing test'], rows: failing.slice(0, 20), count: fail || (ok ? 0 : 1) };
}

// Legacy checks (tools/check/*.js). A failing check that is not worse than tools/check/baseline.json is known debt (WARN).
const LEGACY = ['a2-line-cap', 'c1-duplicates', 'u2-tokens', 'u6-steppers', 'd2-firestore', 'k2-secrets', 'k5-unsafe', 'k6-pinned', 's1-size', 'o1-docs', 'r1-cache', 'i1-strings'];
const BROWSER = ['q3-js-errors', 'l3-resize', 'x1-contrast', 'x3-touch', 's4-reads'];
const STRICT = ['O-1', 'R-1', 'K-2', 'Q-3'];
async function runLegacy({ base, browser }) {
  const baseline = safe(() => JSON.parse(fs.readFileSync(path.join(__dirname, 'baseline.json'), 'utf8')));
  L.cfg.checks['R-1'].base = base;
  const out = [];
  for (const name of [...LEGACY, ...(browser ? BROWSER : [])]) {
    const mod = require('./' + name), t = Date.now();
    let r;
    try { r = await mod.run({ cfg: L.cfg, flags: L.flags, quick: true }); }
    catch (e) { r = { rule: mod.rule, title: mod.title, pass: false, total: 1, summary: 'crashed: ' + e.message.split('\n')[0], head: [], rows: [], notes: [] }; r.crashed = true; }
    const b = baseline && (baseline.results || []).find(x => x.rule === r.rule);
    let status = r.pass ? 'PASS' : 'FAIL', note = '';
    // same rule as all.js: a baseline measured on other files (the whole repo, mostly the live old Hub) is not compared with the new-app scope
    const other = b && L.SCOPED.includes(r.rule) && baseline.scope !== L.scopeId();
    if (other && !r.pass) note = ` [baseline was measured on another scope (${baseline.scope || 'whole repo'}): judged on the target]`;
    if (!r.pass && b && !other && !STRICT.includes(r.rule) && !r.crashed) {
      if (r.total <= b.total) { status = 'WARN'; note = ` [known debt: baseline ${b.total}]`; } else note = ` [baseline ${b.total}, WORSE]`;
    }
    out.push({ id: r.rule, title: r.title + ' (existing ' + name + ')', status, summary: r.summary + note, head: r.head, rows: r.rows, count: r.total, secs: Math.round((Date.now() - t) / 1000) });
  }
  return out;
}

// Optional: ui-check.js on the design pages this change touches.
function runUi({ changed }) {
  const pages = changed.map(c => c.file).filter(f => /^design\/(widgets\/)?[^/]+\.html$/.test(f) && L.exists(f));
  if (!pages.length) return { id: 'U-9', title: 'ui-check on changed design pages', status: 'PASS', summary: 'no design page changed', head: [], rows: [], count: 0 };
  if (!safe(() => cp.execSync('node -e "require(\'playwright\')"', { env: withPw, stdio: 'ignore' }) || 1)) return skip('U-9', 'ui-check on changed design pages', 'Playwright not installed');
  const rows = []; let bad = 0;
  for (const p of pages.slice(0, 12)) {
    const r = cp.spawnSync('node', ['tools/test/ui-check.js', p, '--widths', '390,1440', '--no-toast'], { cwd: L.ROOT, env: withPw, encoding: 'utf8', timeout: 150000 });
    if (r.status !== 0) { bad++; rows.push([p, tail(r.stdout || r.stderr, 1)[0] || 'failed']); }
  }
  return { id: 'U-9', title: 'ui-check on changed design pages', status: bad ? 'FAIL' : 'PASS', summary: `${pages.length} pages checked at 390 and 1440, ${bad} fail`, head: ['page', 'last line'], rows, count: bad };
}

const skip = (id, title, why) => ({ id, title, status: 'SKIP', summary: why, head: [], rows: [], count: 0 });

// K-1: static guard always; emulator tests when the emulator is available (or --emulator / CI forces them).
function runRules({ force }) {
  const rulesFile = fs.existsSync(path.join(L.ROOT, 'firestore.rules')) ? fs.readFileSync(path.join(L.ROOT, 'firestore.rules'), 'utf8') : null;
  if (rulesFile === null) return { id: 'K-1', title: 'Firestore rules', status: 'FAIL', summary: 'firestore.rules not found', head: [], rows: [], count: 1 };
  const open = [...rulesFile.matchAll(/allow\s+[^:;]*:\s*if\s+true\s*;/g)];
  if (open.length) return { id: 'K-1', title: 'Firestore rules', status: 'FAIL', summary: `${open.length} unconditional "if true" rule(s)`, head: [], rows: [], count: open.length };
  const dir = path.join(L.ROOT, 'test/rules'), bin = path.join(dir, 'node_modules/.bin/firebase');
  const jar = safe(() => fs.readdirSync(path.join(os.homedir(), '.cache/firebase/emulators')).find(f => /cloud-firestore-emulator.*\.jar$/.test(f)));
  const java = safe(() => cp.execSync('java -version', { stdio: 'ignore' }) || 1);
  const why = !fs.existsSync(bin) ? 'firebase-tools not installed (npm ci in test/rules)' : !java ? 'Java not installed' : !jar && !force ? 'emulator jar not downloaded here (blocked offline); it runs in the GitHub "firestore-rules" job' : '';
  const static_ok = 'static check passed (no "if true")';
  if (why && !force) return skip('K-1', 'Firestore rules tests (emulator)', `NOT RUN: ${why}; ${static_ok}`);
  if (why) return { id: 'K-1', title: 'Firestore rules tests (emulator)', status: 'FAIL', summary: 'emulator required but unavailable: ' + why, head: [], rows: [], count: 1 };
  // Run in place, with test/rules/firebase.json (Firestore + Storage emulators, ../../firestore.rules and ../../storage.rules). The tests read
  // files by path from their own folder (../../firestore.rules, ../../storage.rules, ../../tools/release/*, ../migration/*, ../../app/*):
  // a copy in a temp folder broke every one of those, and storage.test.js needs the Storage emulator (2026-12-22: the job died before any test).
  // The emulator only reads rules inside its project folder, so both rules files are copied next to the tests under temporary names (with
  // a temporary config) and always removed afterwards, as the CI "rules" preset does.
  const tests = fs.readdirSync(dir).filter(f => /\.test\.js$/.test(f)).sort();
  const tmpFiles = { '.k1-firestore.rules': 'firestore.rules', '.k1-storage.rules': 'storage.rules' }, cfgFile = '.k1-firebase.json';
  let r;
  try {
    for (const [to, from] of Object.entries(tmpFiles)) fs.copyFileSync(path.join(L.ROOT, from), path.join(dir, to));
    fs.writeFileSync(path.join(dir, cfgFile), JSON.stringify({ firestore: { rules: '.k1-firestore.rules' }, storage: { rules: '.k1-storage.rules' }, emulators: { firestore: { host: '127.0.0.1', port: 8080 }, storage: { host: '127.0.0.1', port: 9199 }, ui: { enabled: false } } }));
    r = cp.spawnSync(bin, ['emulators:exec', '--config', cfgFile, '--only', 'firestore,storage', '--project', 'demo-hub', `node --test --test-concurrency=1 ${tests.join(' ')}`], { cwd: dir, encoding: 'utf8', timeout: 400000, maxBuffer: 64e6 });
  } finally { for (const f of [...Object.keys(tmpFiles), cfgFile]) fs.rmSync(path.join(dir, f), { force: true }); }
  const out = (r.stdout || '') + (r.stderr || ''), n = k => +((out.match(new RegExp('^\\s*(?:ℹ|#) ' + k + ' (\\d+)', 'm')) || [])[1] || 0);   // spec reporter (ℹ, a terminal) or TAP (#, CI)
  return { id: 'K-1', title: 'Firestore rules tests (emulator)', status: r.status === 0 && n('pass') > 0 ? 'PASS' : 'FAIL', summary: `${n('pass')} pass, ${n('fail')} fail`, head: ['output'], rows: tail(out, 6).map(x => [x.slice(0, 120)]), count: n('fail') || (r.status ? 1 : 0) };
}
module.exports = { runUnitTests, runLegacy, runUi, runRules, skip };
