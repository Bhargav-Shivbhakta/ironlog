// The morning briefing after a wake reminder (rating gap 5): the day's first blocks from Schedule, the next reminder, and the same words to read aloud.
// Pure: the engine passes in the blocks; the screen does the speaking (speechSynthesis), so nothing leaves the device.
import { toMin } from './time.js';
import { fmtHour } from './fmt.js';

export const MAX_ITEMS = 4;
const greet = (min) => (min < 720 ? 'Good morning' : min < 1080 ? 'Good afternoon' : 'Good evening');
// blocks: Schedule's [{id, start 'HH:MM', end?, activity|title, category, done}]; nowMin: minutes since midnight; dayLong: "Wednesday 23 December"
// events: Calendar's day [{id, title, t (minutes) | null, allDay}] (deps.calendar.events); timed ones join the blocks in time order, all-day ones get one line
// weather: Today's last reading, as needs.js hands it over {now: '12°', words: 'Light rain', high: '15°', rain: 60} (any part may be missing), or null
export function morning({ blocks = [], events = [], nowMin = 0, dayLong = '', next = null, use24 = true, weather = null } = {}) {
  const hm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  blocks = (blocks || []).concat((events || []).filter((e) => e && e.t != null).map((e) => ({ id: e.id, start: hm(e.t), title: e.title, category: 'event' })));
  const allDay = (events || []).filter((e) => e && e.t == null && e.title).map((e) => String(e.title).trim()).slice(0, 3);
  const items = (blocks || []).filter((b) => b && b.start && !b.done && b.category !== 'sleep' && !/^sleep$/i.test(b.activity || b.title || '') && toMin(b.start) + 5 >= nowMin)
    .sort((a, b) => toMin(a.start) - toMin(b.start)).slice(0, MAX_ITEMS).map((b) => ({ id: b.id, time: fmtHour(b.start, use24), title: String(b.activity || b.title || '').trim() || 'A block', ...(b.category === 'event' ? { event: true } : {}) }));
  const hello = greet(nowMin), first = items[0];
  const lines = [first ? 'First up: ' + first.title + ' at ' + first.time + '.' : 'Nothing is planned yet today.'];
  if (items.length > 1) lines.push('Then ' + items.slice(1).map((i) => i.title + ' at ' + i.time).join(', ') + '.');
  if (allDay.length) lines.push('All day: ' + allDay.join(', ') + '.');
  const wx = weatherLine(weather); if (wx) lines.push(wx);
  if (next && next.text) lines.push('Next reminder: ' + next.text + '.');
  const speech = [hello + '.', dayLong ? 'It is ' + dayLong + '.' : '', ...lines].filter(Boolean).join(' ');
  return { title: hello, day: dayLong, items, allDay, weather: wx || '', lines, speech };
}
// "Weather: 12° and light rain, high of 15°, 60% chance of rain." Rain under 30 % is left out; nothing known, no line
export function weatherLine(w) {
  if (!w) return '';
  const now = w.now ? w.now + (w.words ? ' and ' + String(w.words).toLowerCase() : '') : w.words ? String(w.words) : '';
  const parts = [now, w.high ? (now ? 'high of ' : 'High of ') + w.high : '', Number.isFinite(w.rain) && w.rain >= 30 ? Math.round(w.rain) + '% chance of rain' : ''].filter(Boolean);
  return parts.length ? 'Weather: ' + parts.join(', ') + '.' : '';
}
