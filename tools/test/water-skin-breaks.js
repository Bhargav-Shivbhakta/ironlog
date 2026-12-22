#!/usr/bin/env node
// A14 for Water and Skin: three deliberate breaks, each made in a throwaway copy of the repo, must be caught by the unit tests.   node tools/test/water-skin-breaks.js
const fs = require('fs'), os = require('os'), path = require('path'), { execSync, spawnSync } = require('child_process');
const root = path.resolve(__dirname, '../..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'breaks-'));
execSync(`tar -C "${root}" --exclude=node_modules --exclude=.git --exclude=./dist -cf - . | tar -C "${tmp}" -xf -`);
const BREAKS = [
  ['water counts every drink as plain water', 'engines/water/drinks.js', 'Math.round(vol * (drink ? drink.pct : 100) / 100)', 'Math.round(vol)', 'engines/water/test/*.test.js'],
  ['a shared routine carries amounts and notes', 'engines/skin/community.js', "String(s.name).replace(/\\|/g, ' ')", "String(s.name + ' ' + (s.note || '') + (s.amount || '')).replace(/\\|/g, ' ')", 'engines/skin/test/*.test.js'],
  ['medical claims pass the screen', 'engines/skin/community.js', "CLAIM.test(text) ? 'No medical claims", "false ? 'No medical claims", 'engines/skin/test/*.test.js'],
];
let bad = 0;
for (const [name, file, from, to, tests] of BREAKS) {
  const f = path.join(tmp, file), src = fs.readFileSync(f, 'utf8');
  if (!src.includes(from)) { console.log('FAIL the break no longer applies: ' + name); bad++; continue; }
  fs.writeFileSync(f, src.replace(from, to));
  const r = spawnSync('sh', ['-c', 'node --test ' + tests], { cwd: tmp, stdio: 'ignore' }); fs.writeFileSync(f, src);
  console.log((r.status ? 'PASS caught: ' : 'FAIL not caught: ') + name); if (!r.status) bad++;
}
fs.rmSync(tmp, { recursive: true, force: true }); process.exit(bad ? 1 : 0);
