#!/usr/bin/env node
// Send the current working tree to GitHub's machines for checks and wait for the results (tools/ci/README.md).
//   node tools/ci/submit.js [--laptop] --name grocery-ui --cmd "node tools/test/ui-check.js ..." [--cmd ...] [--minutes 15] [--preset rules] [--no-wait]
// Snapshot = HEAD + tracked changes + untracked files under code folders, scanned for private terms and keys first (a temporary index; your git state is untouched).
// Results land on branch ci-results under results/<name>/<sha>/ (summary.txt, n.log, shots/) and are copied to /tmp/ci/<name>/.
const { execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const root = execFileSync('git', ['rev-parse', '--show-toplevel']).toString().trim();
const a = process.argv.slice(2), get = (k) => { const i = a.indexOf(k); return i < 0 ? null : a[i + 1]; };
const all = (k) => a.flatMap((x, i) => (x === k ? [a[i + 1]] : []));
const name = (a.includes('--laptop') ? 'laptop-' : '') + (get('--name') || 'check').replace(/[^a-z0-9-]/gi, '-').toLowerCase() + '-' + Date.now().toString(36);
const minutes = +(get('--minutes') || 15);
const PRESETS = {
  rules: [{ name: 'firestore + storage rules (emulator)', minutes: 20, run: 'cd test/rules && cp ../../firestore.rules ../../storage.rules . && printf \'{"firestore":{"rules":"firestore.rules"},"storage":{"rules":"storage.rules"},"emulators":{"firestore":{"host":"127.0.0.1","port":8080},"storage":{"host":"127.0.0.1","port":9199},"ui":{"enabled":false}}}\' > firebase.ci.json && firebase emulators:exec --config firebase.ci.json --only firestore,storage --project demo-hub "node --test --test-concurrency=1 *.test.js"' }],
  node: [{ name: 'all node tests', minutes: 20, run: 'node --test --test-concurrency=2 $(git ls-files "*.test.js" "*.test.mjs" | grep -v "^test/rules/" | grep -v "^functions/" | grep -v "^tools/mutation/")' }, { name: 'functions tests', run: 'cd functions && npm test' }],
  build: [{ name: 'release build + budget', run: 'node tools/release/build.js' }],
  journeys: [{ name: 'journeys', minutes: 20, run: 'node tools/test/journeys.js' }],
};
const commands = [...(all('--preset').flatMap((p) => PRESETS[p] || [])), ...all('--cmd').map((run) => ({ run, minutes }))];
if (!commands.length) { console.error('nothing to run: give --cmd or --preset (' + Object.keys(PRESETS).join(', ') + ')'); process.exit(2); }
const git = (args, env) => execFileSync('git', args, { cwd: root, env: { ...process.env, ...env } }).toString().trim();
const idx = path.join(os.tmpdir(), 'ci-index-' + name);
const env = { GIT_INDEX_FILE: idx };
git(['read-tree', 'HEAD'], env);
// Security (review 2026-12-18 M6): the snapshot is public. Take tracked changes, plus untracked files only under code
// folders, and refuse to send if any file holds a private term (tools/check/private-terms.local.txt) or a key-like string.
// Fails CLOSED (launch audit B10): with no terms file, or an empty one, nothing is sent (tools/ci/terms.js; how to make it: README.md).
const CODE = ['admin/', 'app/', 'core/', 'data/', 'design/', 'docs/', 'doors/', 'engines/', 'features/', 'functions/', 'helper/', 'native/', 'reference/', 'site/', 'skin/', 'src/', 'test/', 'tools/', 'vendor/'];
git(['add', '-u'], env);
const untracked = git(['ls-files', '--others', '--exclude-standard'], env).split('\n').filter((f) => f && CODE.some((d) => f.startsWith(d)) && !/\.(patch|env|pem|key|p12)$/i.test(f));
for (let i = 0; i < untracked.length; i += 200) git(['add', '--', ...untracked.slice(i, i + 200)], env);
// the request goes straight into this snapshot's own index (no shared file: parallel submits never mix)
const reqBlob = execFileSync('git', ['hash-object', '-w', '--stdin'], { cwd: root, input: JSON.stringify({ name, by: process.env.USER || 'builder', commands }, null, 1) }).toString().trim();
git(['update-index', '--add', '--cacheinfo', `100644,${reqBlob},.ci/request.json`], env);
const changed = git(['diff', '--cached', '--name-only', 'HEAD'], env).split('\n').filter(Boolean);
const T = require('./terms');
// the terms file of this checkout, or PRIVATE_TERMS_FILE (a worktree has no copy of the git-ignored file)
const termsFile = process.env.PRIVATE_TERMS_FILE || path.join(root, 'tools/check/private-terms.local.txt');
const loaded = T.load(termsFile);
if (!loaded.ok) { fs.rmSync(idx, { force: true }); console.error(loaded.why); process.exit(3); }
const terms = loaded.terms, allowed = new RegExp(require('../check/rc-config.json').privacy.surnameAllowedContext);
const KEYLIKE = /(sk-ant-[A-Za-z0-9_-]{20,}|sk-[A-Za-z0-9]{32,}|AIza[0-9A-Za-z_-]{35}|-----BEGIN [A-Z ]*PRIVATE KEY-----|ghp_[A-Za-z0-9]{30,})/;
const bad = [];
for (const f of changed) { let t; try { t = fs.readFileSync(path.join(root, f), 'utf8'); } catch { continue; } if (KEYLIKE.test(t) || T.hit(t, terms, allowed)) bad.push(f); }
if (bad.length) { fs.rmSync(idx, { force: true }); console.error('not sent: private term or key-like text in ' + bad.join(', ')); process.exit(3); }
const tree = git(['write-tree'], env);
const sha = git(['commit-tree', tree, '-p', 'HEAD', '-m', 'ci snapshot ' + name]);
fs.rmSync(idx, { force: true });
git(['push', '-q', 'origin', `${sha}:refs/heads/ci/${name}`]);
console.log(`sent ci/${name} @ ${sha.slice(0, 7)} (${commands.length} commands)`);
if (a.includes('--no-wait')) { console.log(`later: node tools/ci/fetch.js ${name} ${sha}`); process.exit(0); }
require('./fetch.js').wait(name, sha, (minutes * commands.length + 15) * 60000);
