// A9, strict: while the partner's lists are on screen (Switch person), nothing that makes a list, a note or a template is offered
const test = require('node:test'), assert = require('node:assert/strict');
const CREATE = /nt\.(new|tpl\b|tpl\.save|tpl\||add\||jot\||importfiles)|\[ \] (for a )?new list/;

test('partner view: no New, no template, no import, no add box on their list', async () => {
  const { NW } = await import('./views.js'); const { allSheet } = await import('./sheets.js'); const { notesMenuHTML } = await import('./menus.js'); const { SHEETS2 } = await import('./sheets2.js');
  const theirs = { id: 't', n: 'Errands', kind: 'check', theirs: 'sam', canWrite: false, items: [{ id: 'i', t: 'Post', done: false }] };
  const engine = { rowsOf: () => [], hiddenCount: () => 0, tags: () => [], bin: () => [], archived: () => [], search: () => [], totals: () => null };
  const V = (who, cur, lists) => ({ who, cur, lists, me: 'alex', today: '2026-12-14', switchOn: true, people: [{ id: 'alex', name: 'Alex' }, { id: 'sam', name: 'Sam' }], nameOf: () => 'Sam', initial: () => 'S', counts: { lists: 1, notes: 0, bin: 0, archived: 0 }, engine });
  const screens = (v) => ['S', 'M', 'L', 'T', 'W'].map((s) => NW[s](v)).join('') + allSheet(v, {}).b + notesMenuHTML(v, { type: 'more', x: 0, y: 0 }) + notesMenuHTML(v, { type: 'lapmore', x: 0, y: 0 }) + SHEETS2.io(v, {}).b;
  for (const v of [V('sam', theirs, [theirs]), V('sam', null, [])]) assert.doesNotMatch(screens(v), CREATE);
  const mine = { id: 'm', n: 'Shop', kind: 'check', canWrite: true, share: 'me', items: [] };
  assert.match(screens(V(null, mine, [mine])), /nt\.new[\s\S]*/); assert.match(screens(V(null, null, [])), /nt\.new"/);
});
