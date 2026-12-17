// Git helpers for rules-check: the base to compare with, the changed files and the added lines (the "new code").
const cp = require('child_process'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
const git = args => cp.execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 256e6, stdio: ['ignore', 'pipe', 'ignore'] });
const ok = args => { try { return git(args).trim(); } catch (e) { return null; } };

// The commit we compare with: --base=<rev>, else the upstream / origin/main when it differs from HEAD, else HEAD~1,
// else the empty tree (a one-commit clone: everything counts as new).
function baseRev(explicit) {
  if (explicit) return explicit;
  const head = ok(['rev-parse', 'HEAD']);
  for (const c of ['@{u}', 'origin/main']) { const r = ok(['rev-parse', '--verify', c]); if (r && r !== head) return c; }
  return ok(['rev-parse', '--verify', 'HEAD~1']) ? 'HEAD~1' : EMPTY_TREE;
}

// Parse `git diff -U0` output into { file: [{line, text}] } for added lines.
function parseAdded(diff) {
  const out = {}; let file = null, ln = 0;
  for (const raw of diff.split('\n')) {
    if (raw.startsWith('+++ ')) { file = raw === '+++ /dev/null' ? null : raw.slice(6); continue; }
    const h = raw.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (h) { ln = +h[1]; continue; }
    if (file && raw.startsWith('+') && !raw.startsWith('+++')) (out[file] = out[file] || []).push({ line: ln++, text: raw.slice(1) });
  }
  return out;
}

// { changed: [{file, status}], added: {file: [{line,text}]} } for the working tree vs base (committed + staged + unstaged + untracked).
function changes(base) {
  const changed = new Map();
  for (const l of git(['diff', '--name-status', '--no-renames', base]).split('\n').filter(Boolean)) {
    const [s, f] = l.split('\t'); changed.set(f, s[0]);
  }
  const untracked = git(['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean);
  for (const f of untracked) changed.set(f, 'A');
  const added = parseAdded(git(['diff', '-U0', '--no-color', '--no-renames', base]));
  for (const f of untracked) {
    try { const t = fs.readFileSync(path.join(ROOT, f), 'utf8'); if (!t.includes('\u0000')) added[f] = t.split('\n').map((text, i) => ({ line: i + 1, text })); } catch (e) { }
  }
  return { changed: [...changed].map(([file, status]) => ({ file, status })).filter(c => c.status !== 'D'), added };
}
const showAt = (rev, f) => ok(['show', `${rev}:${f}`]);
module.exports = { ROOT, EMPTY_TREE, baseRev, changes, parseAdded, showAt, git, ok };
