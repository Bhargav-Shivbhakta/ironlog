import { scheduleRules } from './schedule.js';
import { moneyRules } from './money.js';
import { bodyRules } from './body.js';
import { calendarRules } from './calendar.js';
import { ownRules } from './own.js';
export const allRules = (h) => [...scheduleRules(h), ...moneyRules(h), ...bodyRules(h), ...calendarRules(h), ...ownRules(h)];
