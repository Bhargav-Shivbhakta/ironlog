// Receipt reading, client side, complete (budget-ten #7). A photo goes to the server adapter (functions/adapters/receipts), which reads it with a vision model,
// returns the shop, date, total and lines, and deletes the photo. We turn that into ONE review transaction with its lines; the person confirms.
import { safeCall, plain } from './errors.js';
export const MAX_BYTES = 8 * 1024 * 1024;
export const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
export function checkPhoto(file) {
  if (!file || !TYPES.includes(String(file.type).toLowerCase())) return plain('bad-type');
  if (file.size > MAX_BYTES) return plain('too-large');
  return null;
}
const cents = (v) => Math.round(Number(v) * 100);
// the server's answer, checked: a total, a date that is a date, lines that are numbers. Warns when lines and total disagree (never silently "fixes" it).
export function cleanReceipt(r, { today, currency = 'USD' } = {}) {
  const total = Number(r && r.total); if (!(total > 0)) return { error: plain('unreadable') };
  const lines = (r.lines || []).map((l) => ({ name: String(l.name || '').slice(0, 80), amount: Number(l.amount) || 0, qty: Number(l.qty) || 1 })).filter((l) => l.name && l.amount !== 0);
  const sum = lines.reduce((s, l) => s + cents(l.amount), 0), warnings = [];
  if (lines.length && Math.abs(sum - cents(total)) > Math.max(2, cents(total) * 0.02)) warnings.push('The lines do not add up to the total. Check the total.');
  const date = /^\d{4}-\d{2}-\d{2}$/.test(r.date || '') && r.date <= today ? r.date : today;
  if (date !== r.date) warnings.push('The date was not clear, so today is used.');
  if (r.currency && r.currency !== currency) warnings.push(`The receipt is in ${r.currency}.`);
  return { store: String(r.store || '').slice(0, 80), date, total, currency: r.currency || currency, lines, warnings, confidence: typeof r.confidence === 'number' ? r.confidence : null };
}
export function receiptTxn(c, { id, now }) { return { id, amount: c.total, type: 'expense', categoryId: '', who: null, date: c.date, note: c.store || 'Receipt', createdAt: now, status: 'review', source: 'receipt', lines: c.lines, currency: c.currency }; }
export function createReceiptClient({ call, today, now = Date.now, ids }) {
  return {
    async config() { const r = await safeCall(call, 'receipts.config', {}); return r.ok ? { enabled: !!r.enabled, capLeft: r.capLeft == null ? null : r.capLeft } : { enabled: false, error: r.error }; },
    // photo: {type, size, base64}; returns {ok, receipt, txn, warnings} or {ok:false, error}. Typing the total stays the fallback.
    async read(photo, { currency } = {}) {
      const bad = checkPhoto(photo); if (bad) return { ok: false, error: bad };
      const r = await safeCall(call, 'receipts.read', { image: photo.base64, mime: photo.type, currency });
      if (!r.ok) return r;
      const c = cleanReceipt(r.receipt, { today: today(), currency }); if (c.error) return { ok: false, error: c.error };
      return { ok: true, receipt: c, warnings: c.warnings, txn: receiptTxn(c, { id: ids(), now: now() }) };
    },
  };
}
