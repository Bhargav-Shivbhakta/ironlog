// The waitlist CSV: a cell a spreadsheet could run as a formula is neutralised. node --test admin/pages/waitlist.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
const { csvCell } = await import('./waitlist.js').catch(() => ({}));
test('csvCell: formulas, tabs, line breaks, control and bidi characters', { skip: !csvCell && 'waitlist.js needs a browser' }, () => {
  for (const x of ['=1+1', '+1', '-1', '@SUM(A1)', ' =1', '"=1', "'=1", 'a\tb', 'a\rb', 'a\nb']) assert.ok(csvCell(x).startsWith(`"'`), x);
  assert.equal(csvCell('sam@example.test'), '"sam@example.test"');
  assert.equal(csvCell('a"b'), '"a""b"');
  assert.doesNotMatch(csvCell('a\u202eb\u0000c'), /[\u202e\u0000]/);
});
