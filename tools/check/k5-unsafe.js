// K-5: unsafe patterns, heuristic count per file:
//  - eval( and new Function( and setTimeout/setInterval with a string;
//  - innerHTML / outerHTML / insertAdjacentHTML / document.write given a template string with ${...} that is not
//    wrapped in an escape function (config checks["K-5"].escapeFunctions), or given string concatenation (+ x).
// It also counts all innerHTML-style writes, so the move to core's safe helpers can be tracked.
// Scope (config checks["K-5"].exclude): K-5 is about user text going into a shipped page and eval on data, so test
// code and the static design mockups (made-up sample data only; no user's text reaches them) are not scanned.
// Reviewed sites (k5-reviewed.json): HTML built from parts that are already escaped or fixed. One entry covers one
// write in one file and is tied to a hash of the whole statement (the template and the rest of its last line), so
// a changed or second write is flagged again. `code` in an entry is only there to read.
const L = require('./lib'), crypto = require('crypto');

// Reads a template literal starting at the backtick at i; returns {end, exprs:[...]} (nested templates allowed).
function readTemplate(t, i) {
  const exprs = [];
  let j = i + 1;
  while (j < t.length) {
    const ch = t[j];
    if (ch === '\\') { j += 2; continue; }
    if (ch === '`') return { end: j, exprs };
    if (ch === '$' && t[j + 1] === '{') {
      let depth = 1, k = j + 2;
      while (k < t.length && depth) {
        if (t[k] === '`') { k = readTemplate(t, k).end + 1; continue; }
        if (t[k] === '{') depth++; else if (t[k] === '}') depth--;
        k++;
      }
      exprs.push(t.slice(j + 2, k - 1).trim());
      j = k; continue;
    }
    j++;
  }
  return { end: t.length, exprs };
}

const SINK = /(?:\.(?:innerHTML|outerHTML)\s*\+?=\s*|\.insertAdjacentHTML\s*\(\s*['"][\w-]+['"]\s*,\s*|document\.write(?:ln)?\s*\(\s*)/g;
const SAFE_EXPR = /^(?:[\d.]+|['"][^'"]*['"]|\w+\.length|\w+\s*\?\s*['"][^'"]*['"]\s*:\s*['"][^'"]*['"]|i|idx|n)$/;

function scan(t, escNames) {
  const escRe = new RegExp('^(?:' + escNames.map(n => n.replace(/[.$]/g, '\\$&')).join('|') + ')\\s*\\(');
  const r = { evals: 0, sinks: 0, unsafe: 0, sites: [] };
  const flag = (i, from = i) => { r.unsafe++; const eol = t.indexOf('\n', from); const code = t.slice(i, eol < 0 ? t.length : eol);
    r.sites.push({ at: i, code, sha: crypto.createHash('sha256').update(code).digest('hex').slice(0, 16) }); };
  r.evals += [...t.matchAll(/(?<![\w$.])eval\s*\(|\bnew\s+Function\s*\(|\bset(?:Timeout|Interval)\s*\(\s*['"`]/g)].length;
  for (const m of t.matchAll(SINK)) {
    r.sinks++;
    let i = m.index + m[0].length;
    while (/\s/.test(t[i])) i++;
    if (t[i] === '`') {
      const { end, exprs } = readTemplate(t, i);
      const bad = exprs.filter(e => !escRe.test(e) && !SAFE_EXPR.test(e) && !/\.map\(/.test(e));
      const after = t.slice(end + 1, end + 40);
      if (bad.length || /^\s*\+\s*(?!['"`])/.test(after)) flag(m.index, end);
    } else {
      const stmt = t.slice(i, t.indexOf('\n', i) < 0 ? t.length : t.indexOf('\n', i));
      if (/^['"][^'"]*['"]\s*[;,)]?\s*$/.test(stmt) || /^''|^""/.test(stmt)) continue; // fixed text
      if (escRe.test(stmt)) continue;
      if (/\+\s*(?!['"`])[\w$(]/.test(stmt) || /^[\w$.]+\s*[;)]?\s*$/.test(stmt)) flag(m.index);
    }
  }
  return r;
}

// Removes the sites a reviewer has cleared; returns how many were cleared and marks the entries used.
function clearReviewed(file, sites, reviewed) {
  let n = 0;
  for (const s of sites) {
    const e = reviewed.find(x => !x.used && x.file === file && x.sha === s.sha);
    if (e) { e.used = true; n++; }
  }
  return n;
}

module.exports = {
  rule: 'K-5', title: 'Unsafe patterns', browser: false, scan, clearReviewed,
  async run({ cfg }) {
    const c = cfg.checks['K-5'];
    const reviewed = require('./k5-reviewed.json').sites.map(e => ({ ...e }));
    let cleared = 0;
    const rows = [];
    const T = { evals: 0, sinks: 0, unsafe: 0 };
    for (const f of L.newAppCode()) {
      if (!/\.(js|html)$/.test(f) || L.inFolder(f, 'core') || L.matches(f, c.exclude)) continue;
      const r = scan(L.read(f), c.escapeFunctions);
      if (!r.evals && !r.sinks) continue;
      const ok = clearReviewed(f, r.sites, reviewed);
      cleared += ok; r.unsafe -= ok;
      rows.push([f, r.evals, r.sinks, r.unsafe, r.evals + r.unsafe]);
      for (const k in T) T[k] += r[k];
    }
    rows.sort((a, b) => b[4] - a[4]);
    const total = T.evals + T.unsafe;
    return L.result(module.exports, { scoped: L.appCode(),
      pass: total === 0, total,
      summary: `${total} flagged (eval/new Function ${T.evals}, unescaped HTML writes ${T.unsafe}); ${T.sinks} innerHTML-style writes in all`,
      head: ['file', 'eval/Function', 'HTML writes', 'unescaped (heuristic)', 'flagged'], rows,
      notes: [`${cleared} reviewed sites (k5-reviewed.json) not counted`,
        ...reviewed.filter(e => !e.used).map(e => `stale reviewed entry, remove it: ${e.file}: ${e.code}`),
        'heuristic: an interpolation counts as escaped only when wrapped in a listed escape function; ' +
        'numbers and fixed text are allowed; .map(...) inside ${} is not judged'],
    });
  },
};
L.cli(module);
