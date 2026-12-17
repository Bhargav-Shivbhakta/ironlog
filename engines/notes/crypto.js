// End-to-end encryption for locked notes (N-18). WebCrypto only (AES-256-GCM, PBKDF2-SHA256, HKDF): no library, no key ever leaves the device in the clear.
//   one random data key (DEK) encrypts every locked note. The DEK is stored only WRAPPED (encrypted) under: your passcode, your recovery key, and (when you add one) a passkey.
//   Lose the passcode AND the recovery key and a locked note cannot be opened by anyone, including us.
const subtle = () => { const c = globalThis.crypto; if (!c || !c.subtle) throw Object.assign(new Error('This device cannot lock notes.'), { code: 'no-crypto' }); return c.subtle; };
const rnd = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n));
const enc = new TextEncoder(), dec = new TextDecoder();
export const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
export const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const ITER = 600000;                                   // PBKDF2-SHA256 rounds (OWASP 2023); tests pass a small number
const err = (code, message) => Object.assign(new Error(message), { code });

async function kekFromPasscode(passcode, salt, iter) {
  const base = await subtle().importKey('raw', enc.encode(String(passcode).normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function kekFromSecret(bytes, salt, info) {
  const base = await subtle().importKey('raw', bytes, 'HKDF', false, ['deriveKey']);
  return subtle().deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: enc.encode(info) }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const seal = async (key, bytes, aad) => { const iv = rnd(12), ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(aad) }, key, bytes)); return { iv: b64(iv), ct: b64(ct) }; };
const open = async (key, w, aad) => { try { return new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: unb64(w.iv), additionalData: enc.encode(aad) }, key, unb64(w.ct))); } catch { throw err('wrong', 'That did not unlock it.'); } };
const dekKey = (raw) => subtle().importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);

// ---- the recovery key: 160 random bits as 32 letters and digits in groups of four, then a four-character check group ----
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';                                   // no 0 O 1 I
const toBase32 = (u8) => { let bits = 0, v = 0, out = ''; for (const b of u8) { v = (v << 8) | b; bits += 8; while (bits >= 5) { out += ALPHA[(v >>> (bits - 5)) & 31]; bits -= 5; } } return out; };
const fromBase32 = (s) => { let bits = 0, v = 0; const out = []; for (const ch of s) { v = (v << 5) | ALPHA.indexOf(ch); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } } return Uint8Array.from(out); };
const check = async (body) => toBase32(new Uint8Array(await subtle().digest('SHA-256', enc.encode('hh-recovery-v1:' + body)))).slice(0, 4);
export async function newRecoveryKey() { const body = toBase32(rnd(20)), c = await check(body); return (body + c).match(/.{4}/g).join('-'); }
export const normalizeRecovery = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
export async function recoveryValid(s) { const n = String(s || '').toUpperCase().replace(/[^A-Z2-9]/g, ''); return n.length === 36 && [...n].every((c) => ALPHA.includes(c)) && (await check(n.slice(0, 32))) === n.slice(32); }
const recoveryBytes = (s) => fromBase32(String(s).toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 32));

// how strong is a passcode, in plain words (a short PIN can be guessed by someone who copies the database)
export function strength(p) {
  const s = String(p || ''), digits = /^\d+$/.test(s);
  if (s.length < 8) return { ok: false, level: 'short', text: 'Use at least 8 characters.' };
  if (digits && s.length < 10) return { ok: false, level: 'weak', text: 'Numbers only need at least 10 digits, or add letters.' };
  if (/^(.)\1+$/.test(s) || /^(0123456789|1234567890|password|qwertyui)/i.test(s)) return { ok: false, level: 'weak', text: 'That is easy to guess. Try a few unrelated words.' };
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(s)).length;
  return s.length >= 14 || classes >= 3 ? { ok: true, level: 'strong', text: 'Strong.' } : { ok: true, level: 'ok', text: 'Good enough. Longer is stronger.' };
}

// ---- the vault: what is stored (settings/notesVault). Nothing in it opens without the passcode, the recovery key or the passkey ----
export async function createVault({ passcode, iter = ITER }) {
  const st = strength(passcode); if (!st.ok) throw err('weak-passcode', st.text);
  const dekRaw = rnd(32), salt = rnd(16), rsalt = rnd(16), recovery = await newRecoveryKey();
  const [kek, rkek] = [await kekFromPasscode(passcode, salt, iter), await kekFromSecret(recoveryBytes(recovery), rsalt, 'recovery')];
  const vault = { ver: 1, kdf: { name: 'PBKDF2-SHA256', iter, salt: b64(salt) }, pass: await seal(kek, dekRaw, 'vault-v1'), recovery: { salt: b64(rsalt), ...(await seal(rkek, dekRaw, 'vault-v1')) }, passkey: null, recoveryConfirmed: false, createdAtMs: 0 };
  return { vault, dek: await dekKey(dekRaw), recoveryKey: recovery };
}
export async function unlockWithPasscode(vault, passcode) { const kek = await kekFromPasscode(passcode, unb64(vault.kdf.salt), vault.kdf.iter); return dekKey(await open(kek, vault.pass, 'vault-v1')); }
export async function unlockWithRecovery(vault, key) { if (!(await recoveryValid(key))) throw err('typo', 'That recovery key has a typing mistake. Check it and try again.'); const k = await kekFromSecret(recoveryBytes(key), unb64(vault.recovery.salt), 'recovery'); return dekKey(await open(k, vault.recovery, 'vault-v1')); }
// the DEK must be extractable only inside this module: wrap again from the raw bytes held by an unlocked session
export async function rewrapPasscode(vault, dekRaw, passcode, iter = vault.kdf.iter) { const st = strength(passcode); if (!st.ok) throw err('weak-passcode', st.text); const salt = rnd(16), kek = await kekFromPasscode(passcode, salt, iter); return { ...vault, kdf: { name: 'PBKDF2-SHA256', iter, salt: b64(salt) }, pass: await seal(kek, dekRaw, 'vault-v1') }; }
export async function newRecoveryFor(vault, dekRaw) { const recovery = await newRecoveryKey(), rsalt = rnd(16), rkek = await kekFromSecret(recoveryBytes(recovery), rsalt, 'recovery'); return { vault: { ...vault, recovery: { salt: b64(rsalt), ...(await seal(rkek, dekRaw, 'vault-v1')) }, recoveryConfirmed: false }, recoveryKey: recovery }; }
// a session keeps the raw bytes only in memory so the vault can be re-wrapped; the CryptoKey used for notes cannot be exported
export async function unlockRaw(vault, how, secret) {
  const kek = how === 'passcode' ? await kekFromPasscode(secret, unb64(vault.kdf.salt), vault.kdf.iter) : await kekFromSecret(recoveryBytes(secret), unb64(vault.recovery.salt), 'recovery');
  if (how === 'recovery' && !(await recoveryValid(secret))) throw err('typo', 'That recovery key has a typing mistake. Check it and try again.');
  return open(how === 'passcode' ? kek : kek, how === 'passcode' ? vault.pass : vault.recovery, 'vault-v1');
}
export const keyOf = dekKey;
// ---- a passkey (WebAuthn PRF): the authenticator gives the same secret for the same salt; it wraps the DEK. `prf(salt) -> Uint8Array(32)` is the browser's job ----
export async function addPasskey(vault, dekRaw, { credId, prf }) { const salt = rnd(32), secret = await prf(salt), k = await kekFromSecret(secret, salt, 'passkey'); return { ...vault, passkey: { credId, salt: b64(salt), ...(await seal(k, dekRaw, 'vault-v1')) } }; }
export async function unlockWithPasskey(vault, prf) { if (!vault.passkey) throw err('no-passkey', 'No passkey is set up.'); const salt = unb64(vault.passkey.salt), k = await kekFromSecret(await prf(salt, vault.passkey.credId), salt, 'passkey'); return open(k, vault.passkey, 'vault-v1'); }
// ---- a note: the whole private part of a note or list is one sealed blob, bound to the record id so it cannot be moved to another record ----
export async function sealDoc(key, id, payload) { return { v: 1, ...(await seal(key, enc.encode(JSON.stringify(payload)), 'note-v1:' + id)) }; }
export async function openDoc(key, id, blob) { if (!blob || blob.v !== 1) throw err('bad-blob', 'This locked note is in a format this app does not know.'); return JSON.parse(dec.decode(await open(key, blob, 'note-v1:' + id))); }
// files on locked notes are encrypted before they are uploaded
export async function sealBytes(key, id, bytes) { const iv = rnd(12), ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode('file-v1:' + id) }, key, bytes)); const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return out; }
export async function openBytes(key, id, bytes) { try { return new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: bytes.subarray(0, 12), additionalData: enc.encode('file-v1:' + id) }, key, bytes.subarray(12))); } catch { throw err('wrong', 'That file did not open.'); } }
