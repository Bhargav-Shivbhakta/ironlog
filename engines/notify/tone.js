// Wording (U-10): plain, friendly, one idea, everyday words, no numbers in the headline. Two tones: gentle and direct.
import { CFG } from './config.js';

const G = {
  safety: { gentle: 'Please look at this now', direct: 'Needs you now' },
  due: { gentle: 'Something is due soon', direct: 'Something is due' },
  nudge: { gentle: 'A small reminder', direct: 'Reminder' },
  tip: { gentle: 'A tip for today', direct: 'Today\'s tip' },
};
// the generic lock-screen words for one priority: the app name is the title, nothing private in the body
export const generic = (priority, tone, appName) => ({ title: appName, body: (G[priority] || G.nudge)[tone === 'direct' ? 'direct' : 'gentle'] });

export function partOfDay(minOfDay) {
  const P = CFG.part;
  return minOfDay < 5 * 60 ? 'tonight' : minOfDay < P.morningTo ? 'this morning' : minOfDay < P.afternoonTo ? 'this afternoon' : minOfDay < P.eveningTo ? 'this evening' : 'tonight';
}
// "3 things this morning" (gentle) or "3 things need you this morning" (direct).
export function bundleLine(n, minOfDay, tone) {
  const part = partOfDay(minOfDay);
  return tone === 'direct' ? `${n} things need you ${part}` : `${n} things ${part}`;
}
// the action button names
export const LABEL = { done: 'Done', snooze: 'Snooze', later: 'Later' };
export const snoozeLabel = (min) => (min >= 60 ? 'Snooze 1 hour' : `Snooze ${min} min`);
