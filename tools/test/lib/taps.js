// Tap counting for jobs. A tap = one real pointer click on a control (a {click} step) that is not marked "setup" (a prerequisite) or "undo" (an Undo tap on a toast).
// Typing, fill, expect, wait and toast steps are not taps. A job is "daily" (job.daily true, or job.frequency 'daily')
// unless it says otherwise; everything else is weekly. Limits: daily <= 2, weekly <= 3 (a job marked "once" is exempt from the weekly limit).
const MAX_DAILY = 2, MAX_WEEKLY = 3;
const isTap = (s) => !!s && s.click != null && !s.setup && !s.undo;
// A job starts from a fresh page unless it declares "chain": true (it then continues from the previous job's state; its count is still its own clicks).
const chained = (j) => j.chain === true;
const freq = (j) => (j.frequency ? String(j.frequency).toLowerCase() : j.daily ? 'daily' : 'weekly');
const limit = (j) => (freq(j) === 'daily' ? MAX_DAILY : j.once ? Infinity : MAX_WEEKLY);
// Static count of tap steps in a job file (what the job would count if every click lands).
const countSteps = (steps) => (steps || []).filter(isTap).length;
// Returns null when fine, else a plain message. `real` is the count the runner measured.
function verdict(j, real) {
  const declared = Number.isFinite(j.taps) ? j.taps : null, lim = limit(j), f = freq(j);
  if (declared != null && real > declared) return `real taps ${real} exceed declared ${declared}`;
  if (real > lim) return `${f} job needs ${real} taps (max ${lim})`;
  return null;
}
module.exports = { chained, MAX_DAILY, MAX_WEEKLY, isTap, freq, limit, countSteps, verdict };
