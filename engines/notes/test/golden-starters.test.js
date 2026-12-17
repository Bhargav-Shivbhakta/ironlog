// Golden: the starter lists are the live ones word for word, and expanding them gives the same items and sub-items as the live useStarter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { STARTERS, expand, fromTemplate, toTemplate } from '../starters.js';

const src = fs.readFileSync(new URL('../../../apps/checklist.html', import.meta.url), 'utf8'), have = /const STARTERS=\[/.test(src);
const LIVE = have ? JSON.parse(JSON.stringify(vm.runInNewContext('(' + src.slice(src.indexOf('const STARTERS=') + 'const STARTERS='.length, src.indexOf('];', src.indexOf('const STARTERS=')) + 1) + ')'))) : [];
// the live useStarter, copied from apps/checklist.html (read only), run on plain data
const liveUse = (s) => { const items = []; s.items.forEach((x) => { const p = x.split('|'), top = { id: 'i' + items.length, t: p[0], done: false, parent: null }; items.push(top); p.slice(1).forEach((c) => items.push({ id: 'i' + items.length, t: c, done: false, parent: top.id })); }); return items; };
test('the live starters are in the new list word for word, and expand to the same items', { skip: !have }, () => {
  assert.equal(LIVE.length, 3);
  LIVE.forEach((l, i) => { assert.equal(STARTERS[i].title, l.title); assert.deepEqual(STARTERS[i].items, l.items); assert.deepEqual(expand(STARTERS[i]).map(({ order, ...r }) => r), liveUse(l)); });
});
test('save as a template then use it: same text and shape, everything unticked, new ids', () => {
  const items = expand(STARTERS[0]).map((i, k) => ({ ...i, done: k % 2 === 0 })), tpl = toTemplate(items), back = fromTemplate(tpl, (k) => 'n' + k);
  assert.equal(back.length, items.length); back.forEach((b, k) => { assert.equal(b.t, items[k].t); assert.equal(b.done, false); assert.notEqual(b.id, items[k].id); });
  const kid = back.find((b) => b.parent); assert.ok(back.some((b) => b.id === kid.parent && !b.parent));
});
