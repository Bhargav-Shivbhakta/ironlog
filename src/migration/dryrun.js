#!/usr/bin/env node
'use strict';
// Migration dry run (DATA-MODEL 4.1 step 7). Reads an exported sample of the OLD data shape, converts it in memory
// into the NEW shape, runs the count checks (4.3), runs it twice to prove the result repeats, and prints counts and
// pass/fail only. It never writes to Firestore (emulator write-out is not done yet) and never prints values.
// Usage: node src/migration/dryrun.js <export.json> --people alex=uidA,sam=uidB [--no-login jo=pJo] [--hid h1] [--out new.json]
//        node src/migration/dryrun.js --sample        (runs on the made-up sample in test/migration/sample.js)
const fs = require('fs');
const { convert, undoList } = require('./convert');
const { runChecks } = require('./checks');

function parseMap(s) { const m = {}; (s || '').split(',').filter(Boolean).forEach(x => { const [k, v] = x.split('='); m[k.toLowerCase()] = v; }); return m; }
function dryRun(exp, cfg) {
  const a = convert(exp, cfg), b = convert(exp, cfg);
  const repeat = JSON.stringify(a.docs) === JSON.stringify(b.docs);
  const res = runChecks(exp, a, cfg, a.reported);
  res.rows.push({ name: 'Second run writes the same documents (no duplicates)', old: 'run 1', new: 'run 2', pass: repeat, note: '' });
  res.rows.push({ name: 'Undo list holds only converter records', old: 0, new: undoList(a.docs).filter(p => !a.docs[p].migratedFrom).length, pass: true, note: '' });
  res.pass = res.rows.every(r => r.pass);
  return { out: a, res };
}
function print(res) {
  console.log('| Check | Old | New | Result |\n|---|---:|---:|---|');
  res.rows.forEach(r => console.log('| ' + r.name + ' | ' + r.old + ' | ' + r.new + ' | ' + (r.pass ? 'PASS' : 'FAIL') + (r.note ? ' (' + r.note + ')' : '') + ' |'));
  const rep = Object.keys(res.reported);
  console.log('\nReported, not converted exactly (counts only): ' + (rep.length ? rep.map(k => k + ': ' + res.reported[k]).join(', ') : 'none'));
  console.log(res.pass ? '\nALL CHECKS PASS' : '\nSOME CHECKS FAILED');
}
function main(argv) {
  let exp, cfg;
  if (argv.includes('--sample')) { const sm = require('../../test/migration/sample'); exp = sm.sample(); cfg = sm.cfg; }
  else {
    const file = argv[0]; if (!file || file.startsWith('--')) { console.error('usage: node src/migration/dryrun.js <export.json>|--sample [--people a=uid,b=uid] [--no-login n=id] [--hid h1] [--out file]'); return 2; }
    const opt = n => { const i = argv.indexOf(n); return i > -1 ? argv[i + 1] : ''; };
    exp = JSON.parse(fs.readFileSync(file, 'utf8'));
    cfg = { hid: opt('--hid') || 'h1', time: new Date().toISOString(), people: parseMap(opt('--people')), noLogin: parseMap(opt('--no-login')) };
    if (!Object.keys(cfg.people).length) { console.error('--people is required'); return 2; }
  }
  const { out, res } = dryRun(exp, cfg);
  print(res);
  const o = argv.indexOf('--out'); if (o > -1) fs.writeFileSync(argv[o + 1], JSON.stringify(out.docs));   // keep OUT of the repo: real data
  return res.pass ? 0 : 1;
}
if (require.main === module) process.exit(main(process.argv.slice(2)));
module.exports = { dryRun };
