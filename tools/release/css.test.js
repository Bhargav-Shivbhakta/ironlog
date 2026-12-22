import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { purge, splitLooks, nodes, classesOf, flatNames } = createRequire(import.meta.url)('./css.js');

test('nodes reads rules, at-rules with nested blocks, and strings that hold braces', () => {
  const n = nodes('a{color:red}@media (min-width:1px){.b{x:y}.c{z:w}}.d::after{content:"}{"}');
  assert.deepEqual(n.map((x) => x.pre.trim()), ['a', '@media (min-width:1px)', '.d::after']); assert.equal(n[2].body, 'content:"}{"');
});
test('classesOf ignores attribute values and strings', () => assert.deepEqual(classesOf('.a .b[data-x=".c"]:hover>.d'), ['a', 'b', 'd']));
test('purge drops a selector whose class nothing uses, keeps the rest of a list, and drops empty rules and at-rules', () => {
  const css = '.used{a:b}.gone{c:d}.used,.gone2{e:f}@media (x){.gone3{g:h}}@media (y){.used{i:j}}body{k:l}:root{--m:n}@keyframes k{from{o:p}}';
  const out = purge(css, 'class="used"').css;
  assert.equal(out, '.used{a:b}.used{e:f}@media (y){.used{i:j}}body{k:l}:root{--m:n}@keyframes k{from{o:p}}');
});
test('purge keeps a class built from a prefix in code (\'btn--\' + kind, `chip-${x}`), and attribute-only selectors', () => {
  const corpus = "const a = 'btn--' + kind; const b = `chip-${x}`;";
  const out = purge('.btn--primary{a:b}.chip-on{c:d}.other-one{e:f}[data-x]{g:h}', corpus).css;
  assert.equal(out, '.btn--primary{a:b}.chip-on{c:d}[data-x]{g:h}');
});
test('splitLooks moves only custom-property rules of one look; :not, mixed looks and real declarations stay', () => {
  const css = '[data-look=almanac]{--a:1;--b:2}[data-look=daylight] .x{--c:3}[data-look=almanac] .y{color:red}[data-look=precision]:not([data-look=daylight]){--d:4}[data-look=almanac],[data-look=daylight]{--e:5}@media (prefers-contrast:more){[data-look=almanac]{--f:6}}.z{--g:7}';
  const { common, looks } = splitLooks(css);
  assert.equal(looks.almanac, '[data-look=almanac]{--a:1;--b:2}@media (prefers-contrast:more){[data-look=almanac]{--f:6}}'); assert.equal(looks.daylight, '[data-look=daylight] .x{--c:3}');
  assert.equal(common, '[data-look=almanac] .y{color:red}[data-look=precision]:not([data-look=daylight]){--d:4}[data-look=almanac],[data-look=daylight]{--e:5}.z{--g:7}');
});

test('flat copies of feature stylesheets are unique by path: a shared file name takes its folder', () => {
  assert.deepEqual(flatNames(['features/grocery/laptop.css', 'features/calendar/laptop.css', 'features/todo/todo.css', 'features/grocery/shop/laptop.css']),
    { 'features/grocery/laptop.css': 'grocery-laptop.css', 'features/calendar/laptop.css': 'calendar-laptop.css', 'features/todo/todo.css': 'todo.css', 'features/grocery/shop/laptop.css': 'grocery-shop-laptop.css' });
  assert.throws(() => flatNames(['features/a/b-c.css', 'features/a-b/c.css', 'features/x/b-c.css', 'features/y/c.css']), /flat name/);
});

test('splitConditional: dark and other-look rules leave the base; each extra replays its tail in source order; :not() is no condition', () => {
  const { splitConditional, conditionOf } = createRequire(import.meta.url)('./css.js'), of = (css) => conditionOf(nodes(css)[0]);
  assert.equal(of('[data-theme=dark] .a,[data-theme=auto] .b{c:d}'), 'dark');
  assert.equal(of('@media (prefers-color-scheme:dark){[data-theme=auto] .a{c:d}}'), 'dark');
  assert.equal(of('[data-look=daylight][data-theme=dark] .a{c:d}'), 'daylight');
  assert.equal(of('[data-look]:not([data-theme=dark]) .a{c:d}'), null);
  assert.equal(of('[data-look=almanac] .a,.a{c:d}'), null);
  assert.equal(of(':root,[data-theme=light]{c:d}'), null);
  const r = splitConditional('.a{x:1}[data-look=almanac] .a{x:2}.b{x:3}[data-look=daylight] .a{x:4}[data-theme=dark] .a{x:5}.c{x:6}');
  assert.equal(r.base, '.a{x:1}.b{x:3}.c{x:6}');
  assert.equal(r.extras.almanac, '[data-look=almanac] .a{x:2}.b{x:3}[data-theme=dark] .a{x:5}.c{x:6}');
  assert.equal(r.extras.daylight, '[data-look=daylight] .a{x:4}[data-theme=dark] .a{x:5}.c{x:6}');
  assert.equal(r.extras.dark, '[data-theme=dark] .a{x:5}.c{x:6}');
});
