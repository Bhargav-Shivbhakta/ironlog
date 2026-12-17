// Apple Pay / Wallet capture through an iPhone Shortcut (budget-ten #8). The Shortcut's "When I tap a card" automation posts the shop, the amount and the card
// to a personal link; the purchase lands in the review queue for one tap. No bank login, no paid service.
// STUB: this is the request handler as a pure function. The real endpoint is a Cloud Function that calls it (server not built).
// NOT PROVEN: whether an iPhone Wallet automation can feed a Shortcut on every purchase must be tried on a real iPhone (budget-next.md, budget-ten.md risks).
export const SHORTCUT_ON = true;                           // the handler works; nothing is deployed behind it yet
const RATE = { perMinute: 6, perDay: 200 };
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export async function sha256Hex(text) { return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))); }
export const makeToken = () => hex(crypto.getRandomValues(new Uint8Array(24)));       // shown once to the person; only its hash is kept
const clean = (s, max) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
export function parsePayload(body) {
  let b = body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch { return { error: 'Not JSON' }; } }
  if (!b || typeof b !== 'object') return { error: 'Empty' };
  const raw = String(b.amount == null ? '' : b.amount).replace(/[^0-9.,\-]/g, ''), t = raw.lastIndexOf(',') > raw.lastIndexOf('.') ? raw.replace(/\./g, '').replace(',', '.') : raw.replace(/,/g, '');
  const amount = Math.abs(parseFloat(t));
  if (!isFinite(amount) || amount <= 0 || amount > 1e7) return { error: 'No amount' };
  const merchant = clean(b.merchant || b.name, 80); if (!merchant) return { error: 'No shop name' };
  return { token: clean(b.token, 128), amount: Math.round(amount * 100) / 100, merchant, card: clean(b.card, 40), currency: /^[A-Za-z]{3}$/.test(b.currency || '') ? b.currency.toUpperCase() : null };
}
// deps: {find(tokenHash) -> {scope, ...} | null, recent(tokenHash) -> [timestamps], today, now, id()}; returns {status, body, record?}
export async function handleShortcut(req, deps) {
  if (!SHORTCUT_ON) return { status: 503, body: { ok: false, error: 'off' } };
  if (req.method !== 'POST') return { status: 405, body: { ok: false, error: 'POST only' } };
  const p = parsePayload(req.body); if (p.error) return { status: 400, body: { ok: false, error: p.error } };
  const h = p.token ? await sha256Hex(p.token) : '', who = h && await deps.find(h);
  if (!who) return { status: 401, body: { ok: false, error: 'Unknown link' } };                      // same answer for every bad token
  const recent = (await deps.recent(h)).filter((t) => deps.now - t < 86400000);
  if (recent.filter((t) => deps.now - t < 60000).length >= RATE.perMinute || recent.length >= RATE.perDay) return { status: 429, body: { ok: false, error: 'Too many' } };
  if ((await deps.dupes(h, p, deps.now))) return { status: 200, body: { ok: true, duplicate: true } };   // Wallet can fire twice for one tap
  const record = { id: deps.id(), amount: p.amount, type: 'expense', categoryId: '', who: null, date: deps.today, note: p.merchant, createdAt: deps.now, status: 'review', source: 'shortcut', card: p.card || undefined, currency: p.currency || undefined };
  return { status: 200, body: { ok: true, queued: true }, record, scope: who.scope || 'personal', owner: who };
}
export const SETUP_STEPS = ['Open Shortcuts, then Automation, then New Automation, then Transaction.', 'Choose the card, then "Run Immediately".', 'Add the action "Get Contents of URL": Method POST, your personal link, body JSON with token, merchant, amount and card.', 'Tap Done. Your next tap-to-pay appears in Budget\'s review queue.'];
