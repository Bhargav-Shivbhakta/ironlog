'use strict';
// Signed download links (data export, storageGet). In production the functions' runtime service account signs through the IAM
// Credentials API (iam.serviceAccounts.signBlob), which needs roles/iam.serviceAccountTokenCreator ON ITSELF (launch audit B6;
// docs/RELEASE-BROWSER.md §4, docs/RELEASE.md H; checked before a release by tools/release/sa-preflight.js --signing).
// When signing is refused this fails with ONE clear code, storage.signingRefused, logged as an error, instead of a raw SDK error or a link
// that does not work. Any other failure passes through unchanged.
const { AppError } = require('./errors');

const GRANT = 'roles/iam.serviceAccountTokenCreator';
// what the SDK says when it cannot sign: IAM refused signBlob, or no credentials that can sign (the emulator, a key-less local run)
const REFUSED = /signBlob|iam\.serviceAccounts|serviceAccountTokenCreator|Cannot sign data without `client_email`|client_email|Could not load the default credentials|IAM Service Account Credentials API/i;
const refused = (e) => !!e && (REFUSED.test(String(e.message || '')) || ((e.code === 403 || e.code === 'PERMISSION_DENIED') && /sign|iam/i.test(String(e.message || ''))));

async function signedUrl(ctx, path, ttlSec) {
  try { return await ctx.storage.signedUrl(path, ttlSec); } catch (e) {
    if (!refused(e)) throw e;
    ctx.log.error('storage.signingRefused', { code: 'storage.signingRefused', reason: 'iam.signBlob', outcome: 'error' });
    const err = new AppError('storage.signingRefused');
    err.message = `storage.signingRefused: the functions' service account may not sign links; grant it ${GRANT} on itself (docs/RELEASE-BROWSER.md §4)`;
    throw err;
  }
}
module.exports = { signedUrl, refused, GRANT };
