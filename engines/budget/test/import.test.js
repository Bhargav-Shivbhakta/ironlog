import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectFormat, parseOfx, parseQif, ofxDate } from '../ofx.js';
import { dedupe, rowKey } from '../csv.js';

const OFX1 = `OFXHEADER:100
DATA:OFXSGML
VERSION:102

<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><CURDEF>EUR<BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261203120000.000[-5:EST]<TRNAMT>-23.40<FITID>A1<NAME>CORNER MARKET<MEMO>card 1234</STMTTRN>
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261205<TRNAMT>2,100.00<FITID>A2<NAME>PAYROLL</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261299<TRNAMT>-5.00<FITID>A3<NAME>BAD DATE</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261206<TRNAMT>0.00<FITID>A4<NAME>ZERO</STMTTRN>
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;
const OFX2 = `<?xml version="1.0"?><OFX><CREDITCARDMSGSRSV1><CCSTMTTRNRS><CCSTMTRS><CURDEF>USD</CURDEF><BANKTRANLIST><STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20261210</DTPOSTED><TRNAMT>-12.5</TRNAMT><FITID>X</FITID><NAME>Coffee &amp; Co</NAME></STMTTRN></BANKTRANLIST></CCSTMTRS></CCSTMTTRNRS></CREDITCARDMSGSRSV1></OFX>`;
const QIF = `!Type:Bank
D12/03/2026
T-23.40
PCorner Market
LGroceries
^
D12/05'26
T2,100.00
PPayroll
^
D13/45/2026
T-5
PBad
^
`;

test('format detection: OFX (SGML and XML), QIF, CSV', () => {
  assert.equal(detectFormat(OFX1), 'ofx'); assert.equal(detectFormat(OFX2), 'ofx'); assert.equal(detectFormat(QIF), 'qif');
  assert.equal(detectFormat('Date,Description,Amount\n2026-12-01,Tea,-3'), 'csv'); assert.equal(detectFormat(''), 'csv');
});
test('OFX v1 (SGML): money out is spending, money in is income, bad rows are counted, memo joins the name, currency is read', () => {
  const r = parseOfx(OFX1);
  assert.equal(r.currency, 'EUR'); assert.equal(r.rows.length, 2); assert.equal(r.bad.length, 2);
  assert.deepEqual(r.rows.map((x) => [x.date, x.amount, x.type]), [['2026-12-03', 23.4, 'expense'], ['2026-12-05', 2100, 'income']]);
  assert.equal(r.rows[0].note, 'CORNER MARKET · card 1234'); assert.equal(r.rows[0].fitid, 'A1');
});
test('OFX v2 (XML): entities decoded, credit-card statements read the same', () => {
  const r = parseOfx(OFX2); assert.equal(r.rows.length, 1); assert.equal(r.rows[0].note, 'Coffee & Co'); assert.equal(r.rows[0].amount, 12.5); assert.equal(r.currency, 'USD');
});
test('OFX date keeps the written day (no time zone shift)', () => { assert.equal(ofxDate('20261231235959.000[-8:PST]'), '2026-12-31'); assert.equal(ofxDate('20260229'), null); assert.equal(ofxDate(''), null); });
test('QIF: dates in 12/05\'26 form, mdy and dmy, category kept, bad rows counted', () => {
  const r = parseQif(QIF); assert.equal(r.rows.length, 2); assert.equal(r.bad.length, 1);
  assert.deepEqual(r.rows.map((x) => [x.date, x.amount, x.type, x.category]), [['2026-12-03', 23.4, 'expense', 'Groceries'], ['2026-12-05', 2100, 'income', '']]);
  assert.equal(parseQif('D03/04/2026\nT-1\nPx\n^\n', { order: 'dmy' }).rows[0].date, '2026-04-03');
});
test('the same duplicate check as CSV: importing the same OFX twice adds nothing; a CSV of the same row is also a duplicate', () => {
  const c = parseOfx(OFX1).rows, first = dedupe(c, []); assert.equal(first.fresh.length, 2);
  const have = first.fresh.map((x) => ({ date: x.date, type: x.type, amount: x.amount, note: x.note, importKey: x.key })); const again = dedupe(parseOfx(OFX1).rows, have);
  assert.equal(again.fresh.length, 0); assert.equal(again.dup.length, 2);
  assert.equal(rowKey('2026-12-03', -23.4, 'CORNER MARKET · card 1234'), c[0].key);
});
test('garbage never throws', () => { assert.deepEqual(parseOfx('<<<>>>').rows, []); assert.deepEqual(parseQif('^^^\n!x\nZ\n').rows, []); });
