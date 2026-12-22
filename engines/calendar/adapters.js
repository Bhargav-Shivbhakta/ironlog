// The outside services Calendar uses, complete on the client side: public holidays, feeds, picture and text to event, travel time, weather, invitation mail, booking page, private feed, push.
// Each client validates every answer, and every failure has a plain message and a fallback. A switch (`enabled()`) is off until the key exists on the server.
import { ask, fail, strip, isDate, isTime, gate, RULES } from './call.js';

export const FALLBACKS = {
  holidays: 'Add your holidays by hand, or subscribe to a calendar link instead.', feed: 'The last copy is still shown. Check the link.', ai: 'Fill the event in by hand. The text you pasted is kept.',
  maps: 'Set the travel time yourself.', weather: 'The day is shown without a forecast.', invite: 'Send the invitation yourself: copy the link or use your mail app.', booking: 'Share your free times by sending them as text.', push: 'Add the app to your Home Screen for closed-app alerts.',
  feedlink: 'Export a file instead and import it in your other calendar.',
};
// ---- public holidays (a plain country calendar) ----
export function createHolidaysClient({ call, enabled = () => true, opts = {} } = {}) {
  return {
    async year(country, year) {
      const g = gate(enabled, FALLBACKS.holidays); if (g) return g; const cc = String(country || '').toUpperCase(); if (!/^[A-Z]{2}$/.test(cc) || !(year >= 1970 && year <= 2100)) return fail('invalid', FALLBACKS.holidays);
      const r = await ask(call, 'calendar.holidays', { country: cc, year: +year }, opts); if (!r.ok) return { ...r, fallback: FALLBACKS.holidays };
      const list = ((r.data && r.data.holidays) || []).filter((h) => h && isDate(h.date)).map((h) => ({ date: h.date, name: strip(h.name).slice(0, 120), local: strip(h.local).slice(0, 120) || undefined, types: Array.isArray(h.types) ? h.types.slice(0, 4) : undefined })).filter((h) => h.name).slice(0, 80);
      return list.length ? { ok: true, holidays: list, source: strip(r.data.source) || 'Public holiday data' } : { ...fail('bad-response'), fallback: FALLBACKS.holidays };
    },
  };
}
// ---- subscribed calendars: the server fetches the link (the browser cannot) ----
export function createFeedClient({ call, enabled = () => true, opts = {} } = {}) {
  return {
    async fetch(url, { etag = null } = {}) {
      const g = gate(enabled, FALLBACKS.feed); if (g) return g; const u = String(url || '').trim().replace(/^webcal:/i, 'https:'); if (!/^https:\/\/[^\s]+$/i.test(u) || u.length > 600) return fail('invalid', 'Use a link that starts with https:// or webcal://.');
      const r = await ask(call, 'calendar.feed.fetch', { url: u, ...(etag ? { etag } : {}) }, opts); if (!r.ok) return { ...r, fallback: FALLBACKS.feed };
      const d = r.data || {}; if (d.notModified) return { ok: true, notModified: true, etag }; if (typeof d.text !== 'string' || d.text.length > RULES.maxFeedBytes) return { ...fail(d.text ? 'too-big' : 'bad-response'), fallback: FALLBACKS.feed };
      return { ok: true, text: d.text, etag: d.etag || null };
    },
  };
}
// ---- picture or pasted text -> events, always shown before saving; the picture is sent with consent every time and not kept ----
export function createAiClient({ call, enabled = () => true, opts = {} } = {}) {
  const clean = (x, today) => ({ title: strip(x && x.title).slice(0, 200), date: isDate(x && x.date) ? x.date : null, time: isTime(x && x.time) ? x.time : null, endTime: isTime(x && x.endTime) ? x.endTime : null, place: strip(x && x.place).slice(0, 200), notes: strip(x && x.notes).slice(0, 400), confidence: Math.max(0, Math.min(1, Number(x && x.confidence) || 0)), yearGuessed: !!(x && x.yearGuessed), today });
  const events = (r, today) => ((r.data && r.data.events) || []).map((x) => clean(x, today)).filter((x) => x.title).slice(0, 25);
  return {
    async fromImage({ base64, mime, consent, today, tz }) {
      const g = gate(enabled, FALLBACKS.ai); if (g) return g; if (consent !== true) return { ...fail('permission'), message: 'Allow sending this picture for reading first.', fallback: FALLBACKS.ai };
      if (!/^image\/(png|jpe?g|webp|heic)$/i.test(mime || '')) return fail('invalid', FALLBACKS.ai); if (!base64 || base64.length * 0.75 > RULES.maxImageBytes) return { ...fail('too-big'), fallback: FALLBACKS.ai };
      const r = await ask(call, 'adapters.ai.eventFromImage', { image: base64, mime, today, tz }, { ...opts, timeoutMs: 25000 }); if (!r.ok) return { ...r, fallback: FALLBACKS.ai };
      const ev = events(r, today); return ev.length ? { ok: true, events: ev, review: true } : { ...fail('bad-response', FALLBACKS.ai), message: 'No event could be read from that picture. Fill it in by hand.' };
    },
    async fromText(text, { today, tz } = {}) {
      const g = gate(enabled, FALLBACKS.ai); if (g) return g; const t = String(text || '').slice(0, RULES.maxText); if (!strip(t)) return fail('invalid');
      const r = await ask(call, 'adapters.ai.eventFromText', { text: t, today, tz }, opts); if (!r.ok) return { ...r, fallback: FALLBACKS.ai }; const ev = events(r, today); return ev.length ? { ok: true, events: ev, review: true } : { ...fail('bad-response', FALLBACKS.ai) };
    },
    async parseRepeat(text) {
      const g = gate(enabled, FALLBACKS.ai); if (g) return g; const r = await ask(call, 'adapters.ai.parseRepeat', { text: strip(text).slice(0, 200), shape: 'calendar' }, opts); if (!r.ok) return { ...r, fallback: FALLBACKS.ai };
      const d = r.data || {}; if (d.none === true) return { ok: true, none: true }; if (!['daily', 'weekdays', 'weekly', 'monthly', 'yearly'].includes(d.freq)) return fail('bad-response', FALLBACKS.ai);
      return { ok: true, rule: { freq: d.freq, every: Math.max(1, Math.min(52, Math.floor(+d.every) || 1)), ...(Array.isArray(d.days) ? { days: d.days.filter((x) => x >= 0 && x <= 6) } : {}) } };
    },
    async week(summary) { const g = gate(enabled, FALLBACKS.ai); if (g) return g; const r = await ask(call, 'adapters.ai.weekSummary', { days: summary }, opts); if (!r.ok) return { ...r, fallback: FALLBACKS.ai }; const t = strip(r.data && r.data.text).slice(0, 600); return t ? { ok: true, text: t } : fail('bad-response', FALLBACKS.ai); },
  };
}
// ---- travel time and the map link ----
export function createMapsClient({ call, enabled = () => true, opts = {} } = {}) {
  // a point, or a place name the server looks up
  const pt = (p) => (p && Number.isFinite(p.lat) && Number.isFinite(p.lon) ? { lat: Math.round(p.lat * 1000) / 1000, lon: Math.round(p.lon * 1000) / 1000 } : p && strip(p.q) ? { q: strip(p.q).slice(0, 200) } : null);
  return {
    async route({ from, to, mode = 'driving', depart }) { const g = gate(enabled, FALLBACKS.maps); if (g) return g; const a = pt(from), b = pt(to); if (!a || !b) return fail('invalid', FALLBACKS.maps); const r = await ask(call, 'calendar.route', { from: a, to: b, mode, depart }, opts); if (!r.ok) return { ...r, fallback: FALLBACKS.maps }; const m = Math.round(Number(r.data && r.data.minutes)); return m > 0 && m < 1440 ? { ok: true, minutes: m } : { ...fail('bad-response'), fallback: FALLBACKS.maps }; },
  };
}
// a link that opens the place in the phone's or browser's maps: no server, no key
export const mapLink = (place) => (place && String(place).trim() ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(String(place).trim().slice(0, 200)) : null);
export function createWeatherClient({ call, enabled = () => true, opts = {} } = {}) {
  return { async day({ place, lat, lon, date }) { const g = gate(enabled, FALLBACKS.weather); if (g) return g; const r = await ask(call, 'adapters.weather.day', { place: strip(place).slice(0, 100), ...(Number.isFinite(lat) ? { lat: Math.round(lat * 100) / 100, lon: Math.round(lon * 100) / 100 } : {}), date }, opts); if (!r.ok) return { ...r, fallback: FALLBACKS.weather }; const d = r.data || {}; return typeof d.icon === 'string' && Number.isFinite(d.high) ? { ok: true, icon: d.icon, high: Math.round(d.high), low: Number.isFinite(d.low) ? Math.round(d.low) : null, rain: Number.isFinite(d.rain) ? Math.max(0, Math.min(100, Math.round(d.rain))) : null } : { ...fail('bad-response'), fallback: FALLBACKS.weather }; } };
}
// ---- invitations by email link: people without the app answer with no sign-up ----
export function createInviteClient({ call, enabled = () => true, opts = {} } = {}) {
  const mail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  return {
    async send({ eventId, event, emails, message = '' }) {
      const g = gate(enabled, FALLBACKS.invite); if (g) return g; const to = [...new Set((emails || []).map((e) => String(e).trim().toLowerCase()).filter(mail))].slice(0, 50); if (!to.length) return fail('invalid', FALLBACKS.invite);
      const r = await ask(call, 'calendar.invite.send', { eventId, event: { title: strip(event.title).slice(0, 200), start: event.start, end: event.end, place: strip(event.place).slice(0, 200), allDay: !!event.allDay }, invitees: to, message: strip(message).slice(0, 500) }, opts); if (!r.ok) return { ...r, fallback: FALLBACKS.invite };
      const d = r.data || {}; return { ok: true, sent: (d.sent || []).filter((x) => x && mail(x.email)).map((x) => ({ email: x.email, link: String(x.link || '') })), failed: (d.failed || []).map((x) => ({ email: x.email, reason: strip(x.reason).slice(0, 100) })) };
    },
    async responses(eventIds) { const g = gate(enabled); if (g) return g; if (!eventIds.length) return { ok: true, responses: [] }; const r = await ask(call, 'calendar.invite.responses', { eventIds: eventIds.slice(0, 50) }, opts); if (!r.ok) return r; return { ok: true, responses: ((r.data && r.data.responses) || []).filter((x) => x && x.eventId && mail(x.email) && ['yes', 'maybe', 'no'].includes(x.status)).map((x) => ({ eventId: x.eventId, email: x.email, status: x.status, at: x.at || null, suggest: x.suggest && isDate(x.suggest.date) && isTime(x.suggest.time) ? { date: x.suggest.date, time: x.suggest.time } : null })) }; },
    async cancel({ eventId, emails, reason = '' }) { const g = gate(enabled); if (g) return g; const r = await ask(call, 'calendar.invite.cancel', { eventId, emails: (emails || []).filter(mail), reason: strip(reason).slice(0, 200) }, opts); return r.ok ? { ok: true } : r; },
    async changed({ eventId, emails, event, what }) { const g = gate(enabled); if (g) return g; const r = await ask(call, 'calendar.invite.changed', { eventId, emails: (emails || []).filter(mail), what: strip(what).slice(0, 100), event: { title: strip(event.title).slice(0, 200), start: event.start, end: event.end } }, opts); return r.ok ? { ok: true } : r; },
  };
}
// ---- private subscribe link and bookable slots ----
export function createFeedLinkClient({ call, enabled = () => true, opts = {} } = {}) {
  return {
    async make(scope) { const g = gate(enabled, FALLBACKS.feedlink); if (g) return g; const r = await ask(call, 'calendar.feedlink', { action: 'create', ...(scope.ics ? { ics: scope.ics } : {}), scope: { calendars: (scope.calendars || []).slice(0, 20), detail: scope.detail === 'full' ? 'full' : 'busy', past: scope.past === 0 ? 0 : 30 } }, opts); if (!r.ok) return { ...r, fallback: FALLBACKS.feedlink }; const u = r.data && r.data.url; return typeof u === 'string' && /^https:\/\//.test(u) ? { ok: true, url: u, webcal: u.replace(/^https:/, 'webcal:') } : { ...fail('bad-response'), fallback: FALLBACKS.feedlink }; },
    async update(ics) { const g = gate(enabled, FALLBACKS.feedlink); if (g) return g; const r = await ask(call, 'calendar.feedlink', { action: 'update', ics }, opts); return r.ok ? { ok: true } : r; },
    async revoke() { const g = gate(enabled); if (g) return g; const r = await ask(call, 'calendar.feedlink', { action: 'revoke' }, opts); return r.ok ? { ok: true } : r; },
    async status() { const g = gate(enabled); if (g) return g; const r = await ask(call, 'calendar.feedlink', { action: 'status' }, opts); return r.ok ? { ok: true, active: !!(r.data && r.data.active), url: r.data && r.data.url || null } : r; },
  };
}
export function createBookingClient({ call, enabled = () => true, opts = {} } = {}) {
  return {
    async publish(cfg) { const g = gate(enabled, FALLBACKS.booking); if (g) return g; const r = await ask(call, 'calendar.booking.publish', cfg, opts); if (!r.ok) return { ...r, fallback: FALLBACKS.booking }; const u = r.data && r.data.url; return typeof u === 'string' && /^https:\/\//.test(u) ? { ok: true, url: u } : { ...fail('bad-response'), fallback: FALLBACKS.booking }; },
    async unpublish() { const g = gate(enabled); if (g) return g; const r = await ask(call, 'calendar.booking.unpublish', {}, opts); return r.ok ? { ok: true } : r; },
    async requests() { const g = gate(enabled); if (g) return g; const r = await ask(call, 'calendar.booking.requests', {}, opts); if (!r.ok) return r; return { ok: true, requests: ((r.data && r.data.requests) || []).filter((x) => x && x.id && isDate(x.date) && isTime(x.time)).map((x) => ({ id: String(x.id), name: strip(x.name).slice(0, 80), email: strip(x.email).slice(0, 160), date: x.date, time: x.time, minutes: Math.max(5, Math.min(480, +x.minutes || 30)), note: strip(x.note).slice(0, 300) })) }; },
    async pollCreate(cfg) { const g = gate(enabled, FALLBACKS.booking); if (g) return g; const r = await ask(call, 'calendar.poll.create', cfg, opts); if (!r.ok) return { ...r, fallback: FALLBACKS.booking }; const u = r.data && r.data.url; return typeof u === 'string' && /^https:\/\//.test(u) ? { ok: true, url: u } : { ...fail('bad-response'), fallback: FALLBACKS.booking }; },
    async pollResults() { const g = gate(enabled); if (g) return g; const r = await ask(call, 'calendar.poll.results', {}, opts); if (!r.ok) return r; const d = r.data || {}; return { ok: true, active: !!d.active, url: String(d.url || ''), title: strip(d.title).slice(0, 80), minutes: +d.minutes || 60, options: (d.options || []).filter((o) => o && isDate(o.date) && isTime(o.time)).slice(0, 12).map((o) => ({ date: o.date, time: o.time, names: (o.names || []).map((n) => strip(n).slice(0, 60)).slice(0, 50) })) }; },
    async pollClose() { const g = gate(enabled); if (g) return g; const r = await ask(call, 'calendar.poll.close', {}, opts); return r.ok ? { ok: true } : r; },
    async decide(id, accept) { const g = gate(enabled); if (g) return g; const r = await ask(call, 'calendar.booking.decide', { id, accept: !!accept }, opts); return r.ok ? { ok: true } : r; },
  };
}
// ---- alerts with the app closed (the To-Do push contract) ----
export function createPushClient({ call, enabled = () => true, opts = {} } = {}) {
  return {
    async status() { const g = gate(enabled, FALLBACKS.push); if (g) return g; const r = await ask(call, 'push.status', {}, opts); if (!r.ok) return { ...r, fallback: FALLBACKS.push }; const d = r.data || {}; return { ok: true, enabled: !!d.enabled, vapidPublicKey: d.vapidPublicKey || null }; },
    async subscribe(sub) { const g = gate(enabled, FALLBACKS.push); if (g) return g; if (!sub || !sub.endpoint) return fail('invalid'); const r = await ask(call, 'push.subscribe', { endpoint: String(sub.endpoint), keys: sub.keys || {}, platform: sub.platform || 'web' }, opts); return r.ok ? { ok: true } : { ...r, fallback: FALLBACKS.push }; },
    async schedule(reminders) { const g = gate(enabled, FALLBACKS.push); if (g) return g; if (!reminders.length) return { ok: true, scheduled: 0 }; const r = await ask(call, 'push.schedule', { reminders: reminders.slice(0, 200) }, opts); return r.ok ? { ok: true, scheduled: +(r.data && r.data.scheduled) || reminders.length } : { ...r, fallback: FALLBACKS.push }; },
    async cancel(ids) { const g = gate(enabled); if (g) return g; if (!ids.length) return { ok: true }; const r = await ask(call, 'push.cancel', { ids: ids.slice(0, 500) }, opts); return r.ok ? { ok: true } : r; },
  };
}
export { fail, ask };
