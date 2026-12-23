// Lock Budget with Face ID (or the phone's fingerprint or passcode): Settings › Budget › Lock with Face ID (LAUNCH must-have, CEO 2026-12-23).
// It is a privacy screen on this device, not account security: the phone's own check (WebAuthn, a platform authenticator with user verification)
// opens Budget for this visit. Nothing leaves the device: the key the phone made stays in it, and this keeps only that key's id here (localStorage).
// Budget locks again when the app has been out of sight for a minute, and every time the app starts.
import { BRAND } from '../../core/brand.js';
const KEY = 'budget.lock', OPEN = 'budget.unlocked', AWAY_MS = 60000;
const ls = () => { try { return globalThis.localStorage || null; } catch { return null; } };
const ss = () => { try { return globalThis.sessionStorage || null; } catch { return null; } };
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const rnd = (n) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return a; };
const listeners = new Set();
const tell = () => { for (const f of listeners) { try { f(); } catch { /* one listener */ } } };

export function lockId() { try { const v = JSON.parse((ls() && ls().getItem(KEY)) || 'null'); return v && v.id ? v.id : null; } catch { return null; } }
export const isOn = () => !!lockId();
export const isLocked = () => isOn() && !(ss() && ss().getItem(OPEN) === '1');
export const onChange = (f) => { listeners.add(f); return () => listeners.delete(f); };
// can this phone or computer do it? (a built-in Face ID, Touch ID, fingerprint or Windows Hello)
export async function supported() {
  try { return !!(globalThis.PublicKeyCredential && navigator.credentials && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { return false; }
}
function opened(yes) { const s = ss(); if (s) { if (yes) s.setItem(OPEN, '1'); else s.removeItem(OPEN); } tell(); }
// switch it on: the phone asks for Face ID once to make its key
export async function enable() {
  if (!(await supported())) return { ok: false, error: 'This phone cannot lock Budget with Face ID.' };
  try {
    const c = await navigator.credentials.create({ publicKey: { challenge: rnd(32), rp: { name: BRAND.name }, user: { id: rnd(16), name: 'Budget lock', displayName: 'Budget lock' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], timeout: 60000,
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, attestation: 'none' } });
    if (!c) return { ok: false, error: 'Face ID was not set up.' };
    ls() && ls().setItem(KEY, JSON.stringify({ id: b64(c.rawId) })); opened(true); return { ok: true };
  } catch { return { ok: false, error: 'Face ID was not set up.' }; }
}
// open Budget for this visit: the phone checks it is you
export async function unlock() {
  const id = lockId(); if (!id) { opened(true); return { ok: true }; }
  try {
    const a = await navigator.credentials.get({ publicKey: { challenge: rnd(32), allowCredentials: [{ type: 'public-key', id: unb64(id), transports: ['internal'] }], userVerification: 'required', timeout: 60000 } });
    if (!a) return { ok: false, error: 'Budget is still locked.' };
    opened(true); return { ok: true };
  } catch { return { ok: false, error: 'Budget is still locked.' }; }
}
// switch it off: only after the same check, so nobody else can turn it off
export async function disable() {
  if (!isOn()) return { ok: true };
  const r = await unlock(); if (!r.ok) return r;
  ls() && ls().removeItem(KEY); tell(); return { ok: true };
}
export const lockNow = () => { if (isOn()) opened(false); };
// lock again after a minute out of sight
if (typeof document !== 'undefined' && document.addEventListener) {
  let away = 0;
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') away = Date.now(); else if (away && Date.now() - away > AWAY_MS) { away = 0; lockNow(); } });
}
