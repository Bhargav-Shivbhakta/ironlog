// Export (Must #10): the list and the history as CSV; same escaping as the Training export (quotes doubled, fields with , " or newline quoted).
const q = (v) => { v = v == null ? '' : String(v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
export const toCsv = (cols, rows) => [cols.join(',')].concat(rows.map((r) => cols.map((c) => q(r[c])).join(','))).join('\n') + '\n';
export const LINE_COLS = ['week', 'store', 'item', 'planned', 'bought', 'unit_price', 'total', 'date'];
export function linesCsv(lines, nameOf, storeOf) {
  return toCsv(LINE_COLS, lines.map((x) => ({ week: x.week, store: storeOf(x), item: nameOf(x), planned: x.plannedQty, bought: x.purchasedQty || 0, unit_price: x.actualPrice ?? x.unitPrice ?? 0, total: Math.round((x.purchasedQty || 0) * (x.actualPrice ?? x.unitPrice ?? 0) * 100) / 100, date: x.boughtAt || '' })));
}
export const PANTRY_COLS = ['product', 'on_hand', 'unit', 'location', 'use_by'];
export const pantryCsv = (rows) => toCsv(PANTRY_COLS, rows);
