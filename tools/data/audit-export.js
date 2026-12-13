// Size and count report for a Firestore export of Home Hub (used by DATA-MODEL.md, T-006/T-007).
// Input: a JSON file shaped { "docs": { "<path below users/{uid} or households/{hid}>": <document data>, ... } }
//   (the backup step of the migration plan writes exactly this). Documents that store their payload as
//   { json: "<string>" } are parsed, so arrays and maps inside them are counted too.
// Output: one row per document: bytes, % of the 1 MiB document limit, and what is inside (items, keys).
// Also: totals per store, and a warning for every document over 50 % of the limit.
// Usage: node tools/data/audit-export.js path/to/export.json [--json]
// The export holds personal data: keep it OUT of the repo (it is a public repo).
'use strict';
const fs = require('fs');
const LIMIT = 1048576, WARN = 0.5;

function storeOf(path) {
  const s = path.split('/');
  if (s[0] === 'apps') return 'apps/' + s[1];
  if (s[0] === 'profiles') return s.length > 2 ? 'profiles/*/' + s[2] : 'profiles/* (root)';
  if (/-profiles$/.test(s[0])) return s[0] + '/*';
  return s[0];
}
function payload(data) {
  if (data && typeof data.json === 'string') { try { return JSON.parse(data.json); } catch (e) { return undefined; } }
  return data;
}
function describe(v) {
  if (Array.isArray(v)) return { kind: 'array', n: v.length };
  if (v && typeof v === 'object') {
    const keys = Object.keys(v), inner = {};
    keys.forEach(k => { if (Array.isArray(v[k])) inner[k] = v[k].length; else if (v[k] && typeof v[k] === 'object') inner[k] = Object.keys(v[k]).length; });
    return { kind: 'map', n: keys.length, inner };
  }
  return { kind: typeof v, n: 1 };
}
function main() {
  const file = process.argv[2];
  if (!file) { console.error('usage: node tools/data/audit-export.js export.json [--json]'); process.exit(1); }
  const docs = (JSON.parse(fs.readFileSync(file, 'utf8')).docs) || {};
  const rows = Object.keys(docs).sort().map(path => {
    const bytes = Buffer.byteLength(JSON.stringify(docs[path]), 'utf8');
    return { path, store: storeOf(path), bytes, pct: +(100 * bytes / LIMIT).toFixed(1), ...describe(payload(docs[path])) };
  });
  if (process.argv.includes('--json')) { console.log(JSON.stringify(rows, null, 1)); return; }
  console.log('| Document | Bytes | % of 1 MiB | Inside |\n|---|---:|---:|---|');
  rows.forEach(r => {
    const inside = r.kind === 'map' ? r.n + ' keys' + (Object.keys(r.inner).length ? ' (' + Object.entries(r.inner).map(([k, n]) => k + ': ' + n).join(', ') + ')' : '') : r.kind === 'array' ? r.n + ' items' : r.kind;
    console.log('| ' + r.path + ' | ' + r.bytes + ' | ' + r.pct + ' | ' + inside + ' |');
  });
  const by = {};
  rows.forEach(r => { const b = by[r.store] = by[r.store] || { docs: 0, bytes: 0 }; b.docs++; b.bytes += r.bytes; });
  console.log('\n| Store | Documents | Bytes |\n|---|---:|---:|');
  Object.keys(by).sort().forEach(s => console.log('| ' + s + ' | ' + by[s].docs + ' | ' + by[s].bytes + ' |'));
  const big = rows.filter(r => r.bytes > WARN * LIMIT);
  console.log('\n' + (big.length ? big.map(r => 'WARNING: ' + r.path + ' is at ' + r.pct + ' % of the 1 MiB limit').join('\n') : 'No document is over 50 % of the 1 MiB limit.'));
  console.log('Total documents: ' + rows.length);
}
main();
