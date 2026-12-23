// The morning briefing after a wake reminder (rating gap 5): the day's first blocks from Schedule, the next reminder, and the same words to read aloud.
// Pure: the engine passes in the blocks; the screen does the speaking (speechSynthesis), so nothing leaves the device.
import { toMin } from './time.js';
import { fmtHour } from './fmt.js';

export const MAX_ITEMS = 4;
const greet = (min) => (min < 720 ? 'Good morning' : min < 1080 ? 'Good afternoon' : 'Good evening');
// blocks: Schedule's [{id, start 'HH:MM', end?, activity|title, category, done}]; nowMin: minutes since midnight; dayLong: "Wednesday 23 December"
export function morning({ blocks = [], nowMin = 0, dayLong = '', next = null, use24 = true } = {}) {
  const items = (blocks || []).filter((b) => b && b.start && !b.done && b.category !== 'sleep' && !/^sleep$/i.test(b.activity || b.title || '') && toMin(b.start) + 5 >= nowMin)
    .sort((a, b) => toMin(a.start) - toMin(b.start)).slice(0, MAX_ITEMS).map((b) => ({ id: b.id, time: fmtHour(b.start, use24), title: String(b.activity || b.title || '').trim() || 'A block' }));
  const hello = greet(nowMin), first = items[0];
  const lines = [first ? 'First up: ' + first.title + ' at ' + first.time + '.' : 'Nothing is planned yet today.'];
  if (items.length > 1) lines.push('Then ' + items.slice(1).map((i) => i.title + ' at ' + i.time).join(', ') + '.');
  if (next && next.text) lines.push('Next reminder: ' + next.text + '.');
  const speech = [hello + '.', dayLong ? 'It is ' + dayLong + '.' : '', ...lines].filter(Boolean).join(' ');
  return { title: hello, day: dayLong, items, lines, speech };
}
