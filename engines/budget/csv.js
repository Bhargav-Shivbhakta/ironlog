// CSV in and out (budget-ten #9 and #19, Must, no paid service). Import reads any bank's file: it finds the columns, remembers the mapping,
// reads dates and amounts in common shapes, and never adds the same row twice (even if the same file is imported again).
import { neutral } from '../../core/text/csv.js';   // formula starts neutralised (review L2)
export function parseCsv(text) {
  let s = String(text || '').replace(/^\uFEFF/, ''); if (!s.trim()) return [];
  const first = s.split(/\r?\n/)[0], delim = [',', ';', '\t'].map((d) => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === delim) { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some((x) => x.trim() !== '')) rows.push(row); row = []; }
    else cur += c;
  }
  row.push(cur); if (row.some((x) => x.trim() !== '')) rows.push(row);
  return rows;
}
const H = { date: /^(date|posted|posting date|transaction date|trans date|booking date|day)$/i, desc: /(description|details|memo|payee|merchant|narrative|name|reference|particulars)/i, amount: /^(amount|value|sum|amt|transaction amount)$/i,
  debit: /^(debit|withdrawal|withdrawals|money out|paid out|out)$/i, credit: /^(credit|deposit|deposits|money in|paid in|in)$/i, category: /^category$/i };
export function guessMapping(headers) {
  const h = headers.map((x) => String(x).trim()), idx = (re) => h.findIndex((x) => re.test(x)), m = { date: idx(H.date), desc: idx(H.desc), amount: idx(H.amount), debit: idx(H.debit), credit: idx(H.credit), category: idx(H.category) };
  if (m.date < 0) m.date = h.findIndex((x) => /date/i.test(x));
  return { ...m, ok: m.date >= 0 && (m.amount >= 0 || m.debit >= 0 || m.credit >= 0) };
}
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const iso = (y, m, d) => (y >= 1900 && m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate() ? `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : null);
// order: 'mdy' | 'dmy' (used only when the file is ambiguous)
export function parseDate(s, order = 'mdy') {
  s = String(s || '').trim(); let m;
  if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s))) return iso(+m[1], +m[2], +m[3]);
  if ((m = /^(\d{1,2})[-/. ]([A-Za-z]{3})[a-z]*[-/. ,]+(\d{2,4})/.exec(s))) return iso(+m[3] < 100 ? 2000 + +m[3] : +m[3], MON[m[2].toLowerCase()] || 0, +m[1]);
  if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/.exec(s))) { let a = +m[1], b = +m[2]; const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; if (a > 12) return iso(y, b, a); if (b > 12) return iso(y, a, b); return order === 'dmy' ? iso(y, b, a) : iso(y, a, b); }
  return null;
}
// "1,234.56", "1.234,56", "(12.00)", "12.00-", "$5", "5 CR" / "5 DR" -> a signed number (null if it is not a number)
export function parseAmount(s) {
  let t = String(s == null ? '' : s).trim(); if (!t) return null;
  let neg = /^\(.*\)$/.test(t) || /-\s*$/.test(t) || /^-/.test(t) || /\bDR\b/i.test(t);
  t = t.replace(/\b(CR|DR)\b/i, '').replace(/[()\s$£€¥₹+\-]|[A-Za-z]/g, '');
  if (!/\d/.test(t)) return null;
  const lc = t.lastIndexOf(','), ld = t.lastIndexOf('.');
  if (lc > ld) t = t.replace(/\./g, '').replace(',', '.'); else t = t.replace(/,/g, '');
  const v = parseFloat(t); if (!isFinite(v)) return null;
  return neg ? -v : v;
}
export const normText = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
export const rowKey = (date, amount, desc) => `${date}|${Math.round(Math.abs(amount) * 100)}|${normText(desc)}`;
// rows (arrays, header first) + mapping -> candidates {date, amount (positive), type, note, key, line}. outflow = 'negative' (usual) or 'positive' (credit-card files).
export function toCandidates(rows, map, { order = 'mdy', outflow = 'negative' } = {}) {
  const out = [], bad = [];
  rows.slice(1).forEach((r, i) => {
    const date = parseDate(r[map.date], order); let amt = null;
    if (map.amount >= 0) amt = parseAmount(r[map.amount]);
    else { const d = parseAmount(r[map.debit]), c = parseAmount(r[map.credit]); amt = d ? -Math.abs(d) : c ? Math.abs(c) : null; }
    if (!date || amt === null || amt === 0) { bad.push({ line: i + 2, reason: !date ? 'date' : 'amount' }); return; }
    if (map.amount >= 0 && outflow === 'positive') amt = -amt;
    const note = String(map.desc >= 0 ? r[map.desc] : '').trim();
    out.push({ date, amount: Math.abs(amt), type: amt < 0 ? 'expense' : 'income', note, key: rowKey(date, amt, note), line: i + 2, category: map.category >= 0 ? String(r[map.category] || '').trim() : '' });
  });
  return { rows: out, bad };
}
// Keep only the rows not already in the book. The same key may legitimately appear twice in a day (two coffees), so the n-th copy in the file
// is new only if the book holds fewer than n copies.
export function dedupe(candidates, existing) {
  const have = {}; existing.forEach((t) => { const k = t.importKey || rowKey(t.date, t.type === 'expense' ? -t.amount : t.amount, t.note); have[k] = (have[k] || 0) + 1; });
  const seen = {}, fresh = [], dup = [];
  candidates.forEach((c) => { seen[c.key] = (seen[c.key] || 0) + 1; (seen[c.key] <= (have[c.key] || 0) ? dup : fresh).push(c); });
  return { fresh, dup };
}
// -- export --
const cell = (v) => { const s = neutral(v); return /[",\n\r;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export const EXPORT_COLUMNS = ['date', 'type', 'amount', 'category', 'scope', 'paid_by', 'split_owed', 'settled', 'note'];
export function toCsv(rows, catName) {
  return [EXPORT_COLUMNS.join(',')].concat(rows.map((t) => [t.date, t.type, (Number(t.amount) || 0).toFixed(2), catName(t._scope || 'personal', t.categoryId), t._scope || 'personal', t.who || '',
    t.owedAmount == null ? '' : Number(t.owedAmount).toFixed(2), t.settled ? 'yes' : '', t.note || ''].map(cell).join(','))).join('\n') + '\n';
}
