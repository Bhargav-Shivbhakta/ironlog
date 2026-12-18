// Wait for (or read) the results of a remote check: node tools/ci/fetch.js <name> <sha>
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const root = execFileSync('git', ['rev-parse', '--show-toplevel']).toString().trim();
const git = (args) => execFileSync('git', args, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
function read(name, sha) {
  try { git(['fetch', '-q', 'origin', 'ci-results']); } catch { return null; }
  const base = `results/${name}/${sha}`;
  let summary; try { summary = git(['show', `FETCH_HEAD:${base}/summary.txt`]); } catch { return null; }
  const dest = path.join('/tmp/ci', name); fs.mkdirSync(dest, { recursive: true });
  for (const f of git(['ls-tree', '-r', '--name-only', 'FETCH_HEAD', base + '/']).split('\n').filter(Boolean)) {
    const out = path.join(dest, path.relative(base, f)); fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, execFileSync('git', ['show', `FETCH_HEAD:${f}`], { cwd: root }));
  }
  return { summary, dest };
}
function wait(name, sha, limitMs) {
  const t0 = Date.now();
  const tick = () => {
    const r = read(name, sha);
    if (r) { console.log(r.summary + `\nlogs and shots: ${r.dest}/`); return; }
    if (Date.now() - t0 > limitMs) { console.log(`no result yet after ${Math.round(limitMs / 60000)} min; later: node tools/ci/fetch.js ${name} ${sha}`); return; }
    setTimeout(tick, 30000);
  };
  tick();
}
module.exports = { wait, read };
if (require.main === module) { const [n, s] = process.argv.slice(2); const r = read(n, s); console.log(r ? r.summary + `\nlogs and shots: ${r.dest}/` : 'not ready yet'); }
