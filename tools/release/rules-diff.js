#!/usr/bin/env node
'use strict';
// Before the first rules deploy (docs/RELEASE.md A3 step 1): is the rollback file really what is live now?
//   1. Firebase console > Firestore > Rules: copy the published text into a file OUTSIDE the repo, e.g. ~/live.rules
//   2. node tools/release/rules-diff.js ~/live.rules
// Compares with tools/release/rollback/firestore.rules, ignoring comments, blank lines and spacing. Exit 0 = the same rule.
const fs = require('fs'), path = require('path');
const ROLLBACK = path.join(__dirname, 'rollback', 'firestore.rules');
function norm(t) {
  return String(t).replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map((l) => l.replace(/\/\/.*$/, '').replace(/\s+/g, ' ').trim()).filter(Boolean)
    .join(' ').replace(/\s*([{}();,=!&|<>])\s*/g, '$1').replace(/"/g, "'");
}
function diff(live, rollback = fs.readFileSync(ROLLBACK, 'utf8')) { return { same: norm(live) === norm(rollback), live: norm(live), rollback: norm(rollback) }; }
if (require.main === module) {
  const f = process.argv[2]; if (!f) { console.error('usage: node tools/release/rules-diff.js <file with the live rules text>'); process.exit(2); }
  const r = diff(fs.readFileSync(f, 'utf8'));
  if (r.same) { console.log('SAME: the rollback file equals the live rules. Go on with A3 step 2.'); process.exit(0); }
  console.log('DIFFERENT: the live rules are not the rollback file. Do NOT deploy. Save the live text as tools/release/rollback/firestore.rules (it is the real rollback) and tell the CTO.');
  console.log('\nlive:     ' + r.live + '\nrollback: ' + r.rollback); process.exit(1);
}
module.exports = { diff, norm };
