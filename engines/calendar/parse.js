// Plain-language add: "Lunch with Sam Friday at noon at Park Place" -> a draft with a preview. Re-uses the To-Do text parser for days and times
// (engines/todo/parse.js, the same words and the same golden-tested rules), and adds what an event needs: length, place, zone, repeat words, alert, invitees, kind.
// Pure: the date and the clock come in (`ctx.today`, `ctx.nowMin`), people from the household, never a fixed name. Words are English.
import { parse as todoParse } from '../todo/parse.js';
import { t as tr } from './strings.js';
import { niceDate, niceDayMonth, niceDur } from './fmt.js';
import { addDays, weekday } from '../time/civil.js';
import { zoneOfWord, ABBR } from './zones.js';
import { toMin, fromMin, dim, dayFrom } from './dates.js';

const WD = { sunday: 0, sun: 0, monday: 1, mon: 1, tuesday: 2, tue: 2, tues: 2, wednesday: 3, wed: 3, thursday: 4, thu: 4, thur: 4, thurs: 4, friday: 5, fri: 5, saturday: 6, sat: 6 };
const MON = { jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12 };
const ORD = { first: 1, '1st': 1, second: 2, '2nd': 2, third: 3, '3rd': 3, fourth: 4, '4th': 4, last: -1 };
const WDRE = '(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)';
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, half: 0.5, an: 1, a: 1 };
const nextWd = (today, wd) => addDays(today, ((wd - weekday(today) + 6) % 7) + 1);   // the next such weekday, never today
const UNTIL = /\s(?:until|till|through)\s+(\d{4}-\d{2}-\d{2}|\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?[A-Za-z]{3,9}(?:\s+\d{4})?|[A-Za-z]{3,9}\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?)(?![\w-])/i;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// repeat words -> {rule, rest, weekday?}
export function repeatWords(text, today = null) {
  let s = ' ' + text + ' ', rule = null, wd = null, m;
  const eat = (re, fn) => { const x = re.exec(s); if (!x) return false; s = s.slice(0, x.index) + ' ' + s.slice(x.index + x[0].length); fn(x); return true; };
  const IN = WDRE.slice(1, -1);
  if (eat(new RegExp('\\s(?:(?:every|each)\\s+)?(first|1st|second|2nd|third|3rd|fourth|4th|last)\\s+' + WDRE + '\\s+of\\s+(?:the|each|every)\\s+month\\b|\\s(?:every|each)\\s+(first|1st|last)\\s+' + WDRE + '\\b', 'i'), (x) => { wd = WD[(x[2] || x[4]).toLowerCase()]; rule = { freq: 'monthly', every: 1, nth: { n: ORD[(x[1] || x[3]).toLowerCase()], weekday: wd } }; })) { /* the n-th weekday of the month */ }
  else if (eat(new RegExp('\\s(?:every\\s+(?:other|second|2nd|third|3rd|fourth|4th)|fortnightly|biweekly|bi-weekly)\\s+' + WDRE + '\\b', 'i'), (x) => { wd = WD[x[x.length - 1].toLowerCase()]; const w = /third|3rd/i.test(x[0]) ? 3 : /fourth|4th/i.test(x[0]) ? 4 : 2; rule = { freq: 'weekly', every: w, days: [wd] }; })) { /* every other tuesday */ }
  else if (eat(/\s(?:every\s+(?:other|second|2nd)\s+week|fortnightly|biweekly|bi-weekly)\b/i, () => { rule = { freq: 'weekly', every: 2 }; })) { /* every other week */ }
  else if (eat(/\s(?:every\s+(?:week\s?day|work\s?day|business\s+day)|on\s+weekdays|weekdays)\b/i, () => { rule = { freq: 'weekdays', every: 1 }; })) { /* weekdays */ }
  else if (eat(new RegExp('\\severy\\s+((?:' + IN + ')(?:\\s*(?:,|and|&)\\s*(?:' + IN + '))*)\\b', 'i'), (x) => { const ds = [...new Set(x[1].toLowerCase().split(/\s*(?:,|and|&)\s*/).map((w) => WD[w]).filter((v) => v != null))]; wd = ds[0]; rule = { freq: 'weekly', every: 1, ...(ds.length > 1 ? { days: ds } : { days: [ds[0]] }) }; })) { /* every monday and friday */ }
  else if (eat(/\s(?:every|each)\s+(\d+|two|three|four|five|six|seven)\s+(day|week|month|year)s?\b/i, (x) => { const n = +x[1] || NUM[x[1].toLowerCase()]; rule = { freq: { day: 'daily', week: 'weekly', month: 'monthly', year: 'yearly' }[x[2].toLowerCase()], every: n }; })) { /* every 3 days */ }
  else if (eat(/\s(?:every|each)\s+(day|week|month|year)\b|\s(daily|weekly|monthly|yearly|annually)\b/i, (x) => { const w = (x[1] || x[2]).toLowerCase(); rule = { freq: { day: 'daily', week: 'weekly', month: 'monthly', year: 'yearly', daily: 'daily', weekly: 'weekly', monthly: 'monthly', yearly: 'yearly', annually: 'yearly' }[w], every: 1 }; })) { /* every week */ }
  if (rule) { const u = UNTIL.exec(s), day = u && dayFrom(u[1], today || '1970-01-01'); if (day && (today || /^\d{4}-/.test(u[1]))) { rule.until = day; s = s.slice(0, u.index) + ' ' + s.slice(u.index + u[0].length); } eat(/\s(?:for|x)\s+(\d{1,3})\s+(?:times|weeks|occurrences)\b/i, (x) => { rule.count = Math.min(400, +x[1]); }); }
  return { rule, wd, rest: s.replace(/\s+/g, ' ').trim() };
}
// "for 2 hours", "for 45 min", "1h30", "90 minutes" -> minutes
export function lengthWords(text) {
  let s = ' ' + text + ' ', minutes = null;
  const re = /\s(?:for\s+)?(\d+(?:\.\d+)?|an?|half(?:\s+an)?)\s*(hours?|hrs?|h|minutes?|mins?|m)\b(?:\s*(?:and\s+)?(\d+)\s*(?:minutes?|mins?|m)\b)?/i;
  const m = re.exec(s);
  if (m && (/^\s*for\s/i.test(m[0]) || /h|hr/i.test(m[2]) || m[3] || /\d\s*(?:min|m)/.test(m[0]))) {
    const n = /^half/i.test(m[1]) ? 0.5 : /^an?$/i.test(m[1]) ? 1 : +m[1]; minutes = Math.round(n * (/^h/i.test(m[2]) ? 60 : 1) + (m[3] ? +m[3] : 0)); s = s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length);
  }
  return { minutes: minutes && minutes > 0 && minutes <= 14 * 1440 ? minutes : null, rest: s.replace(/\s+/g, ' ').trim() };
}
// "from 3 to 4:30pm", "3-4pm", "10 to 11" -> {start, end} (24h) or null
export function rangeWords(text) {
  const re = /\s(?:from\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|to|until|till|\u2013)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i, s = ' ' + text + ' ', m = re.exec(s);
  if (!m) return { range: null, rest: text };
  const ap2 = m[6].toLowerCase(), ap1 = (m[3] || ap2).toLowerCase(), h = (n, ap) => (ap === 'pm' && n < 12 ? n + 12 : ap === 'am' && n === 12 ? 0 : n);
  let a = h(+m[1], ap1) * 60 + +(m[2] || 0); const b = h(+m[4], ap2) * 60 + +(m[5] || 0); if (!m[3] && a >= b) a = h(+m[1], ap1 === 'pm' ? 'am' : 'pm') * 60 + +(m[2] || 0);
  if (m[4] > 12 || b <= a) return { range: null, rest: text };
  return { range: { start: a, end: b }, rest: (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim() };
}
// "remind me 30 min before", "alert 1 hour before", "no reminder"
export function alertWords(text) {
  let s = ' ' + text + ' ', alert = undefined, m;
  if ((m = /\s(?:remind(?:\s+me)?|alert(?:\s+me)?|notify(?:\s+me)?)\s+(\d+|an?|one)\s*(hours?|hrs?|h|minutes?|mins?|m|days?|d)\s+(?:before|ahead|early)\b/i.exec(s))) { const n = /^an?$|^one$/i.test(m[1]) ? 1 : +m[1], u = m[2][0].toLowerCase(); alert = n * (u === 'h' ? 60 : u === 'd' ? 1440 : 1); s = s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length); }
  else if ((m = /\s(?:no\s+(?:reminder|alert)|without\s+(?:a\s+)?(?:reminder|alert))\b/i.exec(s))) { alert = 'none'; s = s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length); }
  return { alert, rest: s.replace(/\s+/g, ' ').trim() };
}
const KINDS = [[/\b(flight|fly|flying|airport)\b/i, 'flight'], [/\b(trip|holiday|vacation|getaway|visit to)\b/i, 'trip'], [/\b(lunch|dinner|breakfast|brunch|supper|coffee|drinks)\b/i, 'meal'], [/\b(dentist|doctor|gp|clinic|appointment|checkup|check-up|physio|vet)\b/i, 'appointment'], [/\b(meeting|call|standup|sync|interview|1:1|webinar)\b/i, 'meeting']];
export const kindOf = (title) => { for (const [re, k] of KINDS) if (re.test(title)) return k; return 'event'; };
const URLRE = /\b(https?:\/\/\S+|(?:[\w-]+\.)+(?:com|org|net|io|us|co|app|dev|me)\/\S+)/i;
// ctx: {today, nowMin, people:[{id,name,aliases?}], tz, cities:{word: tz}, categories}
export function parseEvent(text, ctx = {}) {
  const today = ctx.today, original = String(text || '').replace(/\s+/g, ' ').trim(), chips = [], warnings = [];
  if (!original) return { empty: true, chips, warnings };
  let s = original;
  // 1. yearly days: "Jo's birthday 19 Dec", "our anniversary on 9 January"
  const occ = /^(.*?)(?:'s|s')?\s+(birthday|bday|anniversary)\b(.*)$/i.exec(s) || /^(birthday|anniversary)\s+(?:of\s+|for\s+)?(.+?)\b(\s+(?:on\s+)?\d{1,2}\b.*)$/i.exec(s);
  if (occ) { const r = occasionWords(s, ctx); if (r) return r; }
  // 2. repeat, length, range, alert, link, emails, zone, place
  const rep = repeatWords(s, today); s = rep.rest;
  const al = alertWords(s); s = al.rest;
  const rg = rangeWords(s); s = rg.rest;
  const ln = rg.range ? { minutes: null, rest: s } : lengthWords(s); s = ln.rest;
  let url = ''; const um = URLRE.exec(s); if (um) { url = um[1]; s = s.replace(um[0], ' ').replace(/\s+/g, ' ').trim(); }
  const emails = []; s = s.replace(/[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+/g, (e) => { emails.push(e.replace(/[.,;]+$/, '')); return ' '; }).replace(/\s+/g, ' ').trim();
  const cities = ctx.cities || {}; let tz = null;
  const zre = new RegExp('\\s(?:in\\s+)?(' + [...Object.keys(cities), ...Object.keys(ABBR), ...['london', 'paris', 'berlin', 'tokyo', 'sydney', 'new york', 'los angeles', 'san francisco', 'chicago', 'toronto', 'dubai', 'singapore', 'mumbai', 'delhi', 'hong kong', 'seattle', 'boston', 'utc', 'gmt']].sort((a, b) => b.length - a.length).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?:\\s+time)?\\b(?=\\s*(?:$|[.,;]))', 'i');
  const tzAfterTime = /(\d(?::\d{2})?\s*(?:am|pm)?|noon|midnight)\s+(?:in\s+)?([A-Za-z][A-Za-z ]{1,20}?)\s+time\b/i.exec(s);
  if (tzAfterTime && zoneOfWord(tzAfterTime[2], cities)) { tz = zoneOfWord(tzAfterTime[2], cities); s = s.replace(tzAfterTime[0], ' ' + tzAfterTime[1] + ' '); }
  else { const zm = zre.exec(' ' + s + ' ') ; if (zm && /\d\s*(?:am|pm)?\s+(?:in\s+)?[A-Za-z ]+$/i.test(s.slice(0, s.toLowerCase().lastIndexOf(zm[1].toLowerCase()) + zm[1].length)) && zoneOfWord(zm[1], cities) && /\d|noon/.test(s)) { tz = zoneOfWord(zm[1], cities); s = (' ' + s + ' ').replace(zm[0], ' ').replace(/\s+/g, ' ').trim(); } }
  // 3. the To-Do parser: day, time, chips
  const tctx = { today, nowMin: ctx.nowMin || 0, people: ctx.people || [], lists: [], tasks: [], ignore: new Set() };
  // "Parents evening Monday 6pm": with an explicit time, a part-of-day word that is not a day phrase stays in the title
  const hasTime = /\d\s*(?:am|pm)\b|\b\d{1,2}:\d{2}\b|\bnoon\b|\bmidnight\b|\b(?:at|@)\s*\d/i.test(s) || !!rg.range;
  const POD = /(?<!\b(?:this|the|tomorrow|today|every|each|on)\s)\b(morning|afternoon|evening|night)s?\b(?!\s+(?:at|@)\b)/gi;
  const keep = []; if (hasTime) s = s.replace(POD, (w) => { keep.push(w); return 'zzkeep' + (keep.length - 1) + 'zz'; });
  const p = todoParse(s.replace(/@/g, ''), tctx);
  const unkeep = (x) => String(x).replace(/zzkeep(\d+)zz/gi, (_, i) => keep[+i]);
  let title = unkeep(p.title), date = p.due, time = p.time;
  if (rep.rule && (!date || !p.chips.some((c) => (c.k === 'date' || c.k === 'start') && s.toLowerCase().includes(c.key.replace(/^(on|by|due)\s+/, ''))))) { const dl = rep.rule.days && rep.rule.days.length ? rep.rule.days : rep.wd != null ? [rep.wd] : []; date = dl.length && !rep.rule.nth ? dl.map((w) => nextWd(today, w)).sort()[0] : rep.rule.nth ? nthFrom(today, rep.rule.nth) : date || today; }
  if (p.repeat !== 'none' && !rep.rule && p.freqDays) rep.rule = p.freqDays === 7 ? { freq: 'weekly', every: 1 } : p.freqDays === 14 ? { freq: 'weekly', every: 2 } : p.freqDays === 1 ? { freq: 'daily', every: 1 } : { freq: 'daily', every: p.freqDays };
  else if (p.repeat === 'monthly' && !rep.rule) rep.rule = { freq: 'monthly', every: 1 }; else if (p.repeat === 'weekly' && !rep.rule) rep.rule = { freq: 'weekly', every: 1 }; else if (p.repeat === 'daily' && !rep.rule) rep.rule = { freq: 'daily', every: 1 };
  // 4. the place: a trailing "at <Place>" or "in <Place>" that is not a time
  let place = '';
  const pm = /\s(?:at|@)\s+((?!\d|noon|midnight)[A-Za-z0-9'&.\- ,]{2,60})$/i.exec(' ' + title);
  if (pm) { place = pm[1].trim(); title = title.slice(0, title.length - (pm[0].length - 1)).trim(); }
  // 5. who: "with Sam" matches a household person
  const invitees = emails.map((e) => ({ email: e.toLowerCase() })); const people = ctx.people || [];
  const wm = new RegExp('\\bwith\\s+(' + (people.length ? people.map((x) => String(x.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') : '(?!)') + ')\\b', 'i').exec(title);
  let who = null; if (wm) { const pe = people.find((x) => String(x.name).toLowerCase() === wm[1].toLowerCase()); if (pe) who = pe.id; }
  if (p.who && !who) who = p.who;
  title = cap(title.replace(/\s+/g, ' ').replace(/[\s,;:-]+$/, '').trim());
  if (!title) { title = ''; warnings.push('title'); }
  // 6. time
  let minutes = ln.minutes, allDay = false;
  if (rg.range) { time = fromMin(rg.range.start); minutes = rg.range.end - rg.range.start; }
  else if (/\bnoon\b/i.test(original) && !time) time = '12:00';
  if (!date && time) { date = ctx.nowMin != null && toMin(time) <= ctx.nowMin ? addDays(today, 1) : today; }
  if (/\ball[\s-]?day\b/i.test(original)) { allDay = true; time = null; title = title.replace(/\ball[\s-]?day\b/i, '').replace(/\s+/g, ' ').trim() || title; }
  if (!date) { date = today; warnings.push('day'); }
  if (!time && !allDay) allDay = true;
  const kind = kindOf(original);
  if (minutes == null && !allDay) minutes = kind === 'flight' ? 120 : kind === 'meal' ? 60 : kind === 'meeting' ? 30 : kind === 'appointment' ? 45 : 60;
  const draft = { title, date, time, startTime: time, minutes: allDay ? 0 : minutes, allDay, place, url, kind, repeat: rep.rule || null, invitees, tz: tz || null, who, ...(al.alert !== undefined ? { alert: al.alert } : {}) };
  // chips: what was understood, each with a plain label
  chips.push({ k: 'date', icon: 'calendar-days', label: niceDate(date, today) });
  if (time) chips.push({ k: 'time', icon: 'clock', label: minutes ? tr('{time} for {dur}', { time, dur: niceDur(minutes) }) : time }); else chips.push({ k: 'time', icon: 'clock', label: tr('All day') });
  if (place) chips.push({ k: 'place', icon: 'map-pin', label: place });
  if (url) chips.push({ k: 'link', icon: 'link', label: url });
  if (rep.rule) chips.push({ k: 'repeat', icon: 'repeat', label: tr('Repeats') });
  if (tz) chips.push({ k: 'zone', icon: 'globe', label: tz.split('/').pop().replace(/_/g, ' ') });
  if (invitees.length) chips.push({ k: 'invite', icon: 'users', label: invitees.map((x) => x.email).join(', ') });
  if (who) chips.push({ k: 'who', icon: 'user', label: (people.find((x) => x.id === who) || {}).name || who });
  if (draft.alert !== undefined) chips.push({ k: 'alert', icon: 'bell', label: draft.alert === 'none' ? tr('No alert') : tr('Alert {dur} before', { dur: niceDur(draft.alert) }) });
  return { type: 'event', draft, chips, warnings, original };
}
function nthFrom(today, nth) { for (let i = 1; i < 70; i++) { const d = addDays(today, i), dd = +d.slice(8); if (weekday(d) === nth.weekday && (nth.n < 0 ? dd + 7 > dim(+d.slice(0, 4), +d.slice(5, 7)) : Math.floor((dd - 1) / 7) + 1 === nth.n)) return d; } return today; }
// "Jo's birthday 19 Dec" -> a yearly day
function occasionWords(s, ctx) {
  const today = ctx.today, m = /^(?:(.+?)(?:'s|s')?\s+)?(birthday|bday|anniversary)\b\s*(?:of\s+|for\s+)?(.*)$/i.exec(s); if (!m) return null;
  const rest = m[3] || '', dm = /(?:on\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([A-Za-z]{3,9})\b|(?:on\s+)?([A-Za-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?\b/.exec(rest);
  let month = null, day = null;
  if (dm) { month = MON[(dm[2] || dm[3]).toLowerCase()]; day = +(dm[1] || dm[4]); }
  const yr = /\b(19\d{2}|20\d{2})\b/.exec(rest);
  let name = (m[1] || '').trim() || rest.replace(dm ? dm[0] : '', '').replace(yr ? yr[0] : '', '').replace(/\b(?:on|of|for)\b/gi, '').trim();
  name = cap(name.replace(/^our$/i, 'Our').replace(/\s+/g, ' ').trim());
  if (/^(?:my|our)$/i.test(name)) name = cap(name);
  if (!month || !day || day > 31) return { type: 'reminder', draft: { name, kind: m[2].toLowerCase() === 'anniversary' ? 'Anniversary' : 'Birthday', month, day, year: yr ? +yr[1] : null }, chips: [], warnings: ['day'], original: s };
  const cat = m[2].toLowerCase() === 'anniversary' ? 'cat-anniversary' : 'cat-birthday';
  return { type: 'reminder', draft: { name, categoryId: cat, month, day: Math.min(day, [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]), year: yr ? +yr[1] : null, circle: 'other' }, chips: [{ k: 'date', icon: 'cake', label: niceDayMonth(day, month) }, { k: 'repeat', icon: 'repeat', label: tr('Every year') }], warnings: name ? [] : ['title'], original: s, today };
}
