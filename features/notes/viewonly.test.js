// A9: a list you may only look at is offered nothing that changes it (phone sheet and laptop pane both draw this)
const test = require('node:test'), assert = require('node:assert/strict');

test('view-only group list: no add, edit, tick or delete', async () => {
  const { noteSheet } = await import('./sheets.js');
  const item = { id: 'i1', t: 'Milk', done: false }, L = { id: 'l1', n: 'Flat shopping', kind: 'check', canWrite: false, items: [item] };
  const out = noteSheet({ by: new Map([['l1', L]]), people: [], engine: {}, nameOf: () => '' }, { id: 'l1' });
  const html = out.b + out.rows.map((r) => r.html()).join('');
  assert.match(html, /View only/); assert.match(html, /class="tick"[^>]* disabled/);
  assert.doesNotMatch(html, /nt\.(additem|edit|del|archive|title|kind|pin|clear|untick|hide)\b|<input|contenteditable/);
  assert.match(html, /nt\.sheet\|share\|l1/);
});
