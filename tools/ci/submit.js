#!/usr/bin/env node
// Send the current working tree to GitHub's machines for checks and wait for the results (tools/ci/README.md).
//   node tools/ci/submit.js --name grocery-ui --cmd "node tools/test/ui-check.js ..." [--cmd ...] [--minutes 15] [--preset rules] [--no-wait]
// Snapshot = HEAD + every tracked and untracked file that .gitignore allows (a temporary index; your git state is untouched).
// Results land on branch ci-results under results/<name>/<sha>/ (summary.txt, n.log, shots/) and are copied to /tmp/ci/<name>/.
const { execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const root = execFileSync('git', ['rev-parse', '--show-toplevel']).toString().trim();
const a = process.argv.slice(2), get = (k) => { const i = a.indexOf(k); return i < 0 ? null : a[i + 1]; };
const all = (k) => a.flatMap((x, i) => (x === k ? [a[i + 1]] : []));
const name = (get('--name') || 'check').replace(/[^a-z0-9-]/gi, '-').toLowerCase() + '-' + Date.now().toString(36);
const minutes = +(get('--minutes') || 15);
const PRESETS = {
  rules: [{ name: 'firestore + storage rules (emulator)', minutes: 20, run: 'cd test/rules && cp ../../firestore.rules ../../storage.rules . && printf \'{"firestore":{"rules":"firestore.rules"},"storage":{"rules":"storage.rules"},"emulators":{"firestore":{"host":"127.0.0.1","port":8080},"storage":{"host":"127.0.0.1","port":9199},"ui":{"enabled":false}}}\' > firebase.ci.json && firebase emulators:exec --config firebase.ci.json --only firestore,storage --project demo-hub "node --test --test-concurrency=1 *.test.js"' }],
  node: [{ name: 'all node tests', minutes: 20, run: 'node --test --test-concurrency=2 $(git ls-files "*.test.js" "*.test.mjs" | grep -v "^test/rules/" | grep -v "^functions/")' }, { name: 'functions tests', run: 'cd functions && npm test' }],
  build: [{ name: 'release build + budget', run: 'node tools/release/build.js' }],
  journeys: [{ name: 'journeys', minutes: 20, run: 'node tools/test/journeys.js' }],
};
const commands = [...(all('--preset').flatMap((p) => PRESETS[p] || [])), ...all('--cmd').map((run) => ({ run, minutes }))];
if (!commands.length) { console.error('nothing to run: give --cmd or --preset (' + Object.keys(PRESETS).join(', ') + ')'); process.exit(2); }
const git = (args, env) => execFileSync('git', args, { cwd: root, env: { ...process.env, ...env } }).toString().trim();
const idx = path.join(os.tmpdir(), 'ci-index-' + name);
fs.mkdirSync(path.join(root, '.ci'), { recursive: true });
fs.writeFileSync(path.join(root, '.ci', 'request.json'), JSON.stringify({ name, by: process.env.USER || 'builder', commands }, null, 1));
const env = { GIT_INDEX_FILE: idx };
git(['read-tree', 'HEAD'], env); git(['add', '-A'], env); git(['add', '-f', '.ci/request.json'], env);
const tree = git(['write-tree'], env);
const sha = git(['commit-tree', tree, '-p', 'HEAD', '-m', 'ci snapshot ' + name]);
fs.rmSync(idx, { force: true });
git(['push', '-q', 'origin', `${sha}:refs/heads/ci/${name}`]);
console.log(`sent ci/${name} @ ${sha.slice(0, 7)} (${commands.length} commands)`);
if (a.includes('--no-wait')) { console.log(`later: node tools/ci/fetch.js ${name} ${sha}`); process.exit(0); }
require('./fetch.js').wait(name, sha, (minutes * commands.length + 15) * 60000);
