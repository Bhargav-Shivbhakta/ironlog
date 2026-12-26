// Launch A16 (2026-12-26): Skin's laptop page showed its title "Skin" twice (the shell's and its own) and two settings buttons (the gear tab and one
// on the right). One title, one settings control: the gear in the page tabs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../integration/app-entry.css', import.meta.url), 'utf8'), lap = readFileSync(new URL('./pages-lap.js', import.meta.url), 'utf8');
test('the shell title is hidden on the Skin and Pledge laptop pages, after the rule that shows it (same weight: the later rule wins)', () => {
  const show = css.indexOf('html[data-app-door] .content>.lt{display:flex'), hide = css.indexOf('html[data-app-door="skin"] .content>.lt,html[data-app-door="pledge"] .content>.lt{display:none}');
  assert.ok(show > 0 && hide > show, 'hide comes after show');
});
test('one settings control on the page: the gear tab', () => {
  assert.equal((lap.match(/tab\|settings/g) || []).length, 0, 'no extra settings button'); assert.match(lap, /\['settings', ic\('settings'\)/);
});
