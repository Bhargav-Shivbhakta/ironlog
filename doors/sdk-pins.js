// The pinned Firebase SDK files served from our own origin (vendor/firebase/<version>/, review M7) and their SHA-384. Its own file, so a page with no
// shell (the grocery helper page) can check the two files it needs without loading the door's backends.
export const SDK_VERSION = '10.14.1';
export const SDK_HASHES = {  "firebase-app.js": "sha384-Gg4ZHLZkTj6zmmmyw3G5jsXkgXjTL2eQ4v2eJR+vY0jTh9e2XjlamevDtBSO3fT9", "firebase-app-check.js": "sha384-xIMtumlB0u0xCXCsTbha9429fm7T2YiX8MxDiKWvnGpNrrnh1ovP9BuwTd/NXYvP", "firebase-auth.js": "sha384-Y+NHo6SmAlS41LWpa3pecP/H6iuEQ2SIHoMOjF5hPXXqWSxUqkZ8UT5I+AsL5Y+f", "firebase-firestore.js": "sha384-S1mbbMLJy++srOjerWApFWWkIl+Xgv4Szbp+qWUISmJSaN4Dbp4zCW3nEqHfCy/h", "firebase-functions.js": "sha384-Pv4FVIYXSn7oOaFh7+OWauj+HLoJTFhPuxs3wRdvZDJhrbtJFJBL6KMJb1EzrXBE" };

async function sha384(buf) { const d = await globalThis.crypto.subtle.digest('SHA-384', buf); let b = ''; for (const x of new Uint8Array(d)) b += String.fromCharCode(x); return 'sha384-' + btoa(b); }
export async function verifyFile(base, f, fetcher = globalThis.fetch) {
  const r = await fetcher(base + f, { cache: 'no-cache' }); if (!r.ok) throw new Error('Firebase SDK file missing: ' + f);
  if ((await sha384(await r.arrayBuffer())) !== SDK_HASHES[f]) throw new Error('Firebase SDK file changed: ' + f);
}
