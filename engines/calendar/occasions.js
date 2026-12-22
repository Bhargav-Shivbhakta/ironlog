// Birthdays, anniversaries and other yearly days (live reminders, `occasions` on the store). A record: {name, month: 1..12, day: 1..31, year?, categoryId, circle: 'close'|'other', remind?}.
// A Feb 29 day is kept on Feb 28 in years without one (live reminderHitsDate). Close circle: a gift task a week ahead; everyone: a night-before note and a wish on the day (AUT-013).
import { addDays, daysBetween, parseKey } from '../time/civil.js';
import { dim, isLeap } from './dates.js';

export const DEFAULT_CATEGORIES = [{ id: 'cat-birthday', name: 'Birthday', icon: 'cake' }, { id: 'cat-anniversary', name: 'Anniversary', icon: 'heart' }];
export const daysInMonth = (m) => [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1] || 31;      // live reminderDaysInMonth (Feb counts 29)
const p2 = (n) => String(n).padStart(2, '0');
// live reminderHitsDate: r has month/day as 2-digit strings in the live app; the engine stores numbers; both are accepted
export function hitsDate(r, date) {
  const m = +r.month, d = +r.day, mm = +date.slice(5, 7), dd = +date.slice(8, 10);
  if (m === mm && d === dd) return true;
  if (m === 2 && d === 29 && mm === 2 && dd === 28) return !isLeap(+date.slice(0, 4));
  return false;
}
// the date of the occasion in year y (Feb 29 -> Feb 28 in a common year)
export const dateIn = (r, y) => `${String(y).padStart(4, '0')}-${p2(r.month)}-${p2(Math.min(+r.day, dim(y, +r.month)))}`;
// the next time it falls on or after `today`
export function next(r, today) { const y = +today.slice(0, 4), a = dateIn(r, y); return a >= today ? a : dateIn(r, y + 1); }
export const daysUntil = (r, today) => daysBetween(today, next(r, today));
export const ageOn = (r, date) => (r.year ? +date.slice(0, 4) - +r.year : null);
export function upcoming(list, today, days = 30) {
  return list.filter((r) => !r.deleted).map((r) => ({ ...r, date: next(r, today), in: daysUntil(r, today), age: r.year ? ageOn(r, next(r, today)) : null })).filter((r) => r.in <= days).sort((a, b) => a.in - b.in || String(a.name).localeCompare(String(b.name)));
}
export const nameOf = (cats, id) => (cats.find((c) => c.id === id) || {}).name || 'Reminder';
// the line on a day (live reminderEventsFor, without the emoji: the icon says it)
// the kind is added to the name unless the name already says it ("Our anniversary", not "Our anniversary anniversary")
const says = (name, kind) => String(name).toLowerCase().includes(String(kind).toLowerCase());
export const titleOf = (r, cats) => { const c = nameOf(cats, r.categoryId); if (says(r.name, c)) return r.name; return c === 'Birthday' ? r.name + "'s birthday" : c === 'Anniversary' ? r.name + ' anniversary' : r.name + ' \u2013 ' + c; };
export const liveTitle = (r, cats) => r.name + (nameOf(cats, r.categoryId) === 'Birthday' ? "'s Birthday" : ' \u2014 ' + nameOf(cats, r.categoryId));
// the live banner sentence for today's occasions (without emoji)
export const bannerLine = (r, cats) => { const c = nameOf(cats, r.categoryId); return c === 'Birthday' ? 'Happy birthday, ' + r.name + '!' : c === 'Anniversary' ? 'Happy anniversary, ' + r.name + '!' : r.name + ' \u2013 ' + c + ' today'; };
export function validate(r) {
  const name = String(r.name || '').trim(), month = +r.month, day = +r.day;
  if (!name) return { error: 'name', message: 'Add a name to save.' };
  if (!(month >= 1 && month <= 12)) return { error: 'month', message: 'Pick a month.' };
  if (!(day >= 1 && day <= daysInMonth(month))) return { error: 'day', message: 'Type a day from 1 to ' + daysInMonth(month) + '.' };
  return { ok: true, value: { name: name.slice(0, 80), month, day, year: r.year ? +r.year : null, categoryId: r.categoryId || 'cat-birthday', circle: r.circle === 'close' ? 'close' : 'other', remind: r.remind || 'day', note: r.note ? String(r.note).slice(0, 200) : '' } };
}
// ---- the occasion's follow-up (AUT-013): what to make, by circle ----
// Gift ideas by who it is for, in plain words (no shop is named, no price). The age only changes the wording of the first idea.
const GIFTS = { close: ['A handwritten card and something they mentioned wanting', 'A shared experience: dinner, a show or a day out', 'Something to eat or drink they love', 'A photo or small keepsake from your time together'], other: ['A card with a short, kind note', 'A small treat or flowers', 'A message or call on the day'] };
export function giftIdeas(r, { age = null } = {}) {
  const base = GIFTS[r.circle === 'close' ? 'close' : 'other'].slice();
  if (age != null && age >= 60 && r.circle === 'close') base.unshift('Time together: a call, a visit or a meal');
  if (age != null && age < 13) base.unshift('A book, a game or something to make');
  return base.slice(0, 4);
}
export const cardIdea = (r, cats) => { const c = nameOf(cats, r.categoryId); return c === 'Anniversary' ? 'A card for your ' + r.name + ' anniversary' : 'A birthday card for ' + r.name; };
// the tasks and the night-before note the rule makes for one occurrence (To-Do's own AUT-013 makes the tasks from `occasion.upcoming`; this is the Calendar's suggestion list)
export function plan(r, cats, today, { gift = 7 } = {}) {
  const date = next(r, today), left = daysBetween(today, date), c = nameOf(cats, r.categoryId), out = [];
  if (r.circle === 'close' && left <= gift && left >= 0) out.push({ kind: 'gift', title: 'Gift for ' + r.name, due: addDays(date, -1), ideas: giftIdeas(r, { age: ageOn(r, date) }), card: cardIdea(r, cats) });
  if (left === 1) out.push({ kind: 'eve', title: r.name + ' \u2013 ' + c.toLowerCase() + ' tomorrow', due: addDays(date, -1), time: '21:00' });
  if (left === 0) out.push({ kind: 'wish', title: 'Wish ' + r.name + (c === 'Birthday' ? ' a happy birthday' : ''), due: date });
  return out;
}
export { parseKey };
