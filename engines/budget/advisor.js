// Advisor link (budget-ten #22): a read-only page for an accountant or a friend, with only the categories you pick, an optional tax summary, and an end date
// (7 days by default, at most 30). The link holds a long random token; only its SHA-256 is kept by us and by the server. One tap revokes it.
// The server (adapter `advisor`) hosts the snapshot and answers by token; the pure parts (what goes in, the token, the expiry, the page) live here.
import { aggregate } from './reviews.js';
import { catLookup } from './month.js';
import { monthKey, ymAdd, pad2 } from './dates.js';
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100, DAY = 86400000;
export const DEFAULT_DAYS = 7, MAX_DAYS = 30;
export const newToken = (rand = (n) => crypto.getRandomValues(new Uint8Array(n))) => Array.from(rand(24), (b) => b.toString(16).padStart(2, '0')).join('');
// SHA-256: the browser's own when the page is secure (https), else a small pure version, so the same hash comes out everywhere
function sha256(bytes) {
  const K = [], H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]; for (let i = 2, c = 0; c < 64; i++) { let p = true; for (let j = 2; j * j <= i; j++) if (i % j === 0) { p = false; break; } if (p) K[c++] = (Math.cbrt(i) % 1 * 4294967296) | 0; }
  const l = bytes.length, w = new Uint8Array(((l + 9 + 63) >> 6) << 6); w.set(bytes); w[l] = 0x80; const dv = new DataView(w.buffer); dv.setUint32(w.length - 4, l * 8 >>> 0); dv.setUint32(w.length - 8, Math.floor(l / 536870912));
  const r = (x, n) => (x >>> n) | (x << (32 - n)), W = new Array(64);
  for (let o = 0; o < w.length; o += 64) { for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4); for (let i = 16; i < 64; i++) { const a = r(W[i - 15], 7) ^ r(W[i - 15], 18) ^ (W[i - 15] >>> 3), b = r(W[i - 2], 17) ^ r(W[i - 2], 19) ^ (W[i - 2] >>> 10); W[i] = (W[i - 16] + a + W[i - 7] + b) | 0; }
    let [a, b, c, d, e, f, g, h] = H; for (let i = 0; i < 64; i++) { const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0; h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0; }
    [a, b, c, d, e, f, g, h].forEach((v, i) => { H[i] = (H[i] + v) | 0; }); }
  return H.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}
export async function hashToken(token) { const bytes = new TextEncoder().encode(String(token)); if (globalThis.crypto && crypto.subtle) { const d = await crypto.subtle.digest('SHA-256', bytes); return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join(''); } return sha256(bytes); }
export const sha256Plain = sha256;
export const expiryFor = (now, days = DEFAULT_DAYS) => now + Math.min(MAX_DAYS, Math.max(1, Math.round(Number(days) || DEFAULT_DAYS))) * DAY;
// what the advisor can see: monthly totals of the chosen categories only (no notes, no payer names, no accounts, no balances), and the saved tax return if you add it
export function snapshot(book, today, me, { cats = [], months = 12, tax = false, label = '' } = {}) {
  const A = aggregate(book, me), cl = catLookup(book), want = new Set(cats), y = +today.slice(0, 4), m0 = +today.slice(5, 7) - 1, rows = [];
  for (let i = months - 1; i >= 0; i--) { const [ty, tm] = ymAdd(y, m0, -i), k = ty + '-' + pad2(tm + 1), a = A[k], by = {}; if (a) Object.entries(a.cats).forEach(([c, v]) => { if (want.has(c)) by[c] = r2(v); }); rows.push({ month: k, cats: by }); }
  const names = {}; cats.forEach((c) => { const i = c.indexOf(':'); names[c] = cl.name(c.slice(0, i), c.slice(i + 1)); });
  const ret = tax ? [...((book.personal && book.personal.taxReturns) || [])].sort((a, b) => (b.year || 0) - (a.year || 0))[0] : null;
  return { v: 1, label: String(label).slice(0, 60), asOf: today, names, rows, tax: ret ? { year: ret.year, filing: ret.filing, totalTax: r2(ret.totalTax), balance: r2(ret.balance) } : null };
}
// one link record, kept in the Budget settings (never the token itself)
export async function makeLink({ token, now, days, cats, months, tax, label, id }) { return { id, label: String(label || 'Advisor').slice(0, 60), tokenHash: await hashToken(token), createdAt: now, expiresAt: expiryFor(now, days), revoked: false, cats, months: months || 12, tax: !!tax }; }
// the server and the page both call this with the hash of the token in the URL
export function check(link, tokenHash, now) {
  if (!link || link.tokenHash !== tokenHash) return { ok: false, code: 'invalid' };
  if (link.revoked) return { ok: false, code: 'revoked' };
  if (now >= link.expiresAt) return { ok: false, code: 'expired' };
  return { ok: true, daysLeft: Math.max(0, Math.ceil((link.expiresAt - now) / DAY)) };
}
export const state = (link, now) => (link.revoked ? 'revoked' : now >= link.expiresAt ? 'expired' : 'live');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// the read-only page body the server serves (escaped; no script, no links out)
export function viewHtml(s, fmt = (v) => String(v)) {
  const ids = Object.keys(s.names), head = `<tr><th scope="col">Month</th>${ids.map((c) => `<th scope="col">${esc(s.names[c])}</th>`).join('')}</tr>`;
  return `<h1>${esc(s.label || 'Spending summary')}</h1><p>Read-only. As of ${esc(s.asOf)}.</p><table class="cmpt"><thead>${head}</thead><tbody>${s.rows.map((r) => `<tr><th scope="row">${esc(r.month)}</th>${ids.map((c) => `<td>${r.cats[c] == null ? '' : esc(fmt(r.cats[c]))}</td>`).join('')}</tr>`).join('')}</tbody></table>` + (s.tax ? `<p>Tax ${esc(s.tax.year)}: about ${esc(fmt(s.tax.totalTax))}. Estimate, not advice.</p>` : '');
}
