// Seasonal chores and seasonal projects (chores-ten #10). A chore with `season: {from: 'MM-DD', to: 'MM-DD'}` is only due inside that window (it may run over New Year);
// outside it the chore rests: not due, not late, not counted. A project is a list of jobs spread over the weeks you choose, one yearly chore per job. Pure.
import { addDays, weekday } from '../time/civil.js';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// ready-made windows, by month, for the northern or southern half of the year
export const SEASONS = { north: [['spring', 'Spring', '03-01', '05-31'], ['summer', 'Summer', '06-01', '08-31'], ['autumn', 'Autumn', '09-01', '11-30'], ['winter', 'Winter', '12-01', '02-28']] };
SEASONS.south = SEASONS.north.map(([id, t, f, to]) => [id, t, ...({ '03-01': ['09-01', '11-30'], '06-01': ['12-01', '02-28'], '09-01': ['03-01', '05-31'], '12-01': ['06-01', '08-31'] }[f])]);
export const validSeason = (s) => !!s && /^\d\d-\d\d$/.test(s.from || '') && /^\d\d-\d\d$/.test(s.to || '') && s.from.slice(0, 2) >= '01' && s.from.slice(0, 2) <= '12' && s.to.slice(0, 2) >= '01' && s.to.slice(0, 2) <= '12';
export function inSeason(c, today) {
  const s = c && c.season; if (!validSeason(s)) return true;
  const md = today.slice(5);
  return s.from <= s.to ? md >= s.from && md <= s.to : md >= s.from || md <= s.to;
}
const md = (x) => { const [m, d] = x.split('-').map(Number); return MON[m - 1] + ' ' + d; };
export const seasonLabel = (s) => (validSeason(s) ? md(s.from) + ' to ' + md(s.to) : '');
// the first day the chore is back (a date), or null when it is in season now
export function backOn(c, today) {
  if (inSeason(c, today)) return null;
  const y = +today.slice(0, 4), a = y + '-' + c.season.from; return a > today ? a : (y + 1) + '-' + c.season.from;
}
// the days of a window, so a project can be spread: one per week on `weekday` (0 Sunday .. 6 Saturday), first week = the one holding `from`
export function weeksBetween(from, to, onDay = 6) {
  const out = []; let d = addDays(from, (onDay - weekday(from) + 7) % 7);
  for (; d <= to; d = addDays(d, 7)) out.push(d);
  return out;
}
// project: {name, jobs: [{name, minutes?, room?}], from, to, who: [ids], day?: weekday}. Returns the chores to create (nothing is saved here), jobs spread evenly over the weeks, people in turn.
export function spreadProject(p) {
  const jobs = (p.jobs || []).filter((j) => j && String(j.name || '').trim()), name = String(p.name || '').trim();
  if (!name) return { error: 'name', message: 'Give the project a name' }; if (!jobs.length) return { error: 'jobs', message: 'Add at least one job' };
  if (!p.from || !p.to || p.to < p.from) return { error: 'dates', message: 'Pick a start day and a later end day' };
  const weeks = weeksBetween(p.from, p.to, p.day == null ? 6 : p.day); if (!weeks.length) return { error: 'dates', message: 'No ' + ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][p.day == null ? 6 : p.day] + ' between those days' };
  const who = (p.who && p.who.length ? p.who : [null]).filter((x) => x !== undefined);
  const chores = jobs.map((j, i) => ({ name: String(j.name).trim().slice(0, 80), room: j.room || name, category: j.room || name, estimatedMinutes: Math.max(1, Math.round(+j.minutes) || 30), freqType: 'everyNDays', freqDays: 365,
    startDate: weeks[Math.min(weeks.length - 1, Math.floor((i * weeks.length) / jobs.length))], assignedTo: who[i % who.length] ? [who[i % who.length]] : [], effort: 3, project: name, notes: null }));
  return { chores, weeks: weeks.length };
}
