// The shipped build (dist/, made by `node tools/release/build.js`) must contain every app's peek: every relative import in dist/assets resolves to a file that exists (no 404),
// no import path still points into the source tree (`../<app>/peek.js` from a built file was the bug), and each peek's own code is in the bundle. Skipped when dist/ has not been built.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PEEKS } from '../../features/integration/lazy.js';

const dist = new URL('../../dist/assets/', import.meta.url).pathname, built = fs.existsSync(dist);
const MARK = { schedule: 'sch.peek.v1', calendar: 'cal.peek.v1', notes: 'notes.peek.v1', pledge: 'plg.peek.v1', budget: 'budget.peek.', grocery: '.peek.${', chores: 'data-chores-css', todo: 'data-pk', water: 'peek' };
test('dist: every relative import of every built file exists, none points into the source tree', { skip: !built && 'dist/ not built' }, () => {
  const files = fs.readdirSync(dist).filter((f) => f.endsWith('.js')), bad = [];
  for (const f of files) {
    const code = fs.readFileSync(path.join(dist, f), 'utf8');
    for (const m of code.matchAll(/(?:import\(|from\s*|import\s*)["'](\.{1,2}\/[^"']+)["']/g)) { const t = path.normalize(path.join(dist, m[1])); if (!fs.existsSync(t)) bad.push(f + ' -> ' + m[1]); }
  }
  assert.deepEqual(bad, [], 'a 404 in the shipped app');
});
test('dist: each app\'s peek is bundled (one entry in PEEKS, its code in some built file)', { skip: !built && 'dist/ not built' }, () => {
  const all = fs.readdirSync(dist).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(dist, f), 'utf8')).join('\n');
  for (const app of Object.keys(PEEKS)) assert.ok(all.includes(MARK[app]), app + ' peek code is not in dist (marker ' + MARK[app] + ')');
  assert.ok(!/import\(["']\.\.\/[a-z]+\/peek\.js["']\)/.test(all), 'a peek is still imported from the source path');
});
