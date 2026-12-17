// Sharing levels for a day (S-24..S-26, docs/product/sharing-model.md). A person can be seen at four levels:
//   none (nothing), busy (only "busy" times, no titles), view (titles and times), edit (can change them).
// "Busy only" is the derived kind `busySlots` (the server writes it; this module is the pure rule it follows and what the "See what they will see" preview shows).
// Private items (an event marked private, the notes, every link to another app) never leave the owner at the busy or view level.
import { mergeIntervals } from './agenda.js';
import { toMin, hm } from './clock.js';

export const LEVELS = ['none', 'busy', 'view', 'edit'];
export const LEVEL_WORDS = { none: 'Not shared', busy: 'Busy times only', view: 'Can see your plan', edit: 'Can see and change your plan' };
export const LEVEL_HELP = {
  none: 'Nothing is shown.',
  busy: 'Sees when you are busy. Never what you are doing, where, or with whom.',
  view: 'Sees your blocks and events with their names and times. Never your notes or private events.',
  edit: 'Sees everything in your plan and can add, move and remove items. Every change is in your history and can be undone.',
};
export const rank = (l) => Math.max(0, LEVELS.indexOf(l));
export const best = (...ls) => ls.reduce((a, b) => (rank(b) > rank(a) ? b : a), 'none');       // household and circle are OR-ed: the higher level wins
// items: [{date, start:'HH:MM', end, title, kind:'block'|'event', cat, private, notes, flexible}]
const quiet = (it, o) => it.flexible || (o.skip || ['sleep', 'free']).includes(it.cat);
export function toBusy(items, { skip } = {}) {
  const by = {};
  for (const it of items) { if (!it.start || !it.end || quiet(it, { skip })) continue; (by[it.date] = by[it.date] || []).push({ start: toMin(it.start), end: Math.max(toMin(it.end), toMin(it.start)) || 1440 }); }
  const out = [];
  for (const d of Object.keys(by).sort()) for (const m of mergeIntervals(by[d].map((x) => ({ start: x.start, end: x.end > x.start ? x.end : 1440 })))) out.push({ date: d, start: hm(m.start), end: m.end >= 1440 ? '24:00' : hm(m.end) });
  return out;
}
// what a viewer at `level` gets from these items
export function viewAs(level, items) {
  if (level === 'none') return [];
  if (level === 'busy') return toBusy(items).map((b) => ({ ...b, title: 'Busy', kind: 'busy' }));
  const own = (it) => (level === 'view' ? { date: it.date, start: it.start, end: it.end, title: it.private ? 'Busy' : it.title, kind: it.private ? 'busy' : it.kind, cat: it.private ? null : it.cat } : { ...it });
  return items.filter((it) => level === 'edit' || !(it.private && false)).map(own);
}
// a sentence for the preview: "Sam sees 5 busy times this week, no titles."
export function sentence(name, level, items) {
  const n = viewAs(level, items).length, w = (c, s) => c + ' ' + s + (c === 1 ? '' : 's');
  if (level === 'none') return name + ' sees nothing of your schedule.';
  if (level === 'busy') return name + ' sees ' + w(n, 'busy time') + ', no titles.';
  if (level === 'view') return name + ' sees ' + w(n, 'item') + ' with names and times, not notes or private events.';
  return name + ' sees ' + w(n, 'item') + ' and can change them. You can undo their changes for 30 days.';
}
// a category group (study group, up to 5): one category is shared, nothing else
export const GROUP_MAX = 5;
export function groupItems(items, catKey) { return items.filter((i) => i.cat === catKey && !i.private); }
export const canJoinGroup = (members) => members.length < GROUP_MAX;
// roles in a circle for Schedule: viewer sees busy times; a coach can add blocks (stamped with their name); the owner can remove any of them
export const ROLES = { viewer: { sees: 'busy', adds: false }, buddy: { sees: 'view', adds: false }, editor: { sees: 'edit', adds: true }, coach: { sees: 'busy', adds: true } };
export const canAdd = (role) => !!(ROLES[role] && ROLES[role].adds);
export const stampCoach = (block, who) => ({ ...block, by: { uid: who.uid, name: who.name, role: 'coach' } });
export const removableByOwner = (block) => !!(block && block.by && block.by.role);
// "Pause sharing" (one tap, 24 hours): while paused every level reads as none
export const effectiveLevel = (level, pausedUntil, nowMs) => (pausedUntil && nowMs < pausedUntil ? 'none' : level);
