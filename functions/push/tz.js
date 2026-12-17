'use strict';
// Time zone helpers on Intl only (no library). localDay: the calendar day in a zone. zoned: the UTC millisecond of a wall-clock time in a zone.
function parts(ms, tz) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  const o = {}; for (const p of f.formatToParts(new Date(ms))) o[p.type] = p.value; return o;
}
const okTz = (tz) => { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return tz; } catch { return 'UTC'; } };
function localDay(ms, tz) { const p = parts(ms, okTz(tz)); return `${p.year}-${p.month}-${p.day}`; }
function offsetMs(ms, tz) { const p = parts(ms, tz); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000; }
function zoned(day, hm, tz) {
  tz = okTz(tz); const [y, m, d] = day.split('-').map(Number); const [h, mi] = hm.split(':').map(Number); const wall = Date.UTC(y, m - 1, d, h, mi);
  let guess = wall - offsetMs(wall, tz); guess = wall - offsetMs(guess, tz); return guess;      // second pass settles the daylight-saving edge
}
const addDays = (day, n) => { const d = new Date(`${day}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
const dim = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
module.exports = { localDay, zoned, addDays, daysBetween, dim, okTz };
