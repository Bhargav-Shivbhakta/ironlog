// Weather-aware chores (chores-ten #16). A chore can say what weather it needs: `weather: 'dry'` (laundry outside, windows, the car) or `'mild'` (the balcony, the garden).
// The forecast is the server's normalised one (functions/adapters/openmeteo.js: days[{date, code, maxC, minC, rainPct}]). Nothing is moved without asking. Pure.
import { statusFor } from './rules.js';
import { addDays } from '../time/civil.js';

export const NEEDS = [['dry', 'A dry day'], ['mild', 'A mild day']];
const SHORT_DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// is this forecast day fine for the need? A missing figure is not held against the day.
export function dayFits(day, need) {
  if (!day) return null;
  const rain = day.rainPct == null ? 0 : day.rainPct, wet = rain >= 40 || (day.code != null && day.code >= 51);
  if (need === 'dry') return !wet && !(day.code >= 95);
  if (need === 'mild') return !wet && (day.maxC == null || (day.maxC >= 8 && day.maxC <= 30)) && (day.minC == null || day.minC >= 0);
  return true;
}
export const whyNot = (day, need) => (need === 'mild' && day.maxC != null && day.maxC < 8 ? 'Cold' : need === 'mild' && day.maxC != null && day.maxC > 30 ? 'Very hot' : 'Rain likely');
// suggestions for the chores that need weather: keep, or move to the next good day within `look` days. chores: the active chores.
export function suggest(chores, forecast, today, { look = 4, sync = {}, nameOfDay = (d) => SHORT_DAY[new Date(d + 'T12:00:00Z').getUTCDay()] } = {}) {
  const by = Object.fromEntries(((forecast && forecast.days) || []).map((d) => [d.date, d])), items = [];
  for (const c of chores) {
    if (!c.weather || !['dry', 'mild'].includes(c.weather)) continue;
    const st = statusFor(c, today, sync); if (st !== 'today' && st !== 'overdue') continue;
    const now = by[today]; if (!now) continue;
    if (dayFits(now, c.weather)) { items.push({ kind: 'good', choreId: c.id, name: c.name, text: (c.weather === 'dry' ? 'Dry today: a good day for ' : 'Mild today: a good day for ') + c.name }); continue; }
    let to = null; for (let i = 1; i <= look; i++) { const d = addDays(today, i); if (by[d] && dayFits(by[d], c.weather)) { to = d; break; } }
    items.push(to ? { kind: 'move', choreId: c.id, name: c.name, to, text: whyNot(now, c.weather) + ' today. Move ' + c.name + ' to ' + nameOfDay(to) + '?' }
      : { kind: 'none', choreId: c.id, name: c.name, text: 'No good day in the next ' + look + ' for ' + c.name + '. Leave it where it is.' });
  }
  return items;
}
