'use strict';
// Every failure the client can see is one code from this table. The client shows its own text for the code (`server.<code>`
// in locales); the server never sends prose. `grpc` is the callable status, `http` the status for HTTP endpoints.
// retry: true = the client may retry later; fallback: what the app should do instead ('rules' = use the on-device rules version).
const TABLE = {
  // core
  'auth.required': { grpc: 'unauthenticated', http: 401 },
  'auth.emailUnverified': { grpc: 'failed-precondition', http: 403 },
  'auth.revoked': { grpc: 'unauthenticated', http: 401 },
  'auth.mfaRequired': { grpc: 'failed-precondition', http: 403 },
  'auth.recentLogin': { grpc: 'failed-precondition', http: 403 },
  'account.ageRequired': { grpc: 'permission-denied', http: 403 },          // sign-up without the age step (Identity Platform blocking function)
  'account.tooYoung': { grpc: 'failed-precondition', http: 403 },            // under the minimum age at sign-up (functions/account/account.js)
  'account.signupClosed': { grpc: 'permission-denied', http: 403 },         // sign-up not open yet (config/flags.signupsOpen is not true; account/gate.js)
  'deletion.oldHubInUse': { grpc: 'failed-precondition', http: 409 },      // the login also holds the old Home Hub's data (release review H2)
  'appcheck.required': { grpc: 'unauthenticated', http: 401 },
  'entitlement.required': { grpc: 'permission-denied', http: 403 },
  'feature.off': { grpc: 'unavailable', http: 503, fallback: 'rules' },
  'quota.exceeded': { grpc: 'resource-exhausted', http: 429, retry: true },
  'rate.limited': { grpc: 'resource-exhausted', http: 429, retry: true },
  'call.inFlight': { grpc: 'aborted', http: 409, retry: true },
  'input.invalid': { grpc: 'invalid-argument', http: 400 },
  'input.tooLarge': { grpc: 'invalid-argument', http: 413 },
  'not.found': { grpc: 'not-found', http: 404 },
  'blocked': { grpc: 'permission-denied', http: 403 },
  'server.error': { grpc: 'internal', http: 500, retry: true },
  'storage.signingRefused': { grpc: 'failed-precondition', http: 503 },     // IAM will not sign a download link (lib/signing.js; launch audit B6)
  // sharing
  'invite.invalid': { grpc: 'not-found', http: 404 },
  'invite.locked': { grpc: 'resource-exhausted', http: 429, retry: true },
  'household.exists': { grpc: 'failed-precondition', http: 409 },
  'household.none': { grpc: 'failed-precondition', http: 409 },
  'household.full': { grpc: 'failed-precondition', http: 409 },
  'circle.full': { grpc: 'failed-precondition', http: 409 },
  'circle.limit': { grpc: 'resource-exhausted', http: 429 },
  'circle.closing': { grpc: 'failed-precondition', http: 409 },
  'circle.ownerMustTransfer': { grpc: 'failed-precondition', http: 409 },
  'circle.ageRequired': { grpc: 'failed-precondition', http: 403 },
  // links shared outside the app (helper link, clinician link)
  'helper.ended': { grpc: 'failed-precondition', http: 410 },
  'helper.stopped': { grpc: 'failed-precondition', http: 410 },
  'helper.limit': { grpc: 'resource-exhausted', http: 429 },
  'share.ended': { grpc: 'failed-precondition', http: 410 },
  'share.stopped': { grpc: 'failed-precondition', http: 410 },
  'share.limit': { grpc: 'resource-exhausted', http: 429 },
  // ai
  'ai.capped': { grpc: 'resource-exhausted', http: 429, fallback: 'rules' },
  'ai.unavailable': { grpc: 'unavailable', http: 503, retry: true, fallback: 'rules' },
  'ai.busy': { grpc: 'unavailable', http: 503, retry: true, fallback: 'rules' },
  'ai.badOutput': { grpc: 'internal', http: 502, fallback: 'rules' },
  'ai.safePath': { grpc: 'ok', http: 200, fallback: 'rules' },
  'ai.keyInvalid': { grpc: 'failed-precondition', http: 400, fallback: 'rules' },
  'ai.keyNoAccess': { grpc: 'failed-precondition', http: 400, fallback: 'rules' },
  'ai.outOfCredit': { grpc: 'failed-precondition', http: 402, fallback: 'rules' },
  'ai.rateLimited': { grpc: 'resource-exhausted', http: 429, retry: true, fallback: 'rules' },
  'ai.modelUnavailable': { grpc: 'unavailable', http: 503, fallback: 'rules' },
  'ai.tooLarge': { grpc: 'invalid-argument', http: 413 },
  'ai.consentRequired': { grpc: 'failed-precondition', http: 403 },
  'ai.noOwnKey': { grpc: 'failed-precondition', http: 400 },
  // billing
  'billing.badSignature': { grpc: 'unauthenticated', http: 401 },
  'billing.stale': { grpc: 'unauthenticated', http: 401 },
  'billing.unknownLink': { grpc: 'not-found', http: 202 },
  'billing.providerDown': { grpc: 'unavailable', http: 503, retry: true },
  'billing.alreadyUsed': { grpc: 'already-exists', http: 409 },
  // adapters (generic; each adapter prefixes: bank., health., food., receipt., maps., weather.)
  '*.off': { grpc: 'unavailable', http: 503 },
  '*.badKey': { grpc: 'internal', http: 502 },
  '*.outOfCredit': { grpc: 'unavailable', http: 503 },
  '*.rateLimited': { grpc: 'resource-exhausted', http: 429, retry: true },
  '*.down': { grpc: 'unavailable', http: 503, retry: true },
  '*.malformed': { grpc: 'internal', http: 502 },
  '*.reauth': { grpc: 'failed-precondition', http: 409 },
  '*.notReady': { grpc: 'unavailable', http: 503, retry: true },
  '*.noRoute': { grpc: 'not-found', http: 404 },
  '*.notFound': { grpc: 'not-found', http: 404 },
  '*.badRequest': { grpc: 'invalid-argument', http: 400 },
};
class AppError extends Error {
  constructor(code, extra = {}) {
    super(code);
    this.code = code; this.extra = extra;
    const row = TABLE[code] || TABLE[`*.${code.split('.').slice(1).join('.')}`] || TABLE['server.error'];
    this.grpc = row.grpc; this.http = row.http; this.retry = !!row.retry; this.fallback = row.fallback || null;
    this.retryAfterSec = extra.retryAfterSec || null;
  }
  toJSON() { return { code: this.code, retry: this.retry, fallback: this.fallback, retryAfterSec: this.retryAfterSec }; }
}
const fail = (code, extra) => { throw new AppError(code, extra); };
const isApp = (e) => e instanceof AppError;
module.exports = { AppError, fail, isApp, TABLE };
