import { scheduleRules } from './schedule.js';
import { moneyRules } from './money.js';
import { bodyRules } from './body.js';
export const allRules = (h) => [...scheduleRules(h), ...moneyRules(h), ...bodyRules(h)];
