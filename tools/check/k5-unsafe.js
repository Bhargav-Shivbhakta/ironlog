// K-5: unsafe patterns, heuristic count per file:
//  - eval( and new Function( and setTimeout/setInterval with a string;
//  - innerHTML / outerHTML / insertAdjacentHTML / document.write given a template string with ${...} that is not
//    wrapped in an escape function (config checks["K-5"].escapeFunctions), or given string concatenation (+ x).
// It also counts all innerHTML-style writes, so the move to core's safe helpers can be tracked.
const L = require('./lib');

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
  const r = { evals: 0, sinks: 0, unsafe: 0 };
  r.evals += [...t.matchAll(/(?<![\w$.])eval\s*\(|\bnew\s+Function\s*\(|\bset(?:Timeout|Interval)\s*\(\s*['"`]/g)].length;
  for (const m of t.matchAll(SINK)) {
    r.sinks++;
    let i = m.index + m[0].length;
    while (/\s/.test(t[i])) i++;
    if (t[i] === '`') {
      const { end, exprs } = readTemplate(t, i);
      const bad = exprs.filter(e => !escRe.test(e) && !SAFE_EXPR.test(e) && !/\.map\(/.test(e));
      const after = t.slice(end + 1, end + 40);
      if (bad.length || /^\s*\+\s*(?!['"`])/.test(after)) r.unsafe++;
    } else {
      const stmt = t.slice(i, t.indexOf('\n', i) < 0 ? t.length : t.indexOf('\n', i));
      if (/^['"][^'"]*['"]\s*[;,)]?\s*$/.test(stmt) || /^''|^""/.test(stmt)) continue; // fixed text
      if (escRe.test(stmt)) continue;
      if (/\+\s*(?!['"`])[\w$(]/.test(stmt) || /^[\w$.]+\s*[;)]?\s*$/.test(stmt)) r.unsafe++;
    }
  }
  return r;
}

module.exports = {
  rule: 'K-5', title: 'Unsafe patterns', browser: false, scan,
  async run({ cfg }) {
    const c = cfg.checks['K-5'];
    const rows = [];
    const T = { evals: 0, sinks: 0, unsafe: 0 };
    for (const f of L.appCode()) {
      if (!/\.(js|html)$/.test(f) || L.inFolder(f, 'core')) continue;
      const r = scan(L.read(f), c.escapeFunctions);
      if (!r.evals && !r.sinks) continue;
      rows.push([f, r.evals, r.sinks, r.unsafe, r.evals + r.unsafe]);
      for (const k in T) T[k] += r[k];
    }
    rows.sort((a, b) => b[4] - a[4]);
    const total = T.evals + T.unsafe;
    return L.result(module.exports, {
      pass: total === 0, total,
      summary: `${total} flagged (eval/new Function ${T.evals}, unescaped HTML writes ${T.unsafe}); ${T.sinks} innerHTML-style writes in all`,
      head: ['file', 'eval/Function', 'HTML writes', 'unescaped (heuristic)', 'flagged'], rows,
      notes: ['heuristic: an interpolation counts as escaped only when wrapped in a listed escape function; ' +
        'numbers and fixed text are allowed; .map(...) inside ${} is not judged'],
    });
  },
};
L.cli(module);
