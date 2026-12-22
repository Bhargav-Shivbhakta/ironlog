// The pinned Firebase SDK files served from our own origin (vendor/firebase/<version>/, review M7) and their SHA-384. Its own file, so a page with no
// shell (the grocery helper page) can check the two files it needs without loading the door's backends.
export const SDK_VERSION = '10.12.2';
export const SDK_HASHES = {  "firebase-app.js": "sha384-eUWAOO+xeliY45HGUYtYeCYtZ2AuPpGmprwPu+2FVYB4gvq/qOkUb9H2B+pqSrAt",  "firebase-app-check.js": "sha384-WCWRtXtYXUNMx7uouvrAV2rlBoN+aM+ozatNgfuCfLO9Klb7k4GvBaiMcd5RoYm+",  "firebase-auth.js": "sha384-lpAq6pQ/yrDupodZau7aqZOM8ZCMTeg/PWwOMnCPcjPh2so8L7bazDqMwMiU9qFL",  "firebase-firestore.js": "sha384-bxxk/M8zl8fjDgiRWGrd8jDMVtSq5T0Z6BB6ZBzDp392HQDWko6TQglV8Ds0dkx3",  "firebase-functions.js": "sha384-+a2iYBiN8uClb+uvtKFygfatdVZ/k2hVqym5GPTb//aPQeObmcJUHUvJcCb+JcgI" };

async function sha384(buf) { const d = await globalThis.crypto.subtle.digest('SHA-384', buf); let b = ''; for (const x of new Uint8Array(d)) b += String.fromCharCode(x); return 'sha384-' + btoa(b); }
export async function verifyFile(base, f, fetcher = globalThis.fetch) {
  const r = await fetcher(base + f, { cache: 'no-cache' }); if (!r.ok) throw new Error('Firebase SDK file missing: ' + f);
  if ((await sha384(await r.arrayBuffer())) !== SDK_HASHES[f]) throw new Error('Firebase SDK file changed: ' + f);
}
