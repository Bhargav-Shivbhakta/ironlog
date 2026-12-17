// O-1 / P-1 / F-3: docs links resolve; every feature ID still has a home; no feature ID vanished from the lists.
const fs = require('fs'), path = require('path');
const L = require('./lib'), G = require('./rc-git');
const C = require('./rc-config.json');

// Relative links in markdown (outside code), as [text](target). Returns [{target, line}].
function mdLinks(text) {
  const out = []; let fence = false;
  text.split('\n').forEach((raw, i) => {
    if (/^\s*(```|~~~)/.test(raw)) { fence = !fence; return; }
    if (fence) return;
    const ln = raw.replace(/`[^`]*`/g, '');
    for (const m of ln.matchAll(/\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) out.push({ target: m[1], line: i + 1 });
  });
  return out;
}
function brokenLinks(file, text, exists) {
  const bad = [];
  for (const { target, line } of mdLinks(text)) {
    if (/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(target)) continue;
    const clean = decodeURIComponent(target.split('#')[0].split('?')[0]);
    if (!clean) continue;
    const p = clean.startsWith('/') ? clean.slice(1) : path.posix.normalize(path.posix.join(path.posix.dirname(file), clean));
    if (!exists(p)) bad.push({ line, target });
  }
  return bad;
}
const isDir = p => { try { return fs.statSync(path.join(L.ROOT, p)).isDirectory(); } catch (e) { return false; } };
function runLinks() {
  const c = C.docsLinks, rows = []; let files = 0;
  for (const f of L.listFiles(c.include, c.exclude)) {
    files++;
    for (const b of brokenLinks(f, L.read(f), p => L.exists(p) || isDir(p))) rows.push([f + ':' + b.line, b.target]);
  }
  return { id: 'O-1', title: 'Docs links not broken', status: rows.length ? 'FAIL' : 'PASS',
    summary: `${rows.length} broken relative links in ${files} markdown files`, head: ['where', 'link target'], rows, count: rows.length };
}

// Feature ids: rows "| TRN-001 | ..." in docs/features/<app>.md; homes: rows "| ID | Feature | Home | ..." in home-map-*.md.
const FEATURE_DIR = 'docs/features';
const featureIds = text => [...text.matchAll(/^\| ([A-Z]{2,4}-\d{3}) \|/gm)].map(m => m[1]);
const homeRows = text => [...text.matchAll(/^\| ([A-Z]{2,4}-\d{3}) \| .*? \| ([A-Za-z-]+) \|/gm)].map(m => ({ id: m[1], home: m[2] }));
const isMap = f => /\/home-map/.test(f);
function featureVerdict(ids, homes) {
  const missing = ids.filter(i => !homes.has(i)), unhomed = ids.filter(i => homes.get(i) === 'UNHOMED');
  const bad = ids.filter(i => homes.has(i) && !['Widget', 'Sheet', 'App', 'Automation', 'Engine-only', 'Retired', 'UNHOMED'].includes(homes.get(i)));
  return { missing, unhomed, bad };
}
function runFeatures({ base }) {
  const files = L.listFiles([FEATURE_DIR + '/*.md'], []);
  const ids = [], homes = new Map(), old = new Set();
  for (const f of files) {
    const t = L.read(f);
    if (isMap(f)) homeRows(t).forEach(r => homes.set(r.id, r.home));
    else {
      featureIds(t).forEach(i => ids.push(i));
      const b = G.showAt(base, f); if (b) featureIds(b).forEach(i => old.add(i));
    }
  }
  const v = featureVerdict(ids, homes), now = new Set(ids);
  const vanished = [...old].filter(i => !now.has(i) && homes.get(i) !== 'Retired');
  const rows = [...v.missing.map(i => [i, 'no home-map row', 'FAIL']), ...v.bad.map(i => [i, 'unknown home: ' + homes.get(i), 'FAIL']),
    ...vanished.map(i => [i, 'removed from the feature list since ' + base + ' without being Retired (P-1, F-3)', 'FAIL']),
    ...v.unhomed.map(i => [i, 'UNHOMED: waiting for a CEO decision', 'WARN'])];
  const fails = v.missing.length + v.bad.length + vanished.length;
  return { id: 'P-1', title: 'No feature lost: every feature id has a home', status: fails ? 'FAIL' : v.unhomed.length ? 'WARN' : 'PASS',
    summary: `${ids.length} feature ids, ${homes.size} home rows; ${fails} lost or homeless, ${v.unhomed.length} UNHOMED (open CEO decisions)`,
    head: ['id', 'problem', 'level'], rows, count: fails };
}
module.exports = { mdLinks, brokenLinks, featureIds, homeRows, featureVerdict, runLinks, runFeatures };
