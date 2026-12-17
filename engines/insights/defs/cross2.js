// Cross-app X2 and X4 to X10 (analytics-ten.md §4). Weekly or daily pairs through the same factory as custom insights; X6 and X9 are in slots.js.
import { RULES } from '../config.js';
import { pairDef } from '../custom.js';

const Q = RULES.cross;
const X = (id, spec) => pairDef(Object.assign({ id, cross: true }, spec));
export const X2 = X('X2', { first: 'calories', second: 'weightChange', weeks: 12, min: Q.food, partner: 'never',
  text: { headline: 'Keep your food near your target.', support: 'Your weight rose in the weeks you ate more.', action: { id: 'diet.openTargets', label: 'Review your target' } } });
export const X4 = X('X4', { first: 'sleep', second: 'skinFlare', grain: 'day', weeks: 56, cut: RULES.cross.sleep.cutH, want: 'lower', min: Q.skin, minEvents: Q.skin.flareDays, partner: 'never',
  text: { headline: 'Try an earlier bedtime.', support: 'Flare-ups came more often after short nights.', action: { id: 'schedule.earlyNight', label: 'Set an earlier bedtime' } } });
export const X5 = X('X5', { first: 'water', second: 'energyRating', grain: 'day', weeks: 28, cut: Q.water.cutMl, min: Q.water, partner: 'view',
  text: { headline: 'Drink a little more water.', support: 'You felt more energetic on those days.', action: { id: 'water.addReminder', label: 'Add a water reminder' } } });
export const X7 = X('X7', { first: 'snacksBought', second: 'daysOver', weeks: 8, min: Q.snacks, partner: 'view',
  text: { headline: 'Swap snacks on your list.', support: 'You ate over your target more in snack weeks.', action: { id: 'grocery.swapSnacks', label: 'Swap snacks on the list' } } });
export const X8 = X('X8', { first: 'legDay', second: 'choreEffort', grain: 'day', weeks: 42, lag: 'next', cut: 1, min: Q.chores, partner: 'view',
  text: { headline: 'Keep the day after legs light.', support: 'Chores took more effort the day after leg day.', action: { id: 'chores.move', label: 'Move a chore' } } });
export const X10 = X('X10', { first: 'sleep', second: 'pledgeKept', weeks: 12, min: Q.pledge, partner: 'view',
  text: { headline: 'Keep your bedtime steady.', support: 'You kept more pledges in weeks you slept well.', action: { id: 'pledge.bedtime', label: 'Keep the bedtime pledge' } } });
export const CROSS2 = [X2, X4, X5, X7, X8, X10];
