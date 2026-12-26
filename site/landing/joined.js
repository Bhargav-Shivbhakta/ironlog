// "Already on the list" without asking the server (functions/ops/landing.js gives the same answer for a new and a listed address, so
// nobody can test whether an address is on the waitlist): this browser keeps a short hash of each address it sent, in localStorage
// `wrenna.waitlist.sent` (at most 10, never the address itself, never sent anywhere). The leave page (site/leave/) takes its hash out.
const KEY = 'wrenna.waitlist.sent';
async function hashOf(email) {
  try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(email).trim().toLowerCase())); return [...new Uint8Array(b)].slice(0, 8).map((x) => x.toString(16).padStart(2, '0')).join(''); } catch (_) { return null; }
}
const read = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (_) { return []; } };
const write = (a) => { try { localStorage.setItem(KEY, JSON.stringify(a.slice(-10))); } catch (_) { /* private mode */ } };
// before sending: was this address sent from here already?
export async function sentBefore(email) { const h = await hashOf(email); return !!h && read().includes(h); }
export async function remember(email) { const h = await hashOf(email); if (h) write([...read().filter((x) => x !== h), h]); }
export async function forget(email) { const h = await hashOf(email); if (h) write(read().filter((x) => x !== h)); }
