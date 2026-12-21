'use strict';
// The old Grocery kept its eight-week cycle, its every-week list and its product defaults IN CODE (apps/grocery.html: SCHEDULE, TJ,
// PRODUCT_DEFAULTS, PRODUCT_MACROS), not in the data. The migration reads them from that file (the deployed old app), as plain data:
// each constant must be a pure literal (only strings, numbers, true/false/null, [], {} and keys); anything else stops the copy.
const fs = require('fs'), path = require('path'), vm = require('vm');
const FILE = path.join(__dirname, '..', '..', 'apps', 'grocery.html');

function endOfStatement(src, from) {          // the `;` that ends the statement at `from`: brackets balanced, strings skipped
  let depth = 0;
  for (let i = from; i < src.length; i++) {
    const c = src[i];
    if (c === "'" || c === '"' || c === '`') { for (i++; i < src.length && src[i] !== c; i++) if (src[i] === '\\') i++; continue; }
    if (c === '(' || c === '[' || c === '{') depth++; else if (c === ')' || c === ']' || c === '}') depth--;
    else if (c === ';' && depth === 0) return i;
  }
  throw new Error('grocery code: unbalanced');
}
function literal(src, name) {
  const m = new RegExp('(?:^|[\\n;}>])[ \\t]*const ' + name + '\\s*=').exec(src); if (!m) throw new Error('old app code: ' + name + ' not found');
  const start = m.index + m[0].length, text = src.slice(start, endOfStatement(src, start)).trim();
  const bare = text.replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"/g, '""');                       // strings out of the way
  if (/[A-Za-z_$][\w$]*\s*\(|=>|\bfunction\b|[A-Za-z_$][\w$]*\s*[.[]/.test(bare)) throw new Error('grocery code: ' + name + ' is not a plain literal');
  if (/(^|[^\w$"])(?!true\b|false\b|null\b)[A-Za-z_$][\w$]*(?=\s*[,\]}])/.test(bare.replace(/[A-Za-z_$][\w$-]*\s*:/g, '""')))  throw new Error('grocery code: ' + name + ' refers to another name');
  return JSON.parse(JSON.stringify(vm.runInNewContext('(' + text + ')', Object.create(null), { timeout: 1000 })));      // plain data in this realm
}
// { schedule: {week: [{p, q}]}, everyWeek: [{p, q}], defaults, macros } (the shapes engines/grocery reads: lines.js weekFromCycle)
function groceryCode(file = FILE) {
  const src = fs.readFileSync(file, 'utf8');
  const pairs = (a) => (a || []).map(([p, q]) => ({ p, q }));
  const SCHEDULE = literal(src, 'SCHEDULE'), TJ = literal(src, 'TJ');
  const schedule = {}; for (const k of Object.keys(SCHEDULE)) schedule[k] = pairs(SCHEDULE[k]);
  return { schedule: JSON.parse(JSON.stringify(schedule)), everyWeek: JSON.parse(JSON.stringify(pairs(TJ))), defaults: JSON.parse(JSON.stringify(literal(src, 'PRODUCT_DEFAULTS'))), macros: JSON.parse(JSON.stringify(literal(src, 'PRODUCT_MACROS'))) };
}
module.exports = { groceryCode, literal };
