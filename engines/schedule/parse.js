// Plain-language add (S-10): "dentist Tue 3pm at Smile Dental for 45 min" -> a preview {title, date, start, end, location, repeat, category, travelWanted}.
// Dates, times, repeats and "for 45 min" are read by the To-Do parser (engines/todo/parse.js, golden-tested against the live one); this adds a time range ("3-4pm"),
// a place ("at Smile Dental"), and the Schedule defaults. Nothing is saved here: the person sees the preview and taps Add. Voice is the same text.
import { parse as todoParse } from '../todo/parse.js';
import { toMin, hm } from './clock.js';
import { categorize, allOf } from './categories.js';

const H = '(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm|a\\.m\\.|p\\.m\\.)?';
const RANGE = new RegExp('(?:\\bfrom\\s+|\\bat\\s+|\\s)' + H + '\\s*(?:-|\u2013|\u2014|to|until|till)\\s*' + H + '(?=\\s|$|,|\\.)', 'i');
const clock = (h, mi, ap) => { h = +h; mi = +(mi || 0); const p = ap && ap.toLowerCase()[0]; if (p === 'p' && h < 12) h += 12; if (p === 'a' && h === 12) h = 0; return h * 60 + mi; };
const PLACE_STOP = /\b(on|for|every|each|next|this|tomorrow|today|tonight|at|from|until|till|with|and|then|in|by|to)\b/i;
// a place after "at" or "@" that is not a time and not a day word: "at Smile Dental", "at Sam's sister's", "at the gym"
function takePlace(text) {
  const m = /(?:\s|^)(?:at|@)\s+(?!\d|noon|midnight|\d)([A-Za-z][\w'’&.-]*(?:\s+(?!(?:on|for|every|each|next|this|tomorrow|today|tonight|from|until|till|and|then|by|to|in)\b)[A-Za-z0-9][\w'’&.-]*){0,5})/i.exec(text);
  if (!m) return { text, place: null };
  let place = m[1].trim().replace(/[.,;]+$/, '');
  const stop = PLACE_STOP.exec(place); if (stop && stop.index > 0) place = place.slice(0, stop.index).trim();
  const rest = text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length - (m[1].length - (m[1].indexOf(place) + place.length)));
  return { text: rest.replace(/\s+/g, ' ').trim(), place };
}
const REP = { daily: 'daily', weekly: 'weekly', monthly: 'monthly', yearly: 'yearly' };
// ctx: {today:'YYYY-MM-DD', nowMin, cats?, defaultMinutes?: 30, people?}
export function parseEvent(input, ctx) {
  const raw = String(input || '').trim();
  if (!raw) return null;
  let text = ' ' + raw + ' ', start = null, end = null, dur = 0, range = false;
  const r = RANGE.exec(text);
  if (r) {
    const hasAp = r[3] || r[6];
    const looksTime = hasAp || r[2] || r[5] || /\bfrom\s|\bat\s/i.test(r[0]);
    if (looksTime) {
      const ap1 = r[3] || r[6], ap2 = r[6] || r[3];
      let a = clock(r[1], r[2], ap1 && r[3] ? r[3] : null), b = clock(r[4], r[5], ap2);
      if (!r[3] && r[6]) { a = clock(r[1], r[2], r[6]); if (a >= b) a = clock(r[1], r[2], r[6] === 'pm' ? 'am' : 'pm'); }
      if (!hasAp && b <= a && b < 12 * 60) b += 12 * 60;
      start = a; end = b > a ? b : a + 60; range = true;
      text = text.slice(0, r.index) + ' ' + hm(a) + ' ' + text.slice(r.index + r[0].length);
    }
  }
  const pl = takePlace(text); text = pl.text;
  const d = /\bfor\s+(?:about\s+)?(\d+(?:\.\d+)?|an?|half an?)\s*(minutes?|mins?|min|hours?|hrs?|hr|h)\b/i.exec(text);
  if (d) { const n = /half/i.test(d[1]) ? 0.5 : /^an?$/i.test(d[1]) ? 1 : +d[1]; dur = Math.round(n * (/^h/i.test(d[2]) ? 60 : 1)); text = text.replace(d[0], ' '); }
  const o = todoParse(text.replace(/\b(\d{1,2}):(\d{2})(?=\s|$)(?!\s*[ap]m)/i, '$1:$2'), { today: ctx.today, nowMin: ctx.nowMin || 0, people: ctx.people || [] });
  if (!o || !o.title) return null;
  const cats = ctx.cats || allOf();
  if (start == null && o.time) start = toMin(o.time);
  const len = range ? end - start : dur || o.est || ctx.defaultMinutes || 30;
  const repeat = o.repeat && REP[o.repeat] ? { type: REP[o.repeat] } : null;
  const date = o.due || ctx.today;
  const title = o.title.replace(/\s+/g, ' ').trim();
  return { title, date, start: start == null ? null : hm(start), end: start == null ? null : hm(Math.min(1439, start + len)), minutes: len, location: pl.place, repeat, category: categorize(title, cats), travelWanted: !!pl.place && start != null, timed: start != null,
    dateWords: !!o.due, chips: (o.chips || []).map((c) => ({ k: c.k, label: c.label })) };
}
// a timetable typed or pasted (also what the photo reader returns): "Mon 9:00-10:30 Maths", "Tuesday 14:00 to 15:00 Lab" -> blocks per weekday
const DAYS = { mon: 'Monday', tue: 'Tuesday', tues: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', thur: 'Thursday', thurs: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
export function parseTimetable(text) {
  const out = [], bad = [];
  for (const line of String(text || '').split(/\n|;/).map((l) => l.trim()).filter(Boolean)) {
    const m = /^(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)[a-z]*\.?,?\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|\u2013|to|until)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s+(.+)$/i.exec(line);
    if (!m) { bad.push(line); continue; }
    const a = clock(m[2], m[3], m[4] || (m[7] && +m[2] <= +m[5] ? m[7] : null)); let b = clock(m[5], m[6], m[7]); if (b <= a && b < 12 * 60) b += 12 * 60;
    if (b <= a || b > 1440) { bad.push(line); continue; }
    out.push({ day: DAYS[m[1].toLowerCase()], start: hm(a), end: b === 1440 ? '23:59' : hm(b), activity: m[8].trim() });
  }
  return { blocks: out, unread: bad };
}
