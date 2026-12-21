// OFX / QFX and QIF import (budget-ten Must 2): the other two files banks and money programs hand out besides CSV.
// Both give the same candidates as toCandidates in csv.js ({date, amount (positive), type, note, key, line, category}), so the same duplicate check
// (dedupe) and the same Review step apply. A file is only read, never run; unknown lines are skipped, and what cannot be read is counted in `bad`.
import { parseDate, parseAmount, rowKey } from './csv.js';

// 'ofx' | 'qif' | 'csv' from the first lines of the text
export function detectFormat(text) {
  const t = String(text || '').replace(/^\uFEFF/, '').trimStart(), head = t.slice(0, 2000);
  if (/^OFXHEADER|<OFX[\s>]/i.test(head) || /<STMTTRN>/i.test(t)) return 'ofx';
  if (/^!Type:|^!Account|^!Option/i.test(head) && /^\^\s*$/m.test(t)) return 'qif';
  if (/^D.+\r?\n(?:[^\n]*\r?\n)*?\^/m.test(head) && /^T[-+\d(]/m.test(head)) return 'qif';
  return 'csv';
}
// DTPOSTED: 20261231, 20261231120000, 20261231120000.000[-5:EST]; the day is the day written (no time zone shift)
export const ofxDate = (s) => { const m = /^(\d{4})(\d{2})(\d{2})/.exec(String(s || '').trim()); return m ? parseDate(`${m[1]}-${m[2]}-${m[3]}`) : null; };
const tag = (block, name) => { const m = new RegExp('<' + name + '>([^<\\r\\n]*)', 'i').exec(block); return m ? decode(m[1].trim()) : ''; };
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'");
export function parseOfx(text) {
  const s = String(text || ''), out = [], bad = [], cur = (/<CURDEF>\s*([A-Za-z]{3})/i.exec(s) || [])[1] || '', blocks = s.split(/<STMTTRN>/i).slice(1);
  blocks.forEach((raw, i) => {
    const b = raw.split(/<\/STMTTRN>/i)[0], date = ofxDate(tag(b, 'DTPOSTED') || tag(b, 'DTUSER')), amt = parseAmount(tag(b, 'TRNAMT'));
    if (!date || amt === null || amt === 0) { bad.push({ line: i + 1, reason: !date ? 'date' : 'amount' }); return; }
    const name = tag(b, 'NAME') || tag(b, 'PAYEE'), memo = tag(b, 'MEMO'), note = (name && memo && !memo.toLowerCase().includes(name.toLowerCase()) ? name + ' · ' + memo : name || memo).trim();
    out.push({ date, amount: Math.abs(amt), type: amt < 0 ? 'expense' : 'income', note, key: rowKey(date, amt, note), line: i + 1, category: '', fitid: tag(b, 'FITID') });
  });
  return { rows: out, bad, currency: cur.toUpperCase() };
}
// QIF: records end with ^; D date, T amount, P payee, M memo, L category. `order`: 'mdy' or 'dmy' for a date like 03/04/2026
export function parseQif(text, { order = 'mdy' } = {}) {
  const out = [], bad = []; let r = {}, n = 0;
  const flush = () => {
    if (!Object.keys(r).length) return; n++;
    const date = r.D ? parseDate(r.D.replace(/'\s*(\d{2})$/, '/20$1').replace(/\s+/g, ''), order) : null, amt = parseAmount(r.T !== undefined ? r.T : r.U);
    if (!date || amt === null || amt === 0) bad.push({ line: n, reason: !date ? 'date' : 'amount' });
    else { const note = ((r.P || '') + (r.M && !(r.P || '').toLowerCase().includes(r.M.toLowerCase()) ? (r.P ? ' · ' : '') + r.M : '')).trim(); out.push({ date, amount: Math.abs(amt), type: amt < 0 ? 'expense' : 'income', note, key: rowKey(date, amt, note), line: n, category: (r.L || '').trim() }); }
    r = {};
  };
  for (const line of String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (!line) continue; if (line[0] === '!') { flush(); continue; } if (line[0] === '^') { flush(); continue; }
    const k = line[0], v = line.slice(1); if (/[DTUPML]/.test(k) && r[k] === undefined) r[k] = v.trim();
  }
  flush();
  return { rows: out, bad, currency: '' };
}
