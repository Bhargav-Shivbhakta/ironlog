// CSV formula neutralising, shared by every export (security review L2; C-1: one copy). A spreadsheet runs a cell as a formula when its
// first character is = + - or @, and some also when it starts with a tab or a carriage return, or when spaces or quotes come first
// (`  =1+1`, `"=1+1`). Such a cell gets a leading apostrophe, so the spreadsheet shows it as text. A plain number ("-15.49", "+3") is no
// formula and stays a number, so amounts and weights still add up after an export.
const RISKY = /^[\s"']*[=+\-@]|^[\t\r]/;
const NUMBER = /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/;

// the text of one cell with any formula start neutralised (no quoting: each exporter quotes in its own way)
export function neutral(v) {
  if (v == null) return '';
  const s = String(v);
  if (typeof v === 'number' || typeof v === 'bigint' || typeof v === 'boolean' || NUMBER.test(s)) return s;
  return RISKY.test(s) ? "'" + s : s;
}
// one cell, neutralised and quoted when it holds a quote, a comma, a semicolon or a line break (RFC 4180)
export const csvCell = (v) => { const s = neutral(v); return /[",;\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
// one cell, neutralised and always quoted
export const csvQuoted = (v) => '"' + neutral(v).replace(/"/g, '""') + '"';
