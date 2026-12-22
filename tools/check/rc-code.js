// Checks on the change itself (what is new since the base): size caps, local dates, service-worker precache, review gates.
// Pure helpers are exported for rc-scanners.test.js; run*(ctx) take ctx = {base, changed, added}.
const L = require('./lib'), G = require('./rc-git');
const C = require('./rc-config.json');

const countLines = t => t.split('\n').length - (t.endsWith('\n') ? 1 : 0);
// A-2: a file may not be added over the cap, nor cross it; one already over may not grow (WARN).
function sizeVerdict(status, now, before, cap) {
  if (now <= cap) return null;
  if (status === 'A' || before == null) return 'FAIL';
  if (before <= cap) return 'FAIL';
  return now > before ? 'WARN' : null;
}
function runSize({ base, changed }) {
  const c = C.size, rows = [];
  let fail = 0, warn = 0, seen = 0;
  for (const { file, status } of changed) {
    if (!L.matches(file, c.include) || L.matches(file, c.exclude) || !L.exists(file)) continue;
    seen++;
    const now = countLines(L.read(file)), old = status === 'A' ? null : G.showAt(base, file);
    const v = sizeVerdict(status, now, old == null ? null : countLines(old), c.maxLines);
    if (v) { v === 'FAIL' ? fail++ : warn++; rows.push([file, status === 'A' ? 'new' : 'changed', old == null ? '-' : countLines(old), now, v]); }
  }
  return { id: 'A-2', title: 'New or grown files over the line cap', status: fail ? 'FAIL' : warn ? 'WARN' : 'PASS',
    summary: `${fail} over the ${c.maxLines}-line cap (new or crossed), ${warn} already-over files grew; ${seen} changed code files`,
    head: ['file', 'kind', 'before', 'now', 'verdict'], rows, count: fail };
}

// C-1 (dates exist once, in engines/time): toISOString gives the UTC day, wrong in the evening west of Greenwich.
const ISO_DATE = /toISOString\s*\(\s*\)\s*\.\s*(?:slice|substring|substr|split)\s*\(|toISOString\s*\(\s*\)\s*\[/;
const dateHits = (lines) => lines.filter(l => ISO_DATE.test(l.text) && !/utc-ok/.test(l.text));
function runDates({ added }) {
  const c = C.dates, rows = [];
  for (const [f, lines] of Object.entries(added)) {
    if (!L.matches(f, c.include) || L.matches(f, c.exclude)) continue;
    for (const h of dateHits(lines)) rows.push([f + ':' + h.line, h.text.trim().slice(0, 90)]);
  }
  return { id: 'C-1', title: 'No toISOString for local dates in new code', status: rows.length ? 'FAIL' : 'PASS',
    summary: `${rows.length} new lines build a date from toISOString (use engines/time dateKey; add // utc-ok if UTC is meant)`,
    head: ['where', 'line'], rows, count: rows.length };
}

// R-1: every file in sw.js ASSETS must exist (a missing one is silently skipped by the worker).
function assetList(sw) {
  const m = (sw || '').match(/ASSETS\s*=\s*\[([\s\S]*?)\]/);
  return m ? [...m[1].matchAll(/['"]([^'"]+)['"]/g)].map(x => x[1].replace(/^\.\//, '') || 'index.html') : [];
}
// Commit gate (2026-12-22): sw.js is the live old Hub's worker, held for the CEO. Its install uses Promise.allSettled, so a missing entry is
// skipped (a 404), not fatal. R-1 FAILs on what a push can break or fix: this push deletes or renames a file the list names, or this push
// edits sw.js and leaves missing entries in it. Entries that were already missing before the push are known debt: WARN, listed by name.
function runPrecache(ctx = {}) {
  const list = L.exists('sw.js') ? assetList(L.read('sw.js')) : [];
  const missing = list.filter(f => f !== '' && !L.exists(f) && !(f === './' ));
  const G = require('./rc-git'), base = ctx.base, known = base && base !== G.EMPTY_TREE;
  const atBase = f => known && G.ok(['cat-file', '-e', base + ':' + f]) !== null;
  const swChanged = known && (ctx.changed || []).some(c => c.file === 'sw.js');
  const gone = missing.filter(atBase);                                    // this push removed them
  const bad = !list.length || gone.length || (swChanged && missing.length);
  const why = f => (gone.includes(f) ? 'deleted or renamed in this push' : swChanged ? 'sw.js edited in this push and still lists it' : 'already missing before this push (known debt, live old Hub held for the CEO)');
  return { id: 'R-1', title: 'sw.js precache list has no missing files', status: bad ? 'FAIL' : missing.length ? 'WARN' : 'PASS',
    summary: !list.length ? 'ASSETS list not found in sw.js' : `${list.length} entries, ${missing.length} missing (${gone.length} removed by this push${swChanged ? ', sw.js edited in this push' : ''})` + (known ? '' : '; no base to compare with, so none judged new'),
    head: ['missing file', 'why'], rows: missing.map(f => [f, why(f)]), count: bad ? Math.max(gone.length, swChanged ? missing.length : 0, 1) : 0 };
}

// K-10 / compliance / design gates: which REVIEW roles this change needs (informational WARN; the Rules auditor checks SIGNOFF.md).
function gates(files) {
  const g = C.gates, hit = k => files.filter(f => L.matches(f, g[k]));
  return { security: hit('security'), compliance: hit('compliance'), design: hit('design'), live: hit('live') };
}
function runGates({ changed }) {
  const files = changed.map(c => c.file), g = gates(files), rows = [];
  const need = [['security', 'Security reviewer (K-10, before push)'], ['compliance', 'Compliance reviewer (G-5, before the screen ships)'], ['design', 'Design critic (U-9) and Accessibility reviewer (X)']];
  for (const [k, who] of need) if (g[k].length) rows.push([who, g[k].length + ' files', g[k].slice(0, 3).join(', ') + (g[k].length > 3 ? ', ...' : '')]);
  const signoff = files.includes('docs/SIGNOFF.md');
  const memory = ['docs/MEMORY.md', 'docs/BOARD.md', 'docs/STATUS.md'].every(f => files.includes(f));
  if (g.live.length && !signoff) rows.push(['P-4 SIGNOFF.md not updated', g.live.length + ' live files changed', 'log the hand-off']);
  if (g.live.length && !memory) rows.push(['P-8 MEMORY/BOARD/STATUS not all updated', '', 'update at session end']);
  return { id: 'GATES', title: 'Reviews this change needs (REVIEW rules)', status: rows.length ? 'WARN' : 'PASS',
    summary: rows.length ? `${rows.length} review gates or sign-offs to confirm before the push` : 'no gated files changed',
    head: ['gate', 'size', 'files'], rows, count: 0 };
}
module.exports = { countLines, sizeVerdict, dateHits, assetList, gates, runSize, runDates, runPrecache, runGates };
