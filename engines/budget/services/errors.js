// Every failure of an outside service, in plain words, with what the person can do instead. The server adapter returns {ok:false, error:{code}}
// (see features/budget/README.md "Server contract"); a thrown network error becomes code "network". Nothing here says "error code".
export const ERRORS = {
  off:             { message: 'This is switched off until it is set up.', fallback: 'Add spending by hand, or import a file.', action: null },
  'not-entitled':  { message: 'This needs the paid Budget plan.', fallback: 'Everything else in Budget still works.', action: 'plans' },
  unauthenticated: { message: 'Please sign in again.', fallback: null, action: 'sign-in' },
  network:         { message: 'No connection right now.', fallback: 'Nothing was lost. Try again when you are back online.', action: 'retry' },
  'rate-limited':  { message: 'Too many tries. Wait a minute and try again.', fallback: null, action: 'retry-later' },
  'provider-down': { message: 'The bank service is not answering.', fallback: 'Your existing transactions are safe. Try again later, or import a file.', action: 'retry' },   // claim-ok: says the person's saved data is kept, not a safety or medical claim (A12)
  'institution-down': { message: 'That bank is not answering right now.', fallback: 'Try again later, or import a file from the bank.', action: 'retry' },
  'login-required': { message: 'Your bank needs you to sign in again.', fallback: 'Your old transactions stay. New ones wait until you reconnect.', action: 'reconnect' },
  'consent-expired': { message: 'Your permission to read this bank has run out.', fallback: 'Your old transactions stay. Reconnect to get new ones.', action: 'reconnect' },
  cancelled:       { message: 'You closed the bank window. Nothing was connected.', fallback: null, action: 'retry' },
  'invalid-link':  { message: 'That link did not work. Start again.', fallback: null, action: 'retry' },
  'no-accounts':   { message: 'No accounts were shared. Pick at least one on the bank\'s page.', fallback: null, action: 'retry' },
  'not-supported': { message: 'That bank or country is not supported yet.', fallback: 'Import a file from the bank instead.', action: 'import' },
  'ai-cap':        { message: 'Your AI allowance for this month is used up.', fallback: 'Type the total, or try again next month.', action: null },
  'ai-key':        { message: 'The AI key is not valid.', fallback: 'Check the key in Settings. Budget works without it.', action: 'settings' },
  unreadable:      { message: 'That photo could not be read.', fallback: 'Try a flatter, brighter photo, or type the total.', action: 'retry' },
  'too-large':     { message: 'That photo is too big. Try a smaller one.', fallback: 'Type the total instead.', action: 'retry' },
  'bad-type':      { message: 'Use a JPEG, PNG, WebP or HEIC photo.', fallback: null, action: 'retry' },
  'bad-type-file': { message: 'Use a photo (JPEG, PNG, WebP, HEIC) or a PDF.', fallback: null, action: 'retry' },
  'not-found':     { message: 'That receipt is not there any more.', fallback: 'You can attach it again.', action: null },
  unknown:         { message: 'Something went wrong. Nothing was changed.', fallback: 'Try again.', action: 'retry' },
};
export function plain(code) { const e = ERRORS[code] || ERRORS.unknown; return { code: ERRORS[code] ? code : 'unknown', message: e.message, fallback: e.fallback, action: e.action }; }
// Call the server adapter. `call(name, body)` is injected (a Firebase callable in the app, a fake in tests). Always resolves {ok, ...}; never throws.
export async function safeCall(call, name, body) {
  try {
    const r = await call(name, body);
    if (!r || typeof r !== 'object') return { ok: false, error: plain('unknown') };
    if (r.ok === false) return { ok: false, error: plain(r.error && r.error.code), detail: r.error && r.error.detail };
    return r;
  } catch (e) {
    const c = e && e.code; const map = { 'functions/unauthenticated': 'unauthenticated', 'functions/resource-exhausted': 'rate-limited', 'functions/permission-denied': 'not-entitled', 'functions/unavailable': 'provider-down' };
    return { ok: false, error: plain(map[c] || (e && /fetch|network|offline/i.test(String(e.message)) ? 'network' : 'unknown')) };
  }
}
