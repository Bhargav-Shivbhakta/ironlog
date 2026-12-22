// The widget kinds of Today (design-system/today.md "The 19 kinds", plus the four cards of today-ten.md): title, owning app, icon. Real widgets come with their
// engines (B3 Training, B5 Diet, B6 Water, ...); until then each kind registers a placeholder body in the kit's registry, so the
// frame, sizes, edit, add, remove, move and layouts all work on the final shape: {type, app, title, icon, load(size)}.
import { createRegistry } from '../../core/widgets/registry.js';

export const KINDS = {
  schedule: ['Schedule', 'schedule', 'calendar-clock', 'blocks today'], upnext: ['Up next', 'schedule', 'zap', 'next things'],
  calendar: ['Calendar and reminders', 'calendar', 'calendar-days', 'events'], todo: ['To-Do', 'todo', 'circle-check-big', 'tasks left'],
  chores: ['Chores', 'chores', 'spray-can', 'chores due'], training: ['Training logger', 'training', 'dumbbell', 'sets done'],
  diet: ['Diet', 'diet', 'apple', 'kcal left'], cook: ['Cook together', 'diet', 'cooking-pot', 'tonight’s dish'],
  water: ['Water', 'water', 'droplet', 'of today’s goal'], skin: ['Skin', 'skin', 'sparkles', 'steps done'],
  grocery: ['Grocery', 'grocery', 'shopping-basket', 'items left'], budget: ['Budget', 'budget', 'wallet', 'spent this month'],
  pledge: ['Pledge', 'pledge', 'flag', 'day streak'], notes: ['Notes and lists', 'notes', 'notebook-pen', 'lists'],
  photos: ['Photos', 'today', 'image', 'photos'], clock: ['Clock', 'clock', 'alarm-clock', 'next alarm'],
  insights: ['Insights', 'today', 'chart-column', 'week score'], ticks: ['Recent ticks', 'today', 'list-checks', 'latest tick'],
  quicklinks: ['Shortcuts', 'today', 'layout-grid', 'shortcuts'],
  dayplan: ['Plan my day', 'today', 'sparkles', 'your plan'], roulette: ['Surprise me', 'today', 'shuffle', 'to pick from'],
  outcal: ['Other calendars', 'calendar', 'link', 'calendars'], brief: ['Daily brief', 'today', 'bell', 'your day'],
};
// drawn by features/today/cards.js (loaded when one is first drawn), not by an app's widget file
export const CARDS = ['dayplan', 'roulette', 'outcal', 'brief'];
// the phone's short header names (mockup SHORT / SHORT_S)
export const SHORT_S = { cook: 'Cooking', ticks: 'Ticks' };
export const SHORT = { calendar: 'Calendar', training: 'Training', notes: 'Notes', quicklinks: 'Shortcuts' };
// "Suggested now" in the add sheet, by time of day (mockup STACKS)
export const SUGGESTED = { morning: ['upnext', 'water', 'diet'], gym: ['training', 'water', 'upnext'], evening: ['diet', 'cook', 'chores'], night: ['skin', 'todo', 'clock'] };
export const timeBand = (hour) => (hour >= 22 || hour < 5 ? 'night' : hour >= 18 ? 'evening' : hour >= 16 ? 'gym' : 'morning');

const rows = (n) => Array.from({ length: n }, (_, i) => `<div class="wrow h${100 + i * 30}"><span class="t">Sample row ${i + 1}</span><span class="tm">—</span></div>`).join('');
const body = (line) => (size) => size === 'S'
  ? `<p class="widget-big">—</p><p class="widget-sub">${line}</p>`
  : `<p class="widget-sub">${line}: placeholder, the real widget comes with its app</p>${rows(size === 'M' ? 2 : 5)}`;

export function placeholderRegistry({ skip = [] } = {}) {      // skip: kinds that register a real widget
  const r = createRegistry();
  for (const [type, [title, app, icon, line]] of Object.entries(KINDS)) if (!skip.includes(type)) r.register({ type, app, title, icon, placeholder: true, load: async (s) => body(line)(s) });
  return r;
}
