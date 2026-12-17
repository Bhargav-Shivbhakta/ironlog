'use strict';
// Quiet hours: settings/notify = { quiet: { enabled, from:'22:00', to:'07:00' }, tz:'Europe/London' }. A reminder inside the window is deferred to its end, not dropped.
const mins = (hm) => { const [h, m] = String(hm).split(':').map(Number); return h * 60 + m; };
function localMinutes(ms, tz) {
  try {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'UTC', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms));
    return Number(p.find((x) => x.type === 'hour').value) * 60 + Number(p.find((x) => x.type === 'minute').value);
  } catch { return localMinutes(ms, 'UTC'); }
}
const valid = (q) => q && q.enabled !== false && /^\d\d:\d\d$/.test(q.from || '') && /^\d\d:\d\d$/.test(q.to || '') && q.from !== q.to;
function inQuiet(ms, q, tz) {
  if (!valid(q)) return false; const now = localMinutes(ms, tz); const a = mins(q.from); const b = mins(q.to);
  return a < b ? now >= a && now < b : now >= a || now < b; // window may cross midnight
}
// Next moment (ms) the window ends, from `ms`.
function quietEnd(ms, q, tz) { const now = localMinutes(ms, tz); const end = mins(q.to); const d = (end - now + 1440) % 1440 || 1440; return ms - (ms % 60000) + d * 60000; }
module.exports = { inQuiet, quietEnd, localMinutes };
