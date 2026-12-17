// Trips, dinner out, birthdays' follow-up: what an event with a place or a name makes in the other apps. Rules only; the engine runs them through ports and keeps one Undo.
import { addDays, daysBetween } from '../time/civil.js';
import { toMin, fromMin } from './dates.js';

export const TRIP_WORDS = /\b(trip|holiday|vacation|getaway|weekend away|flight to|fly to|visit to|camping|road trip)\b/i;
export const isTrip = (e) => e.kind === 'trip' || e.kind === 'flight' || (TRIP_WORDS.test(e.title || '') && (e.end && e.start && e.end.date > e.start.date || e.kind === 'flight'));
// a packing list for a trip (a Notes list): by length and the season word the title gives; plain items, no brand
const BASE = ['Passport or ID', 'Tickets and bookings', 'Phone and charger', 'Wallet and cards', 'Medicines', 'Toothbrush and toiletries'];
export function packingList(e) {
  const nights = Math.max(1, daysBetween(e.start.date, (e.end && e.end.date) || e.start.date)), days = Math.min(nights, 7), t = (e.title || '').toLowerCase(), out = [...BASE];
  out.push(days + ' ' + (days === 1 ? 'change' : 'changes') + ' of clothes', 'Underwear and socks (' + Math.min(nights + 1, 8) + ')');
  if (/beach|sea|island|coast/.test(t)) out.push('Swimwear', 'Sunscreen', 'Sunglasses'); if (/ski|snow|winter|mountain/.test(t)) out.push('Warm layers', 'Gloves and hat'); if (/camp|hike|trek/.test(t)) out.push('Sturdy shoes', 'Water bottle', 'Torch');
  if (e.kind === 'flight' || /\bflight|fly\b/.test(t)) out.push('Headphones', 'Something to read'); if (nights >= 4) out.push('Laundry bag');
  return { title: 'Pack for ' + (e.title || 'the trip'), items: [...new Set(out)] };
}
// chores that fall in the days away -> a proposal to clear them (the person decides); `chores` = [{id,name,due}]
export const choresToClear = (e, chores) => chores.filter((c) => c.due && c.due >= e.start.date && c.due <= ((e.end && e.end.date) || e.start.date));
// a dinner or lunch out with a place: tells Diet one meal is outside (asks first)
export const MEAL_WORDS = /\b(dinner|lunch|breakfast|brunch|supper)\b/i;
export function mealOut(e) { if (!e.place || e.allDay || !e.start.time) return null; const w = MEAL_WORDS.exec(e.title || ''); const m = toMin(e.start.time); const meal = w ? { breakfast: 'breakfast', brunch: 'lunch', lunch: 'lunch', dinner: 'dinner', supper: 'dinner' }[w[1].toLowerCase()] : e.kind === 'meal' ? (m < 600 ? 'breakfast' : m < 900 ? 'lunch' : 'dinner') : null; return meal ? { date: e.start.date, meal, place: e.place } : null; }
// a place -> a block in Schedule for the trip there ("leave by"), from minutes of travel and a buffer
export function leaveBy(e, minutes, buffer = 5) { if (!e.start.time || !minutes) return null; const t = toMin(e.start.time) - minutes - buffer; return { time: fromMin(Math.max(0, t)), minutes, buffer, date: t < 0 ? addDays(e.start.date, -1) : e.start.date }; }
