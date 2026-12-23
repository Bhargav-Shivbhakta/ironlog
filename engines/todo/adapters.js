// Client side of the outside services, complete: request, validation of the answer, timeout, one retry, every error with a plain message and a fallback.
// `call(name, payload) -> Promise<response>` is the only thing that touches the network (a Firebase callable); it is injected. A switch (`enabled()`) is off until the key exists.
// Server contract: features/todo/README.md "Server contract". Names: push.*, adapters.ai.*, adapters.voice.transcribe, adapters.maps.route, adapters.storage.*, adapters.emailin.address, circles.*.
export const MESSAGES = {
  off: 'Turned off in To-Do settings.',
  'no-key': 'Not switched on yet. It needs a key on the server.',
  offline: 'You are offline. This works again when you are back online.',
  timeout: 'It took too long. Try again later.',
  'rate-limit': 'Too many requests. Try again in a few minutes.',
  upstream: 'The service is not answering. Try again later.',
  'bad-response': 'The answer did not make sense, so it was ignored.',
  unauthenticated: 'Sign in again to use this.',
  permission: 'This needs permission. Allow it in your phone settings, then try again.',
  unavailable: 'Not available on this device.',
  'too-big': 'That file is too large. The limit is 5 MB.',
  'not-paid': 'This is part of the paid plan.',
  'ai-cap': 'The daily limit for suggestions is used up. It resets tomorrow.',
  invalid: 'That was not accepted. Check it and try again.',
  unknown: 'Something went wrong. Try again later.',
};
export const FALLBACKS = { ai: 'Add the steps yourself, or paste a list and each line becomes a task.', voice: 'Type it instead, or paste a list.', push: 'Reminders show while the app is open. Add the app to your Home Screen to get them when it is closed.', maps: 'Leave time is not shown. Set a prep time on the task instead.', storage: 'Add a link instead of a file.' };
export const fail = (code, fallback) => { const c = MESSAGES[code] ? code : 'unknown'; return { ok: false, code: c, message: MESSAGES[c], ...(fallback ? { fallback } : {}) }; };
export function codeOf(e) {
  const c = String((e && (e.code || (e.error && e.error.code))) || e || '').replace(/^functions\//, '').toLowerCase();
  if (/unauth/.test(c)) return 'unauthenticated'; if (/offline|network|failed-fetch/.test(c)) return 'offline'; if (/timeout|deadline/.test(c)) return 'timeout';
  if (/ai-cap|capped/.test(c)) return 'ai-cap'; if (/rate|resource-exhausted|quota/.test(c)) return 'rate-limit'; if (/no-key|not-configured|failed-precondition/.test(c)) return 'no-key';
  if (/not-paid|entitle/.test(c)) return 'not-paid'; if (/too-big|payload/.test(c)) return 'too-big'; if (/invalid|bad-request/.test(c)) return 'invalid';
  if (/permission|denied/.test(c)) return 'permission'; if (/upstream|internal|unavailable|5\d\d/.test(c)) return 'upstream'; return 'unknown';
}
const withTimeout = (p, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej({ code: 'timeout' }), ms); p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); }); });
export const RULES = { adapterTimeoutMs: 12000, adapterRetries: 1, maxFileBytes: 5 * 1024 * 1024, maxDump: 4000, maxSteps: 12, maxTasks: 25 };
async function ask(call, name, payload, { timeoutMs = RULES.adapterTimeoutMs, retries = RULES.adapterRetries, online } = {}) {
  if (typeof call !== 'function') return fail('unavailable');
  const on = online ? online() : typeof navigator === 'undefined' || navigator.onLine !== false; if (!on) return fail('offline');
  let last = 'unknown';
  for (let i = 0; i <= retries; i++) {
    try { const r = await withTimeout(Promise.resolve(call(name, payload)), timeoutMs); if (r && r.ok === false) { last = codeOf(r); if (!['upstream', 'timeout'].includes(last)) return fail(last); continue; } return { ok: true, data: r }; }
    catch (e) { last = codeOf(e); if (!['upstream', 'timeout'].includes(last)) return fail(last); }
  }
  return fail(last);
}
// The AI door (callable `aiRun`) answers {source: 'ai', result} or, when it cannot, {source: 'rules', reason}: take the result out, and say why when there is none.
const aiData = (d) => (d && d.source === 'rules' ? { code: d.reason === 'ai.capped' ? 'ai-cap' : d.reason === 'feature.off' ? 'no-key' : 'upstream' } : { data: (d && (d.result || d.proposal)) || d || {} });
const strip = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const date = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(s || '') ? s : null), time = (s) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(s || '') ? s : null);

// ---- push: reminders with the app closed ----
export function createPushClient({ call, enabled = () => true, opts = {} } = {}) {
  const gate = () => (enabled() ? null : fail('off', FALLBACKS.push));
  return {
    async status() { const g = gate(); if (g) return g; const r = await ask(call, 'push.status', {}, opts); if (!r.ok) return { ...r, fallback: FALLBACKS.push }; const d = r.data || {}; return { ok: true, enabled: !!d.enabled, vapidPublicKey: d.vapidPublicKey || null, platforms: d.platforms || [] }; },
    async subscribe(sub) { const g = gate(); if (g) return g; if (!sub || !sub.endpoint) return fail('invalid'); const r = await ask(call, 'push.subscribe', { endpoint: String(sub.endpoint), keys: sub.keys || {}, platform: sub.platform || 'web' }, opts); return r.ok ? { ok: true } : { ...r, fallback: FALLBACKS.push }; },
    async schedule(reminders) { const g = gate(); if (g) return g; if (!reminders.length) return { ok: true, scheduled: 0 }; const r = await ask(call, 'push.schedule', { reminders }, opts); if (!r.ok) return { ...r, fallback: FALLBACKS.push }; return { ok: true, scheduled: Number(r.data && r.data.scheduled) || reminders.length }; },
    async cancel(ids) { const g = gate(); if (g) return g; if (!ids.length) return { ok: true }; const r = await ask(call, 'push.cancel', { ids }, opts); return r.ok ? { ok: true } : r; },
  };
}
// ---- AI: break a task down, split a spoken or pasted dump, read an odd date or repeat. Always shown for review; names are not sent ----
// The server answers {rules: [{freq: daily|weekly|monthly|yearly, interval, byDay?: ['mo'..'su'], dayOfMonth?, until?}]} (functions/ai/tasks.js 'schedule.parseRepeat'); the first rule is used.
// The older flat shape {freq, every, weekday?} is still read. Returns {freq, every, weekday?, nth?, workday?, until?} for the engine, or null when it does not fit our rules. Monthly may carry `nth` (1-4, -1) or `setPos` with one byDay (or Mon-Fri for "weekday").
const DAYIDX = { su: 0, mo: 1, tu: 2, we: 3, th: 4, fr: 5, sa: 6 };
export function ruleFromAnswer(data) {
  const d = data && Array.isArray(data.rules) ? data.rules[0] : data; if (!d || typeof d !== 'object') return null;
  const every = Number.isInteger(d.interval) ? d.interval : Number.isInteger(d.every) ? d.every : 1, until = /^\d{4}-\d{2}-\d{2}$/.test(d.until || '') ? { until: d.until } : {};
  if (!(every >= 1 && every <= 366)) return null;
  const by = Array.isArray(d.byDay) ? d.byDay.filter((x) => x in DAYIDX) : [];
  if (['daily', 'days', 'weekdays'].includes(d.freq) && !(d.freq === 'daily' && every > 1)) return { freq: d.freq === 'days' ? 'days' : d.freq, every, ...until };
  if (d.freq === 'daily') return { freq: 'days', every, ...until };
  if (d.freq === 'weekly') {
    const set = new Set(by); if (set.size === 5 && ['mo', 'tu', 'we', 'th', 'fr'].every((x) => set.has(x)) && every === 1) return { freq: 'weekdays', every: 1, ...until };
    if (set.size > 1) return null;                                    // "Tuesday and Thursday" is two repeats; the person picks one (the sheet says so)
    const w = d.weekday >= 0 && d.weekday <= 6 ? d.weekday : by.length ? DAYIDX[by[0]] : undefined; return { freq: 'weekly', every, ...(w != null ? { weekday: w } : {}), ...until };
  }
  if (d.freq === 'monthly') { const nth = Number(d.nth != null ? d.nth : d.setPos); if ((nth === -1 || (nth >= 1 && nth <= 4)) && by.length === 1) return { freq: 'monthly', every, nth, weekday: DAYIDX[by[0]], ...until };
    if ((nth === -1 || (nth >= 1 && nth <= 4)) && by.length === 5 && ['mo', 'tu', 'we', 'th', 'fr'].every((x) => by.includes(x))) return { freq: 'monthly', every, nth, workday: true, ...until };
    return { freq: 'monthly', every, ...until }; }
  if (d.freq === 'yearly') return every <= 99 ? { freq: 'yearly', every, ...until } : null;
  return null;
}
export function createAiClient({ call, enabled = () => true, opts = {} } = {}) {
  const gate = () => (enabled() ? null : fail('off', FALLBACKS.ai));
  return {
    async breakDown(title) {
      const g = gate(); if (g) return g; const t = strip(title); if (!t) return fail('invalid');
      const r = await ask(call, 'adapters.ai.breakDown', { title: t.slice(0, 200) }, opts); if (!r.ok) return { ...r, fallback: FALLBACKS.ai };
      const a = aiData(r.data); if (a.code) return fail(a.code, FALLBACKS.ai); const steps = (a.data.steps || []).map(strip).filter(Boolean).slice(0, RULES.maxSteps); return steps.length ? { ok: true, steps } : { ...fail('bad-response'), fallback: FALLBACKS.ai };
    },
    async splitDump(text, { today } = {}) {
      const g = gate(); if (g) return g; const t = String(text || '').slice(0, RULES.maxDump); if (!strip(t)) return fail('invalid');
      const r = await ask(call, 'adapters.ai.splitDump', { text: t, today }, opts); if (!r.ok) return { ...r, fallback: FALLBACKS.ai };
      const a = aiData(r.data); if (a.code) return fail(a.code, FALLBACKS.ai); const tasks = (a.data.tasks || []).map((x) => ({ title: strip(x && x.title).slice(0, 200), due: date(x && x.due), time: time(x && x.time), priority: Math.max(0, Math.min(3, Math.floor(Number(x && x.priority)) || 0)) })).filter((x) => x.title).slice(0, RULES.maxTasks);
      return tasks.length ? { ok: true, tasks } : { ...fail('bad-response'), fallback: FALLBACKS.ai };
    },
    async parseRepeat(text) {
      const g = gate(); if (g) return g; const r = await ask(call, 'adapters.ai.parseRepeat', { text: strip(text).slice(0, 120) }, opts); if (!r.ok) return r;
      const rule = ruleFromAnswer(r.data); return rule ? { ok: true, rule } : fail('bad-response');
    },
  };
}
// ---- voice: the device's own speech first (the page passes `device`), else the server (Whisper behind it) ----
export function createVoiceClient({ call, device = null, enabled = () => true, opts = {} } = {}) {
  return {
    async listen({ audio, lang } = {}) {
      if (device) { try { const text = strip(await device({ lang })); if (text) return { ok: true, text, via: 'device' }; } catch (e) { if (!call) return fail(/denied|not-allowed/i.test(String(e && (e.error || e.message || e))) ? 'permission' : 'unavailable', FALLBACKS.voice); } }
      if (!enabled()) return fail('off', FALLBACKS.voice); if (!audio) return fail('unavailable', FALLBACKS.voice);
      if (audio.size > RULES.maxFileBytes) return fail('too-big'); const r = await ask(call, 'adapters.voice.transcribe', { audio, lang }, opts); if (!r.ok) return { ...r, fallback: FALLBACKS.voice };
      const text = strip(r.data && r.data.text); return text ? { ok: true, text, via: 'server' } : { ...fail('bad-response'), fallback: FALLBACKS.voice };
    },
  };
}
// ---- maps: minutes to get there, for "leave now" (Up next U6) ----
export function createMapsClient({ call, enabled = () => true, opts = {} } = {}) {
  return {
    async route({ from, to, mode = 'drive', depart }) {
      if (!enabled()) return fail('off', FALLBACKS.maps); const ok = (p) => p && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180; if (!ok(from) || !ok(to)) return fail('invalid', FALLBACKS.maps);
      const r = await ask(call, 'adapters.maps.route', { from: { lat: Math.round(from.lat * 1000) / 1000, lon: Math.round(from.lon * 1000) / 1000 }, to: { lat: Math.round(to.lat * 1000) / 1000, lon: Math.round(to.lon * 1000) / 1000 }, mode, depart }, opts);
      if (!r.ok) return { ...r, fallback: FALLBACKS.maps }; const m = Number(r.data && r.data.minutes); return Number.isFinite(m) && m >= 0 && m < 1440 ? { ok: true, minutes: Math.round(m) } : { ...fail('bad-response'), fallback: FALLBACKS.maps };
    },
  };
}
// ---- attachments: a photo or file on a task. Resized on the device; 5 MB cap; stored by the server ----
export function createStorageClient({ call, enabled = () => true, opts = {} } = {}) {
  return {
    async upload({ taskId, file }) {
      if (!enabled()) return fail('off', FALLBACKS.storage); if (!file || !file.size) return fail('invalid'); if (file.size > RULES.maxFileBytes) return fail('too-big');
      const r = await ask(call, 'adapters.storage.upload', { taskId, name: strip(file.name || 'file').slice(0, 80), type: file.type || 'application/octet-stream', size: file.size, file }, opts);
      if (!r.ok) return { ...r, fallback: FALLBACKS.storage }; const p = r.data && r.data.path; return typeof p === 'string' && p ? { ok: true, path: p } : { ...fail('bad-response'), fallback: FALLBACKS.storage };
    },
    async remove(path) { if (!enabled()) return fail('off'); const r = await ask(call, 'adapters.storage.remove', { path }, opts); return r.ok ? { ok: true } : r; },
  };
}
// ---- email-in: the person's own address that turns an email into a task (the Worker lives on the server) ----
export function createEmailInClient({ call, enabled = () => true, opts = {} } = {}) {
  return { async address() { if (!enabled()) return fail('off'); const r = await ask(call, 'adapters.emailin.address', {}, opts); if (!r.ok) return r; const a = r.data && r.data.address; return /^[^\s@]+@[^\s@]+$/.test(a || '') ? { ok: true, address: a } : fail('bad-response'); } };
}
// ---- circles: a buddy list or a group list (server-owned) ----
export function createCircleClient({ call, enabled = () => true, opts = {} } = {}) {
  const run = async (name, payload) => { if (!enabled()) return fail('off'); const r = await ask(call, name, payload, opts); return r.ok ? { ok: true, ...(r.data || {}) } : r; };
  return {
    create: ({ name, listId }) => run('circles.create', { app: 'todo', name: strip(name).slice(0, 60), listId }),
    invite: ({ circleId, role }) => (['editor', 'viewer'].includes(role) ? run('circles.invite', { circleId, role }) : Promise.resolve(fail('invalid'))),
    accept: ({ code }) => run('circles.accept', { code: strip(code).slice(0, 40) }),
    leave: ({ circleId, deleteMine = false }) => run('circles.leave', { circleId, deleteMine: !!deleteMine }),
    remove: ({ circleId, uid }) => run('circles.remove', { circleId, uid }),
    comment: ({ circleId, taskId, text }) => (strip(text) ? run('comments.add', { circleId, taskId, text: strip(text).slice(0, 500) }) : Promise.resolve(fail('invalid'))),
    report: ({ circleId, uid, reason }) => run('circles.report', { circleId, uid, reason: strip(reason).slice(0, 300) }),
    block: ({ uid }) => run('circles.block', { uid }),
  };
}
export const _ask = ask;
