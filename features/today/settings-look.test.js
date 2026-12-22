import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCss, glassOf, contrast, onLight, onDark, tintMode, PALETTES, PAIRS, WALLPAPERS, PHOTO } from './settings-look.js';

test('nothing chosen adds nothing; every palette, pair and wallpaper builds', () => {
  assert.equal(buildCss({}), '');
  assert.equal(PALETTES.length, 50); assert.equal(PAIRS.length, 8); assert.equal(WALLPAPERS.length, 10);
  for (const [id] of PALETTES) {
    const css = buildCss({ tint: id }), v = (k) => new RegExp(`--color-${k}:(#[0-9a-f]{6})`).exec(css)[1];
    for (const ink of ['ink', 'ink-2', 'ink-3']) for (const bg of ['bg', 'surface', 'fill']) assert.ok(contrast(v(ink), v(bg)) >= 4.5, `${id} ${ink} on ${bg} ${contrast(v(ink), v(bg)).toFixed(2)}`);
    assert.equal(tintMode(id), id.endsWith('dark') ? 'dark' : 'light');
  }
  for (const [id] of WALLPAPERS.slice(1)) assert.match(buildCss({ wallpaper: id }), /linear-gradient/);
  assert.ok(buildCss({ wallpaper: 'custom' }).includes(PHOTO));
});
test('glass and person colours stay readable whatever is picked', () => {
  const g = glassOf({ c1: '#ffffff', c2: '#ffff00', base: '#ffffff', gold: '#000000', op: 99, blur: -4 });
  assert.ok(contrast('#ffffff', g.base) >= 10); assert.ok(contrast('#ffffff', g.c1) >= 6); assert.ok(contrast('#000000', g.gold) >= 7); assert.equal(g.op, 14); assert.equal(g.blur, 0);
  for (const [, a, b] of PAIRS) for (const c of [a, b]) { assert.ok(contrast(onLight(c), '#ffffff') >= 4.5); assert.ok(contrast(onDark(c), '#000000') >= 4.5); }
});
