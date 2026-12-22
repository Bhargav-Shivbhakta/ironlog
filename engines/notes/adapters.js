// The outside services for Notes, complete on the client: request, check of the answer, timeout, one retry, a plain message and a fallback for every error.
//   call(name, payload) -> Promise  is the ONLY thing that touches the network (a Firebase callable); it is handed in. Names and codes: functions/README.md "Server contract".
//   Every service has a switch that stays off until the server says its key exists (`status()`).
export const MESSAGES = {
  off: 'Turned off in Notes settings.', 'no-key': 'Not switched on yet. It needs a key on the server.', offline: 'You are offline. This works again when you are back online.', timeout: 'It took too long. Try again.',
  'rate-limit': 'Too many requests. Try again in a few minutes.', upstream: 'The service is not answering. Try again later.', 'bad-response': 'The answer did not make sense, so it was ignored.', unauthenticated: 'Sign in again to use this.',
  permission: 'This needs permission. Allow it in your phone settings, then try again.', unavailable: 'Not available on this device.', 'too-big': 'That file is too large. The limit is 10 MB.', 'not-paid': 'This is part of the paid plan.',
  'ai-cap': 'The daily limit for suggestions is used up. It resets tomorrow.', 'key-invalid': 'Your own AI key was not accepted. Check it in Settings.', 'out-of-credit': 'Your AI account is out of credit.', 'consent': 'Turn on suggestions in Settings first.',
  locked: 'Locked notes are never sent anywhere. Unlock it and copy the text if you want help with it.', invalid: 'That was not accepted. Check it and try again.', blocked: 'You cannot do that here.', unknown: 'Something went wrong. Try again.',
};
export const FALLBACKS = { ai: 'Paste your lines and each one becomes an item.', photo: 'Type or paste the list instead.', voice: 'Type it instead, or paste a list.', storage: 'Add a link in the note instead of a file.', push: 'Reminders show while the app is open. Add the app to your Home Screen to get them when it is closed.' };
export const fail = (code, fallback) => { const c = MESSAGES[code] ? code : 'unknown'; return { ok: false, code: c, message: MESSAGES[c], ...(fallback ? { fallback } : {}) }; };
// a server error ({code} or {message: 'ai.capped', details: {code}}) -> one of our codes
export function codeOf(e) {
  const raw = (e && (e.details && e.details.code || e.code || e.message || (e.error && e.error.code))) || e || '', c = String(raw).replace(/^functions\//, '').toLowerCase();
  if (/auth\.required|unauth|recentlogin|emailunverified/.test(c)) return 'unauthenticated'; if (/offline|network|failed-fetch/.test(c)) return 'offline'; if (/timeout|deadline/.test(c)) return 'timeout';
  if (/ai\.capped|ai-cap|quota\.exceeded/.test(c)) return 'ai-cap'; if (/keyinvalid|keynoaccess/.test(c)) return 'key-invalid'; if (/outofcredit/.test(c)) return 'out-of-credit'; if (/consent/.test(c)) return 'consent';
  if (/rate|resource-exhausted|busy|inflight/.test(c)) return 'rate-limit'; if (/feature\.off|\.off$|no-key|not-configured|failed-precondition|nokey/.test(c)) return 'no-key'; if (/entitle|not-paid/.test(c)) return 'not-paid';
  if (/toolarge|too-big|payload/.test(c)) return 'too-big'; if (/blocked/.test(c)) return 'blocked'; if (/invalid|bad-request|badoutput/.test(c)) return 'invalid'; if (/permission|denied/.test(c)) return 'permission';
  if (/server\.error|upstream|internal|unavailable|down|5\d\d/.test(c)) return 'upstream'; return 'unknown';
}
const withTimeout = (p, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej({ code: 'timeout' }), ms); p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); }); });
export const NET = { timeoutMs: 15000, retries: 1 };
export async function ask(call, name, payload, { timeoutMs = NET.timeoutMs, retries = NET.retries, online, signal } = {}) {
  if (typeof call !== 'function') return fail('unavailable');
  if (!(online ? online() : typeof navigator === 'undefined' || navigator.onLine !== false)) return fail('offline');
  let last = 'unknown';
  for (let i = 0; i <= retries; i++) {
    if (signal && signal.aborted) return fail('unknown');
    try { const r = await withTimeout(Promise.resolve(call(name, payload)), timeoutMs); if (r && r.ok === false) { last = codeOf(r); if (!['upstream', 'timeout'].includes(last)) return fail(last); continue; } return { ok: true, data: r }; }
    catch (e) { last = codeOf(e); if (!['upstream', 'timeout'].includes(last)) return fail(last); }
  }
  return fail(last);
}
// ---- attachments: a photo, a scan or a file on a note. Stored privately by the server; the app resizes first ----
export function createStorageClient({ call, enabled = () => true, opts = {} } = {}) {
  return {
    async upload({ noteId, name, type, bytes, size }) {
      if (!enabled()) return fail('off', FALLBACKS.storage); const n = size != null ? size : bytes && bytes.length; if (!n) return fail('invalid'); if (n > 10 * 1024 * 1024) return fail('too-big');
      const r = await ask(call, 'adapters.storage.upload', { noteId, name: String(name || 'file').slice(0, 80), type: type || 'application/octet-stream', size: n, file: bytes }, opts); if (!r.ok) return { ...r, fallback: FALLBACKS.storage };
      const p = r.data && r.data.path; return typeof p === 'string' && p ? { ok: true, path: p } : { ...fail('bad-response'), fallback: FALLBACKS.storage };
    },
    async get(path) { if (!enabled()) return fail('off'); const r = await ask(call, 'adapters.storage.get', { path }, opts); return r.ok && r.data && r.data.url ? { ok: true, url: r.data.url, bytes: r.data.file } : r.ok ? fail('bad-response') : r; },
    async remove(path) { if (!enabled()) return fail('off'); const r = await ask(call, 'adapters.storage.remove', { path }, opts); return r.ok ? { ok: true } : r; },
  };
}
// ---- push: reminders with the app closed ----
export function createPushClient({ call, enabled = () => true, opts = {} } = {}) {
  const gate = () => (enabled() ? null : fail('off', FALLBACKS.push));
  return {
    async schedule(reminders) { const g = gate(); if (g) return g; if (!reminders.length) return { ok: true, scheduled: 0 }; const r = await ask(call, 'push.schedule', { reminders: reminders.map(({ id, kind, ref, date, time, tz, text }) => ({ id, kind, ref, date, time, tz, text })) }, opts); return r.ok ? { ok: true, scheduled: Number(r.data && r.data.scheduled) || reminders.length } : { ...r, fallback: FALLBACKS.push }; },
    async cancel(ids) { const g = gate(); if (g) return g; if (!ids.length) return { ok: true }; const r = await ask(call, 'push.cancel', { ids }, opts); return r.ok ? { ok: true } : r; },
  };
}
// ---- circles: a shared list or note for a buddy or a group of up to five (names from functions/README.md) ----
export function createCircleClient({ call, enabled = () => true, opts = {}, app = 'notes' } = {}) {
  const run = async (name, payload) => { if (!enabled()) return fail('off'); const r = await ask(call, name, payload, opts); return r.ok ? { ok: true, ...(r.data || {}) } : r; };
  const s = (x, n) => String(x == null ? '' : x).trim().slice(0, n);
  return {
    create: ({ name }) => run('createCircle', { app, name: s(name, 60), age16: true }),
    invite: ({ cid, role }) => (['editor', 'viewer'].includes(role) ? run('createCircleInvite', { cid, role }) : Promise.resolve(fail('invalid'))),
    preview: ({ code }) => run('previewCircleInvite', { code: s(code, 40) }),
    accept: ({ code }) => run('acceptCircleInvite', { code: s(code, 40), age16: true }),
    role: ({ cid, uid, role }) => run('changeCircleRole', { cid, uid, role }),
    leave: ({ cid, deleteMine = false }) => run('leaveCircle', { cid, deleteMine: !!deleteMine }),
    remove: ({ cid, uid }) => run('removeCircleMember', { cid, uid }),
    close: ({ cid }) => run('closeCircle', { cid }),
    mine: () => run('myCircles', {}),
    report: ({ targetId, reason, note, itemKind = 'item' }) => (s(reason, 60) ? run('reportItem', { kind: 'item', targetId, reason: s(reason, 60), note: s(note, 300), itemKind }) : Promise.resolve(fail('invalid'))),
    reportPerson: ({ targetId, reason, note }) => (s(reason, 60) ? run('reportItem', { kind: 'person', targetId, reason: s(reason, 60), note: s(note, 300) }) : Promise.resolve(fail('invalid'))),
    block: ({ uid }) => run('blockUser', { targetUid: uid }),
    unblock: ({ uid }) => run('unblockUser', { targetUid: uid }),
  };
}
// ---- voice: the device's own speech first (handed in as `device`), the server only when that fails ----
export function createVoiceClient({ call, device = null, enabled = () => true, opts = {} } = {}) {
  const strip = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  return {
    async listen({ audio, lang } = {}) {
      if (device) { try { const text = strip(await device({ lang })); if (text) return { ok: true, text, via: 'device' }; } catch (e) { if (!call) return fail(/denied|not-allowed/i.test(String((e && (e.error || e.message)) || e)) ? 'permission' : 'unavailable', FALLBACKS.voice); } }
      if (!enabled()) return fail('off', FALLBACKS.voice); if (!audio) return fail('unavailable', FALLBACKS.voice); if (audio.size > 5 * 1024 * 1024) return fail('too-big');
      const r = await ask(call, 'adapters.voice.transcribe', { audio, lang }, opts); if (!r.ok) return { ...r, fallback: FALLBACKS.voice }; const text = strip(r.data && r.data.text); return text ? { ok: true, text, via: 'server' } : { ...fail('bad-response'), fallback: FALLBACKS.voice };
    },
  };
}
