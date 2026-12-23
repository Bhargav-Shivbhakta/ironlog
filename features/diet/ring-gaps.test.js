// Rating 2026-12-23, Diet: planned meals drawn as solid grey arcs read as "eaten" at a glance; and the first paint is one chunk (no computed import in widget.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('./diet-widget.css', import.meta.url), 'utf8');
const width = (sel) => { const m = css.match(new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{[^}]*stroke-width:(\\d+)')); return m ? +m[1] : null; };
test('the ring by meal: eaten is the thick app-colour arc, planned and skipped are a thin outline, the next meal is a thin app-colour outline', () => {
  const eaten = width('.dr circle'), plan = width('.dr .dr-seg.plan circle:first-child,.dr .dr-seg.skip circle:first-child'), next = width('.dr .dr-seg.plan.next circle:first-child');
  assert.equal(eaten, 14); assert.ok(plan && plan <= eaten / 2, 'planned is at most half as thick as eaten'); assert.ok(next > plan && next < eaten);
  assert.match(css, /\.dr-seg\{stroke:var\(--color-graphic\)/); assert.match(css, /\.dr-seg\.plan,\.dr-seg\.skip\{stroke:var\(--color-line-strong\)\}/); assert.match(css, /\.dr-seg\.plan\.next\{stroke:var\(--color-graphic\)\}/);
  assert.doesNotMatch(css, /\.dr-seg\.plan[^{]*\{stroke:var\(--color-ink-3\)/, 'planned is no longer the dark grey of a full arc');
});
test('widget.js loads its parts by literal paths, so the release build keeps the first paint in one chunk', () => {
  const src = fs.readFileSync(new URL('./widget.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /import\(\s*['"]\.\/['"]\s*\+/); assert.match(src, /const PARTS = \[\(\) => import\('\.\/sheets-day\.js'\)/);
  for (const f of ['sheets-day', 'sheets-log', 'sheets-plan', 'sheets-app', 'why', 'insights', 'actions-log', 'cook-app', 'meals-app', 'actions-app', 'more', 'desktop', 'desk-views']) assert.match(src, new RegExp(`import\\('\\./${f}\\.js'\\)`), f);
});
