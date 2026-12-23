// The Notes automations (docs/architecture/17-automations-2.md and the 10 plan N-05, N-06, N-08, N-09, N-24, N-25). Each has a mode the person picks (Do it, Ask me, Off) and one Undo.
// Pure rules here; the engine runs them. Cross-app payloads carry ids only (bus rule), so details come through `ports`:
//   calendar {event(ref) -> {id,title,start:{date,time},end,kind}, trips(fromDate, toDate) -> [event]}   grocery {stockIn([{name, qty, section}]) -> {undo}}   todo {add({title, notes, from}) -> {id, undo}}
//   schedule {addBlock({label, weekday?, date?, start?, minutes?, steps[]}) -> {id, undo}}   chores {names()}   diet {recipeLines(id) -> [name]}
import { daysBetween, addDays } from './dates.js';
import { isTrip, packingList } from '../calendar/trips.js';

export const MODES = ['do', 'ask', 'off'];
export const MODE_LABEL = { do: 'Do it', ask: 'Ask me', off: 'Off', show: 'On' };
export const AUTOMATIONS = {
  'AUT-016': { name: 'List due reminder', does: 'At the time you pick (09:00 unless changed) on the due day (or the day before), one reminder that opens the list. Only when items are left for you or for nobody.', mode: 'do', app: 'notes', undo: null },
  'AUT-035N': { name: 'Bought items go to Grocery stock', does: 'When a shopping list is finished, the ticked items go into your Grocery stock.', mode: 'do', app: 'grocery', undo: 'Take them out of stock again' },
  'NOTES-TRIP': { name: 'Packing list for a trip', does: 'Three days before a trip on your Calendar, a packing list appears with starter items and a reminder the day before.', mode: 'do', app: 'calendar', undo: 'Delete the list' },
  'NOTES-RESET': { name: 'Weekly reset', does: 'A list with a repeat unticks itself on its day and gets its next due date.', mode: 'do', app: 'notes', undo: 'Put the ticks back' },
  'NOTES-SORT': { name: 'Sort a shopping list by shelf', does: 'New items on a shopping list go into the right section, in store order.', mode: 'do', app: 'notes', undo: 'Back to one list' },
  'NOTES-TAG': { name: 'Suggest a tag', does: 'Suggests a tag from what you wrote.', mode: 'ask', app: 'notes', undo: 'Remove the tag' },
  'NOTES-WHO': { name: 'Suggest who', does: 'Pre-selects the person who usually does this kind of item.', mode: 'ask', app: 'notes', undo: null },
  'NOTES-UPNEXT': { name: 'Assigned items in Up next', does: 'Items assigned to you show in Up next.', mode: 'show', app: 'schedule', undo: null },
};
export const IDS = Object.keys(AUTOMATIONS);
export const modeOf = (settings, id) => { const d = AUTOMATIONS[id].mode; if (d === 'show') return (settings && settings.auto && settings.auto[id]) === 'off' ? 'off' : 'show'; const m = settings && settings.auto && settings.auto[id]; return MODES.includes(m) ? m : d; };
// N-09: the ticked items of a shopping list that have not gone to stock yet
export function stockPlan(head, items) {
  if (!head || !head.shopping || head.locked || head.archived || head.template) return null;
  const lines = items.filter((i) => i.done && !i.stocked && !items.some((k) => k.parent === i.id)).map((i) => ({ id: i.id, name: i.t, qty: 1, section: i.section || null })); if (!lines.length) return null;
  return { lines, text: 'Put away ' + lines.length + (lines.length === 1 ? ' item' : ' items') };
}
// N-06: trips in the next `ahead` days that have no packing list yet -> [{event, title, items, due}]
export function tripsToPack(events, heads, today, { ahead = 3 } = {}) {
  const have = new Set(heads.filter((h) => h.from && h.from.app === 'calendar').map((h) => h.from.ref)), out = [];
  for (const e of events) {
    if (!e || !e.start || !e.start.date || have.has(e.id) || !isTrip(e)) continue; const d = daysBetween(today, e.start.date); if (d < 0 || d > ahead) continue;
    const p = packingList(e); out.push({ event: e, title: p.title, items: p.items, due: addDays(e.start.date, -1) <= today ? e.start.date : addDays(e.start.date, -1), ref: e.id });
  } return out;
}
// N-24: who usually takes an item like this one (the most common assignee of items with the same words); null when there is no clear answer
export function suggestAssignee(text, items, { people, me }) {
  const key = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(), want = key(text); if (!want) return null; const by = new Map();
  for (const i of items) { if (!i.assignee || !people.includes(i.assignee)) continue; const k = key(i.t); if (k === want || (k && want.includes(k) && k.length > 3)) by.set(i.assignee, (by.get(i.assignee) || 0) + 1); }
  const top = [...by.entries()].sort((a, b) => b[1] - a[1]); if (!top.length || top[0][1] < 2 || (top[1] && top[1][1] === top[0][1])) return null; return { who: top[0][0], n: top[0][1], isMe: top[0][0] === me };
}
// N-24 Up next: open items assigned to the person, in lists that are due soon or have no date, capped
export function upNextItems(heads, itemsOf, { me, today, cap = 6 }) {
  const out = [];
  for (const h of heads) { if (h.deleted || h.archived || h.template || h.locked || h.type !== 'list') continue; if (h.due && daysBetween(today, h.due) > 1) continue;
    for (const i of itemsOf(h.id)) if (!i.done && i.assignee === me && !itemsOf(h.id).some((k) => k.parent === i.id)) out.push({ ref: i.id, listId: h.id, title: i.t, sub: h.title + (h.due ? ' · due ' + (h.due === today ? 'today' : h.due) : ''), min: 5, act: 'tick', due: h.due || '9999' }); }
  return out.sort((a, b) => a.due.localeCompare(b.due) || a.title.localeCompare(b.title)).slice(0, cap).map(({ due, ...r }) => r);
}
// N-25: lines a recipe or a chore list gives -> items not already on the list (case-blind), in the order given
export function newLines(lines, items) { const have = new Set(items.map((i) => i.t.toLowerCase().trim())), seen = new Set(), out = []; for (const l of lines) { const t = String(l).trim(), k = t.toLowerCase(); if (t && !have.has(k) && !seen.has(k)) { seen.add(k); out.push(t); } } return out; }
