// AUT-016: list due reminders (parity with the live `listrem`), plus "your weekly reset is ready". Wall-clock {date, time} and the person's zone; the server converts.
// Push text hides the content by default (a list can hold a medicine or an amount): "A list is due". The person can switch the title on.
import { addDays, daysBetween } from './dates.js';
import { openFor } from './list.js';
import { REMIND_AT } from './config.js';
import { lastOccurrence, nextOccurrence } from './reset.js';

const live = (h) => !h.deleted && !h.archived && !h.template && !h.locked && h.type !== 'note' ? true : !h.deleted && !h.archived && !h.template && !h.locked;
// when does the reminder for a list fire? 'day' = the due day, 'before' = the day before; at the list's `remindAt` ('HH:MM'), else 09:00 (gap 4, 2026-12-23)
export const remindTime = (head) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(head && head.remindAt || '') ? head.remindAt : REMIND_AT);
const mins = (t) => +t.slice(0, 2) * 60 + +t.slice(3);
export const fireDate = (head) => (!head.due || head.remind === 'off' ? null : head.remind === 'before' ? addDays(head.due, -1) : head.due);
export function planOne(head, items, { me, today, nowMin = 0, pushText = 'hidden', tz = 'UTC' }) {
  if (!live(head)) return null; const date = fireDate(head); if (!date) return null;
  if (head.type !== 'note') { if (!items.length) { /* an empty list still reminds: the list itself is due */ } else if (!openFor(items, me).length) return null; }
  return { id: 'list:' + head.id + ':' + date, kind: 'listDue', ref: head.id, date, time: remindTime(head), tz, past: date < today || (date === today && nowMin >= mins(remindTime(head))),
    text: pushText === 'show' ? '"' + (head.title || 'Untitled') + '" is due ' + (head.due === date ? 'today' : 'tomorrow') : (head.due === date ? 'A list is due today' : 'A list is due tomorrow'), title: head.title };
}
// all reminders to hand to the push client (the next `ahead` days); `itemsOf(id)` gives a list's items
export function plan(heads, itemsOf, ctx, { ahead = 14 } = {}) {
  const out = [];
  for (const h of heads) {
    const r = planOne(h, itemsOf(h.id), ctx); if (r && !r.past && daysBetween(ctx.today, r.date) <= ahead) out.push(r);
    if (h.reset && live(h) && h.reset.remind !== false) { const next = nextOccurrence(h.reset, ctx.today, ctx.nowMin || 0); if (next && daysBetween(ctx.today, next) <= ahead) out.push({ id: 'reset:' + h.id + ':' + next, kind: 'listReset', ref: h.id, date: next, time: h.reset.time || REMIND_AT, tz: ctx.tz || 'UTC', text: ctx.pushText === 'show' ? '"' + (h.title || 'Untitled') + '" is ready to do again' : 'A weekly list is ready', title: h.title }); }
  }
  return out.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}
// "due now" in the app: lists due today or overdue with items left for you
export const dueNow = (heads, itemsOf, { me, today }) => heads.filter((h) => live(h) && h.type !== 'note' && h.due && h.due <= today && openFor(itemsOf(h.id), me).length).map((h) => ({ id: h.id, title: h.title, overdue: h.due < today }));
export { lastOccurrence };
