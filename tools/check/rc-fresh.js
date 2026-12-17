// FRESH: facts that change in the world (reference/*.json). WARN when lastVerified + reviewEvery is past, FAIL when it is
// 2x past; WARN for every entry still marked unverified; FAIL for an entry that breaks the schema (reference/README.md).
// An unverified entry has no lastVerified: its clock starts at firstSeen. Pure `analyse()` is tested in rc-fresh.test.js.
const fs = require('fs'), path = require('path');
const L = require('./lib');

const DAY = 864e5, ISO = /^\d{4}-\d{2}-\d{2}$/;
const day = s => ISO.test(s || '') && !isNaN(Date.parse(s + 'T00:00:00Z')) ? Date.parse(s + 'T00:00:00Z') : NaN;

// files: {name: parsedJson}; today: 'YYYY-MM-DD'. Returns {rows: [[where, issue, level]], counts}
function analyse(files, today) {
  const now = day(today), rows = [], c = { files: 0, entries: 0, overdue: 0, overdue2x: 0, unverified: 0, invalid: 0 };
  const bad = (w, m) => { rows.push([w, m, 'FAIL']); c.invalid++; };
  for (const [name, f] of Object.entries(files)) {
    c.files++;
    if (!f || !Array.isArray(f.entries)) { bad(name, 'no "entries" array'); continue; }
    const seen = new Set();
    for (const [i, e] of f.entries.entries()) {
      c.entries++;
      const w = `${name}:${e && e.id || '#' + i}`;
      if (!e || typeof e.id !== 'string' || !e.id) { bad(w, 'missing id'); continue; }
      if (seen.has(e.id)) bad(w, 'duplicate id'); seen.add(e.id);
      if (!('value' in e)) bad(w, 'missing value');
      if (typeof e.source !== 'string' || !e.source.trim()) bad(w, 'missing source (URL, or the repo doc it was copied from)');
      if (!Number.isInteger(e.reviewEvery) || e.reviewEvery < 1) bad(w, 'reviewEvery must be a whole number of days');
      if (typeof e.owner !== 'string' || !e.owner.trim()) bad(w, 'missing owner role');
      if (typeof e.verified !== 'boolean') { bad(w, 'verified must be true or false'); continue; }
      const base = e.verified ? day(e.lastVerified) : day(e.firstSeen);
      if (isNaN(base)) { bad(w, e.verified ? 'verified entry needs lastVerified (YYYY-MM-DD)' : 'unverified entry needs firstSeen (YYYY-MM-DD) and lastVerified null'); continue; }
      if (!e.verified && e.lastVerified != null) { bad(w, 'unverified entry must have lastVerified null'); continue; }
      if (base > now) { bad(w, 'date is in the future'); continue; }
      if (!Number.isInteger(e.reviewEvery) || e.reviewEvery < 1) continue;
      const age = Math.floor((now - base) / DAY), due = new Date(base + e.reviewEvery * DAY).toISOString().slice(0, 10);
      if (!e.verified) { c.unverified++; rows.push([w, `unverified since ${e.firstSeen}`, 'WARN']); }
      if (age > 2 * e.reviewEvery) { c.overdue2x++; rows.push([w, `review was due ${due}: ${age} days old, more than 2x the ${e.reviewEvery}-day interval`, 'FAIL']); }
      else if (age > e.reviewEvery) { c.overdue++; rows.push([w, `review was due ${due} (${age} days old, every ${e.reviewEvery}); owner: ${e.owner}`, 'WARN']); }
    }
  }
  return { rows, counts: c };
}

function run(opts = {}) {
  const dir = path.join(L.ROOT, 'reference'), files = {};
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir).filter(x => /\.json$/.test(x)).sort()) {
    try { files[f.replace('.json', '')] = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { files[f.replace('.json', '')] = null; }
  }
  const today = opts.today || process.env.RC_TODAY || new Date().toISOString().slice(0, 10);
  if (!Object.keys(files).length) return { id: 'FRESH', title: 'Reference facts are current', status: 'FAIL', summary: 'no reference/*.json files', head: [], rows: [], count: 1 };
  const { rows, counts: c } = analyse(files, today), fails = rows.filter(r => r[2] === 'FAIL').length;
  const order = { FAIL: 0, WARN: 1 };
  rows.sort((a, b) => order[a[2]] - order[b[2]]);
  const status = fails ? 'FAIL' : rows.length ? 'WARN' : 'PASS';
  return { id: 'FRESH', title: 'Reference facts are current', status,
    summary: `${c.entries} entries in ${c.files} files on ${today}: ${c.overdue2x} over 2x past due (FAIL), ${c.overdue} past due (WARN), ${c.unverified} unverified (WARN), ${c.invalid} invalid (FAIL)`,
    head: ['entry', 'issue', 'level'], rows, count: fails };
}
module.exports = { run, analyse };
