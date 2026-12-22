'use strict';
// Firebase Cloud Messaging HTTP v1 sender (iPhone/Android via FCM, browsers via FCM web push). Docs (read 2026-12-17):
//   send         https://firebase.google.com/docs/reference/fcm/rest/v1/projects.messages/send   (POST https://fcm.googleapis.com/v1/projects/{id}/messages:send)
//   error codes  https://firebase.google.com/docs/cloud-messaging/error-codes
//     UNREGISTERED 404 -> delete the token, no retry | INVALID_ARGUMENT 400 -> no retry | SENDER_ID_MISMATCH 403 -> no retry, keep |
//     QUOTA_EXCEEDED 429 -> retry with back-off (>= 1 min) | UNAVAILABLE 503 -> retry, honour Retry-After | INTERNAL 500 -> retry | THIRD_PARTY_AUTH_ERROR 401 -> fix config, no retry
// Direct VAPID web push is push/webpush.js (RFC 8291); push/send.js picks the sender per subscription.
// Status: built, not tested live. Switch on: grant the functions service account roles/firebasemessaging.admin, set FCM_PROJECT_ID, flag adapters.fcm.enabled.
const http = require('../lib/http');

// -> {ok:true} | {ok:false, drop:bool, retry:bool, code, retryAfterSec}
function classify(r) {
  if (r.ok) return { ok: true };
  if (r.error) return { ok: false, retry: true, drop: false, code: 'push.down' };
  const e = (r.json && r.json.error) || {}; const detail = ((e.details || []).find((d) => d.errorCode) || {}).errorCode || e.status || '';
  const ra = Number(r.headers.get('retry-after')); const retryAfterSec = Number.isFinite(ra) && ra > 0 ? ra : undefined;
  if (detail === 'UNREGISTERED' || r.status === 404) return { ok: false, drop: true, retry: false, code: 'UNREGISTERED' };
  if (detail === 'INVALID_ARGUMENT' || r.status === 400) return { ok: false, drop: /registration token|token/i.test(String(e.message || '')), retry: false, code: 'INVALID_ARGUMENT' };
  if (detail === 'SENDER_ID_MISMATCH' || r.status === 403) return { ok: false, drop: false, retry: false, code: 'SENDER_ID_MISMATCH' };
  if (detail === 'THIRD_PARTY_AUTH_ERROR' || r.status === 401) return { ok: false, drop: false, retry: false, code: 'THIRD_PARTY_AUTH_ERROR', ours: true };
  if (detail === 'QUOTA_EXCEEDED' || r.status === 429) return { ok: false, drop: false, retry: true, code: 'QUOTA_EXCEEDED', retryAfterSec: retryAfterSec || 60 };
  if (r.status >= 500) return { ok: false, drop: false, retry: true, code: detail || 'UNAVAILABLE', retryAfterSec };
  return { ok: false, drop: false, retry: false, code: 'UNKNOWN' };
}
// Lock-screen text stays generic (SECURITY 4.4): the caller passes a generic title/body and a route, never health or money values.
// Buttons (AUT-060): `actions` ('stop', 'snooze', ...) and `snoozeMin` ride in `data` (FCM data values are strings) with the ids the service worker needs to act (`sourceKind`, `sourceId`); only present when the reminder has them.
const extras = (m) => ({ ...(m.actions && m.actions.length ? { actions: m.actions.join(',') } : {}), ...(m.snoozeMin ? { snoozeMin: String(m.snoozeMin) } : {}), ...(m.sourceKind ? { sourceKind: m.sourceKind } : {}), ...(m.sourceId ? { sourceId: m.sourceId } : {}) });
function buildMessage({ token, title, body, route, door, rid, link, actions, snoozeMin, sourceKind, sourceId }) {
  return { message: { token, notification: { title, body }, data: { route: String(route || ''), door: String(door || 'today'), rid: String(rid || ''), ...extras({ actions, snoozeMin, sourceKind, sourceId }) },
    android: { priority: 'HIGH', notification: { channel_id: 'reminders' } }, apns: { headers: { 'apns-priority': '10' }, payload: { aps: { sound: 'default' } } },
    webpush: { headers: { Urgency: 'high', TTL: '3600' }, fcm_options: /^https:\/\//.test(link || '') ? { link } : undefined } } };
}
async function send(ctx, m) {
  const project = ctx.secret('FCM_PROJECT_ID'); if (!project) return { ok: false, retry: false, drop: false, code: 'push.off' };
  const at = await ctx.googleToken('https://www.googleapis.com/auth/firebase.messaging'); if (!at) return { ok: false, retry: true, drop: false, code: 'push.down' };
  const r = await http.call(ctx, { url: `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(project)}/messages:send`, method: 'POST', headers: { authorization: `Bearer ${at}` }, json: buildMessage(m), timeoutMs: 10000 });
  return classify(r);
}
// One-click live test: needs the project id and a service-account access token; sends nothing.
async function selfTest(ctx) {
  if (!ctx.secret('FCM_PROJECT_ID')) return { ok: false, code: 'push.off' };
  try { const at = await ctx.googleToken('https://www.googleapis.com/auth/firebase.messaging'); return at ? { ok: true } : { ok: false, code: 'push.down' }; } catch (_) { return { ok: false, code: 'push.down' }; }
}
module.exports = { send, classify, buildMessage, selfTest };
