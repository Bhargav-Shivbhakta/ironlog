// Weekly recap per bundle (analytics-ten.md §5): Body, Home, Day. Written by rules from the week's numbers (the adapter makes them).
// Three sentences at most, one small chart, one action, the basis ("from 5 of 7 days"). A bundle with under 3 days of data is skipped.
import { RULES } from './config.js';
import { weekday } from '../time/civil.js';
import { BANNED_CAUSE, JARGON, plural } from './wording.js';

const have = (x) => x != null;
const num = (n) => Math.round(n).toLocaleString('en-US');
const WORD = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];

// metrics.body = {days, trainDone, trainPlanned, dietOnTarget, dietDays, weight: {state:'flat'|'down'|'up', kg}|null, shortSleepHeavy, strip:[{train, diet}]}
const BODY = {
  id: 'body', title: 'Body', unit: 'days',
  parts: [
    (m) => (have(m.trainPlanned) && m.trainPlanned > 0 ? 'You trained ' + m.trainDone + ' of ' + m.trainPlanned + ' sessions' + (have(m.dietDays) && m.dietDays > 0 ? ' and ate on target ' + m.dietOnTarget + ' of ' + m.dietDays + ' days.' : '.') : have(m.dietDays) && m.dietDays > 0 ? 'You ate on target ' + m.dietOnTarget + ' of ' + m.dietDays + ' days.' : null),
    (m, o) => (m.weight && !o.hide.includes('weight') ? 'Your weight is ' + ({ flat: 'flat', down: 'going down', up: 'going up' }[m.weight.state]) + ' at ' + m.weight.kg + ' kg.' : null),
    (m, o) => (m.shortSleepHeavy > 0 && !o.hide.includes('sleep') ? 'Sleep was short on ' + WORD[Math.min(7, m.shortSleepHeavy)] + ' heavy ' + (m.shortSleepHeavy === 1 ? 'day.' : 'days.') : null),
  ],
  chart: (m) => ({ form: 'weekStrip', days: m.strip || [] }),
  action: (m, o) => (m.shortSleepHeavy > 0 && !o.hide.includes('sleep') ? { id: 'schedule.planWeek', label: "Plan next week's heavy days", params: { rule: 'afterGoodSleep' } } : { id: 'training.openPlan', label: 'Open your plan', params: {} }),
};
// metrics.home = {days, choresDone, choresTotal, spend: {under: n} | {over: n} | null}
const HOME = {
  id: 'home', title: 'Home', unit: 'days',
  parts: [
    (m) => (have(m.choresTotal) && m.choresTotal > 0 ? m.choresDone + ' of ' + m.choresTotal + ' chores done' + (m.spend ? '; spending is ' + num(m.spend.under != null ? m.spend.under : m.spend.over) + (m.spend.under != null ? ' under plan.' : ' over plan.') : '.') : m.spend ? 'Spending is ' + num(m.spend.under != null ? m.spend.under : m.spend.over) + (m.spend.under != null ? ' under plan.' : ' over plan.') : null),
  ],
  chart: (m) => ({ form: m.spend ? 'paceLine' : 'splitBar', done: m.choresDone, total: m.choresTotal }),
  action: (m) => (m.spend && m.spend.over != null ? { id: 'budget.move', label: 'Move ' + num(Math.min(m.spend.over, 40)) + ' to Groceries', params: {} } : { id: 'chores.swap', label: 'Swap one chore', params: {} }),
};
// metrics.day = {days, tasksDone, tasksTotal, focusH, pledgeRate (0..1)|null, bars:[tasks done per day]}
const DAY = {
  id: 'day', title: 'Day', unit: 'days',
  parts: [
    (m) => {
      const bits = [];
      if (have(m.tasksTotal) && m.tasksTotal > 0) bits.push('finished ' + m.tasksDone + ' of ' + m.tasksTotal + ' tasks');
      if (have(m.focusH) && m.focusH > 0) bits.push(m.focusH + ' h of focus');
      if (have(m.pledgeRate)) bits.push('kept ' + Math.round(m.pledgeRate * 100) + '% of pledges');
      return bits.length ? 'You ' + bits.join(', ') + '.' : null;
    },
  ],
  chart: (m) => ({ form: 'dayBars', bars: m.bars || [] }),
  action: () => ({ id: 'schedule.planWeek', label: 'Plan the week', params: {} }),
};
export const BUNDLES = [BODY, HOME, DAY];

// opts: {hide: ['weight', 'sleep', 'skin'] things the person turned off for recaps}
export function recap(metrics, today, opts = {}) {
  const o = Object.assign({ hide: [] }, opts), min = RULES.recap.minDays;
  return BUNDLES.map((b) => {
    const m = metrics && metrics[b.id], days = m && m.days;
    if (!m || !(days >= min)) return { bundle: b.id, title: b.title, skipped: true, needs: plural(min - (days || 0), 'more day of records', 'more days of records') };
    const sentences = b.parts.map((p) => p(m, o)).filter(Boolean).slice(0, 3);
    if (!sentences.length) return { bundle: b.id, title: b.title, skipped: true, needs: 'Nothing to report yet' };
    const text = sentences.join(' ').toLowerCase(), bad = BANNED_CAUSE.concat(JARGON).filter((w) => new RegExp('\\b' + w + '\\b').test(text));
    if (bad.length) throw new Error('recap ' + b.id + ' breaks the wording rules: ' + bad.join(', '));
    return { bundle: b.id, title: b.title, skipped: false, sentences, basis: 'From ' + days + ' of 7 days.', chart: b.chart(m), action: b.action(m, o), updated: today };
  });
}
export const isRecapDay = (today) => weekday(today) === 0;      // Sunday evening
