// The morning briefing after a wake reminder (rating gap 5): the day's first blocks from Schedule, the next reminder, and the same words to read aloud.
// Pure: the engine passes in the blocks; the screen does the speaking (speechSynthesis), so nothing leaves the device.
import { toMin } from './time.js';
import { fmtHour } from './fmt.js';

export const MAX_ITEMS = 4;
const greet = (min) => (min < 720 ? 'Good morning' : min < 1080 ? 'Good afternoon' : 'Good evening');
// blocks: Schedule's [{id, start 'HH:MM', end?, activity|title, category, done}]; nowMin: minutes since midnight; dayLong: "Wednesday 23 December"
// events: Calendar's day [{id, title, t (minutes) | null, allDay}] (deps.calendar.events); timed ones join the blocks in time order, all-day ones get one line
export function morning({ blocks = [], events = [], nowMin = 0, dayLong = '', next = null, use24 = true } = {}) {
  const hm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  blocks = (blocks || []).concat((events || []).filter((e) => e && e.t != null).map((e) => ({ id: e.id, start: hm(e.t), title: e.title, category: 'event' })));
  const allDay = (events || []).filter((e) => e && e.t == null && e.title).map((e) => String(e.title).trim()).slice(0, 3);
  const items = (blocks || []).filter((b) => b && b.start && !b.done && b.category !== 'sleep' && !/^sleep$/i.test(b.activity || b.title || '') && toMin(b.start) + 5 >= nowMin)
    .sort((a, b) => toMin(a.start) - toMin(b.start)).slice(0, MAX_ITEMS).map((b) => ({ id: b.id, time: fmtHour(b.start, use24), title: String(b.activity || b.title || '').trim() || 'A block', ...(b.category === 'event' ? { event: true } : {}) }));
  const hello = greet(nowMin), first = items[0];
  const lines = [first ? 'First up: ' + first.title + ' at ' + first.time + '.' : 'Nothing is planned yet today.'];
  if (items.length > 1) lines.push('Then ' + items.slice(1).map((i) => i.title + ' at ' + i.time).join(', ') + '.');
  if (allDay.length) lines.push('All day: ' + allDay.join(', ') + '.');
  if (next && next.text) lines.push('Next reminder: ' + next.text + '.');
  const speech = [hello + '.', dayLong ? 'It is ' + dayLong + '.' : '', ...lines].filter(Boolean).join(' ');
  return { title: hello, day: dayLong, items, allDay, lines, speech };
}
