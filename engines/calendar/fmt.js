// Days, times and lengths as people say them ("Mon 14 Dec", "1 h 30 min"), for every message and preview. Words go through t().
import { t } from './strings.js';
import { weekday } from '../time/civil.js';

const WDS = () => [t('Sun'), t('Mon'), t('Tue'), t('Wed'), t('Thu'), t('Fri'), t('Sat')];
const MOS = () => [t('Jan'), t('Feb'), t('Mar'), t('Apr'), t('May'), t('Jun'), t('Jul'), t('Aug'), t('Sep'), t('Oct'), t('Nov'), t('Dec')];
const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
export const niceDayMonth = (day, month) => t('{d} {mon}', { d: +day, mon: MOS()[month - 1] });
// "Mon 14 Dec"; the year is added when it is not the year of `today` (or always, when today is not known)
export function niceDate(date, today = null) {
  if (!isDay(date)) return String(date || '');
  const s = t('{wd} {day}', { wd: WDS()[weekday(date)], day: niceDayMonth(+date.slice(8), +date.slice(5, 7)) });
  return today && today.slice(0, 4) === date.slice(0, 4) ? s : t('{date} {year}', { date: s, year: date.slice(0, 4) });
}
// "24 Dec 2026": what an input holds, and what it takes back
export const niceInput = (date) => (isDay(date) ? t('{date} {year}', { date: niceDayMonth(+date.slice(8), +date.slice(5, 7)), year: date.slice(0, 4) }) : String(date || ''));
export const niceWhen = (date, time, today = null) => (time ? t('{date}, {time}', { date: niceDate(date, today), time }) : niceDate(date, today));
export const niceDur = (n) => (n < 60 ? t('{n} min', { n }) : n % 60 ? t('{h} h {m} min', { h: Math.floor(n / 60), m: n % 60 }) : t('{h} h', { h: n / 60 }));
