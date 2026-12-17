// Notices that ring in the same window become one message: "3 things this morning". Safety stands alone. Due joins due; nudge and tip join each other.
import { CFG, rank } from './config.js';
import { minuteOf } from './windows.js';
import { bundleLine } from './tone.js';
import { bundleLock, lockText } from './privacy.js';

export const classOf = (n) => (n.priority === 'safety' || n.exact ? 'safety:' + n.id : n.priority === 'due' ? 'due' : 'soft');
export const windowFor = (n) => (n.priority === 'safety' || n.exact ? 0 : n.priority === 'due' ? CFG.bundle.due : CFG.bundle.soft);
export const strongest = (list) => list.slice().sort((a, b) => rank(a.priority) - rank(b.priority))[0].priority;
// list: notices that passed the gate (any order) -> [{items:[notice...], priority}]
export function group(list) {
  const by = new Map();
  for (const n of list) { const k = n.who + '|' + classOf(n); (by.get(k) || by.set(k, []).get(k)).push(n); }
  return [...by.values()].map((items) => ({ items: items.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id)), priority: strongest(items) }));
}
// one message from a group. A single notice keeps its own actions; a bundle can only be snoozed or moved to later.
export function compose(g, { id, t, tz, tone, showTitles, snoozeMin }) {
  const [one] = g.items, many = g.items.length > 1;
  const lock = many ? bundleLock(bundleLine(g.items.length, minuteOf(t, tz), tone)) : lockText(one, { tone, showTitles });
  const act = many ? ['snooze', 'later'].filter((a) => g.items.every((n) => n.actions.includes(a))) : one.actions;
  return { id, fireAt: t, title: lock.title, body: lock.body, priority: g.priority, urgent: g.priority === 'safety', bundle: many, items: g.items.map((n) => n.id),
    actions: act, link: many ? '' : one.link, tag: many ? 'bundle:' + id : one.key, snoozeMin };
}
