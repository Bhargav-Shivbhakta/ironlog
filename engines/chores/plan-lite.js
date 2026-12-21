// The read side of the plan (what the Today peek needs): who did a tick, and what is due now. plan.js has the rest.
import { statusFor, doneToday } from './rules.js';

// who did a completion: new records hold `doers` (an array), old ones the text 'A & B' in `by`
export const byList = (h) => (Array.isArray(h.doers) ? h.doers : Array.isArray(h.by) ? h.by : String(h.by == null ? '' : h.by).split(' & ').map((s) => s.trim()).filter(Boolean));
export const didIt = (h, name) => byList(h).indexOf(name) !== -1;
export const isMine = (c, who) => (c.assignedTo || []).indexOf(who) !== -1;
export function dueNow(chores, today, sync) {
  return chores.filter((c) => !doneToday(c, today) && ['overdue', 'today'].indexOf(statusFor(c, today, sync)) !== -1);
}
