#!/usr/bin/env node
// A1 "Nothing lost", the part a script can prove: every feature id of the original app (docs/features/<app>.md, via the generated home map)
// has a home in the new design (Widget, Sheet, App, Automation, Engine-only) or is Retired; none is UNHOMED; and the app's README carries a
// control-by-control parity section. Real clicks per control stay with the verifier (MANUAL checklist in the launch report).
//   node tools/test/launch/a1-parity.js <app>          exit 1 on any FAIL
const fs = require('fs'), path = require('path'), A = require('./apps');
const app = process.argv[2]; if (!A.APPS.includes(app)) { console.log('usage: a1-parity.js <app>'); process.exit(2); }
let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
const pre = A.PREFIX[app];
if (!pre) { console.log(`SKIP ${app}: no feature list of its own in docs/features (MANUAL: list its controls against the original page)`); }
else {
  const dir = path.join(A.ROOT, 'docs/features'), rows = {};
  for (const f of fs.readdirSync(dir).filter((x) => /^home-map-.*\.md$/.test(x) && x !== 'home-map-unhomed.md' && x !== 'home-map-placements.md'))
    for (const l of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) { const c = l.split('|').map((s) => s.trim()); if (new RegExp('^' + pre + '-\\d+$').test(c[1] || '')) rows[c[1]] = { home: c[3], f }; }
  const src = fs.readFileSync(path.join(dir, (Object.entries({ HUB: 'hub', TRN: 'training', DIET: 'diet', TODO: 'todo', CLK: 'clock', SCH: 'schedule', CAL: 'calendar', PLG: 'pledge', SKN: 'skin', CHR: 'chores', GRO: 'grocery', BUD: 'budget' }).find(([k]) => k === pre) || [])[1] + '.md'), 'utf8');
  const ids = [...new Set([...src.matchAll(new RegExp('\\b' + pre + '-\\d{3}\\b', 'g'))].map((m) => m[0]))];
  const missing = ids.filter((i) => !rows[i]), unhomed = Object.entries(rows).filter(([, r]) => /UNHOMED/i.test(r.home)).map(([i]) => i);
  const homes = {}; for (const r of Object.values(rows)) homes[r.home] = (homes[r.home] || 0) + 1;
  console.log(`info ${app}: ${ids.length} feature ids in docs/features, ${Object.keys(rows).length} home-map rows: ${JSON.stringify(homes)}`);
  say(ids.length > 0, `${app}: the original's feature list has ids`);
  say(!missing.length, `${app}: every feature id has a home-map row` + (missing.length ? ' | missing ' + missing.slice(0, 12).join(' ') : ''));
  say(!unhomed.length, `${app}: no feature UNHOMED` + (unhomed.length ? ' | ' + unhomed.slice(0, 12).join(' ') : ''));
}
const readme = path.join(A.ROOT, 'features', app, 'README.md');
if (app !== 'today' && app !== 'training') say(fs.existsSync(readme) && /^(#+ .*parity|\s*- \[x\] parity)/im.test(fs.readFileSync(readme, 'utf8')), `${app}: features/${app}/README.md has a control-by-control parity section`);
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
