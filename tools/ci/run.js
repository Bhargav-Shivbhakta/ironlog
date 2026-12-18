// Runs the commands of a CI request (see tools/ci/README.md) one after another, each with its own time limit,
// and writes out/summary.txt (one line per command: PASS/FAIL, seconds, name) and out/<n>.log (last 4000 lines; failing lines also in the summary).
// Screenshots a command writes under out/shots/ are kept. Always exits 0: the results are the product.
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const [reqFile, outDir] = process.argv.slice(2);
fs.mkdirSync(path.join(outDir, 'shots'), { recursive: true });
const req = JSON.parse(fs.readFileSync(reqFile, 'utf8'));
const lines = [`request: ${req.name || '?'} by ${req.by || '?'}`];
(req.commands || []).forEach((c, i) => {
  const cmd = typeof c === 'string' ? { run: c } : c, t0 = Date.now();
  const r = spawnSync('bash', ['-lc', cmd.run], { encoding: 'utf8', timeout: (cmd.minutes || 15) * 60000, maxBuffer: 64 << 20, env: { ...process.env, CI_SHOTS: path.resolve(outDir, 'shots') } });
  const out = ((r.stdout || '') + (r.stderr || '')).split('\n').slice(-4000).join('\n');
  const bad = out.split('\n').filter((l) => /^\s*not ok |^\s*FAIL\b|^\s*error: /.test(l)).slice(0, 40);
  const ok = r.status === 0, s = ((Date.now() - t0) / 1000).toFixed(0);
  fs.writeFileSync(path.join(outDir, `${i + 1}.log`), `$ ${cmd.run}\n${out}\n${r.error ? 'ERROR ' + r.error.message : ''}\n`);
  lines.push(`${ok ? 'PASS' : r.error && r.error.code === 'ETIMEDOUT' ? 'TIMEOUT' : 'FAIL'} ${s}s #${i + 1} ${cmd.name || cmd.run}`); for (const l of bad) lines.push('    ' + l.trim());
});
fs.writeFileSync(path.join(outDir, 'summary.txt'), lines.join('\n') + '\n');
console.log(lines.join('\n'));
