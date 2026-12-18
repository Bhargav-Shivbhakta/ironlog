// "Do the golden tests bite?" Run by hand: node tools/mutation/notes-bite.mjs. It breaks three functions one at a time, runs the golden tests against the live code,
// and checks that they FAIL; then restores each file (also if interrupted). Not a *.test.js file on purpose: it edits sources, so it must not run beside other tests.
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const dir = new URL('../../engines/notes/', import.meta.url).pathname, root = new URL('../../', import.meta.url).pathname;
const BREAKS = [
  ['list.js', 'toggle: ticking a parent no longer ticks its sub-items', 'x.id === id || kidIds.has(x.id) ? { ...x, done: v }', 'x.id === id ? { ...x, done: v }'],
  ['dates.js', 'dueInfo: "Due tomorrow" becomes "Due today", overdue off by one', "'Overdue ' + -n + 'd'", "'Overdue ' + (-n + 1) + 'd'"],
  ['text.js', 'parseLines: the first pasted line is dropped', "String(txt).split(/\\r?\\n/).forEach((raw) => {", "String(txt).split(/\\r?\\n/).slice(1).forEach((raw) => {"],
];
const run = () => spawnSync('node', ['--test', 'engines/notes/test/golden-list.test.js', 'engines/notes/test/golden-more.test.js', 'engines/notes/test/golden-starters.test.js'], { cwd: root, encoding: 'utf8' });
const pass = (o) => +/# pass (\d+)/.exec(o.stdout)[1], fail = (o) => +/# fail (\d+)/.exec(o.stdout)[1];
const base = run(); console.log('real code: pass ' + pass(base) + ', fail ' + fail(base)); let bad = 0;
for (const [f, what, a, b] of BREAKS) {
  const p = dir + f, orig = readFileSync(p, 'utf8'); if (!orig.includes(a)) { console.log('CANNOT BREAK ' + f + ': text not found'); bad++; continue; }
  try { writeFileSync(p, orig.replace(a, b)); const o = run(); console.log((fail(o) > 0 ? 'CAUGHT   ' : 'MISSED   ') + what + ' (fail ' + fail(o) + ')'); if (!fail(o)) bad++; } finally { writeFileSync(p, orig); }
}
const again = run(); console.log('restored: pass ' + pass(again) + ', fail ' + fail(again)); process.exit(bad || fail(again) ? 1 : 0);
