'use strict';
// Voice to text for a phone that cannot listen by itself (Notes, To-Do, Diet voice): voiceTranscribe {audio (base64) | audio:{data,mime}, mime?, lang?} -> {text}   (client name adapters.voice.transcribe)
// Provider: OpenAI speech-to-text. Docs (read 2026-12-17): https://developers.openai.com/api/docs/api-reference/audio/createTranscription
//   POST https://api.openai.com/v1/audio/transcriptions   multipart: file (flac mp3 mp4 mpeg mpga m4a ogg wav webm), model, optional language (ISO-639-1)   -> {text, usage}
//   model "gpt-transcribe" is the current one on that page (the older gpt-4o-*-transcribe and whisper-1 are marked deprecated, shutdown 2027-02-26): the id is config (config/plans.js VOICE.model, or flags.voiceModel).
//   NOT in the page I could read: the maximum file size and the error body (assumed the usual OpenAI {error:{code,message}} with 401 bad key, 429 rate limit or insufficient_quota).
// Privacy: the clip goes to that provider and nowhere else. It is never stored, never logged, and not kept after the call; the person must have said yes to AI help (account/consent.ai; the consent text has to name the speech service).
// Limits: 5 MB per clip; units are minutes (about 256 KB each): 15 a day on a trial, 30 on a paid plan; any one bundle opens it. Off until the flag adapters.voice.enabled AND the secret VOICE_API_KEY exist.
// Status: built, not tested live.
const { fail } = require('../lib/errors');
const { requireEntitled, bundlesActive } = require('../lib/entitled'); const limit = require('../lib/limit'); const store = require('../lib/store');
const http = require('../lib/http'); const base = require('./base'); const bytes = require('../lib/bytes'); const { planFor } = require('../ai/door');
const AUDIO = ['audio/webm', 'audio/ogg', 'audio/wav', 'audio/mpeg', 'audio/flac', 'audio/mp4'];
const special = (r) => (r.status === 429 && r.json && r.json.error && r.json.error.code === 'insufficient_quota' ? 'voice.outOfCredit' : r.status === 413 ? 'input.tooLarge' : r.status === 400 ? 'voice.badRequest' : null);
async function transcribe(ctx, req) {
  const d = req.data || {}; const a = d.audio && typeof d.audio === 'object' ? d.audio : { data: d.audio, mime: d.mime }; const lang = d.lang === undefined ? null : String(d.lang).toLowerCase();
  if (lang !== null && !/^[a-z]{2}$/.test(lang)) fail('input.invalid');
  const { uid, ent, nowMs } = await requireEntitled(ctx, req, { allowFree: true, rate: 'voice', maxBytes: Math.ceil(ctx.plans.VOICE.maxBytes * 1.4) + 4096 });
  if (!bundlesActive(ent, nowMs).length) fail('entitlement.required');
  const consent = await store.get(ctx.db, `users/${uid}/account/consent`); if (!consent || consent.ai !== true) fail('ai.consentRequired');
  await base.requireOn(ctx, 'voice', 'voice', ['VOICE_API_KEY']);
  const buf = bytes.decode(a.data, ctx.plans.VOICE.maxBytes); const claimed = bytes.norm(a.mime); const type = AUDIO.includes(claimed) && bytes.looksLike(claimed, buf) ? claimed : bytes.sniffType(buf, AUDIO); if (!type) fail('input.invalid');
  const units = Math.max(1, Math.ceil(buf.length / ctx.plans.VOICE.unitBytes)); const caps = ctx.plans.VOICE_CAPS[planFor(ent, nowMs)];
  const q = await limit.reserve(ctx, uid, 'voice', units, { day: caps.day, month: caps.month, costMicroMonth: Infinity }); if (!q.ok) fail('quota.exceeded');
  const model = String(((await ctx.flags()) || {}).voiceModel || ctx.plans.VOICE.model).slice(0, 60); const form = new FormData();
  form.append('file', new Blob([buf], { type }), `clip.${bytes.EXT[type]}`); form.append('model', model); if (lang) form.append('language', lang);
  let r; try { r = await http.call(ctx, { url: ctx.plans.VOICE.url, method: 'POST', headers: { authorization: `Bearer ${ctx.secret('VOICE_API_KEY')}` }, body: form, timeoutMs: ctx.plans.VOICE.timeoutMs, retries: 1, retryOn: [500, 502, 503, 504] }); base.check(ctx, 'voice', 'voice', r, special); }
  catch (e) { await limit.release(ctx, uid, 'voice', units).catch(() => {}); throw e; }
  const text = r.json && typeof r.json.text === 'string' ? r.json.text.replace(/\s+/g, ' ').trim().slice(0, 4000) : null;
  if (text === null) { await limit.release(ctx, uid, 'voice', units).catch(() => {}); fail('voice.malformed'); }
  ctx.log.info('transcribed', { fn: 'voiceTranscribe', uid, size: buf.length, count: units, outcome: 'ok' }); return { text };
}
module.exports = { transcribe };
