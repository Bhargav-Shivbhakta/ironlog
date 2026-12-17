// Random record ids: 20 characters, URL-safe, from the platform's secure random source.
const ALPHA = 'abcdefghijklmnopqrstuvwxyz0123456789';
export function newId(len = 20) {
  const bytes = new Uint8Array(len);
  globalThis.crypto.getRandomValues(bytes);
  let s = '';
  for (const b of bytes) s += ALPHA[b % ALPHA.length];
  return s;
}
