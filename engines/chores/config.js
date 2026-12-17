// Every number the Chores engine decides with, in one place.
export const CFG = {
  defaultMinutes: 10,
  effort: { 1: 0.8, 2: 1, 3: 1.4 },          // effort factor on minutes: a heavy job counts for more than the clock says
  fair: { weeks: 4, tieWithin: 0.05 },       // load over 4 weeks; loads within 5% are a tie (ties alternate)
  remind: { before: { minutes: 30, noTimeAt: '09:00' }, after: { minutes: 120, max: 2, eveningAt: '20:00' }, quiet: { from: '22:00', to: '07:00' } },
  fit: { wake: '07:00', sleep: '22:00', gap: 5, defaultMinutes: 15 },
  insights: { minWeeks: 2, slipWeeks: 3, even: 0.1 },
  learn: { minRuns: 3, window: 8 },          // time estimate learns from the last 8 real completions (at least 3)
  levels: { light: 1.5, normal: 1, thorough: 0.6 },
  proposalDays: 7,
};
export const REASONS = ['Unavailable today', 'Missing supplies', 'Needs repair first', 'Passing to someone else'];
export const LATER = [[1, 'Tomorrow'], [3, 'In 3 days'], [7, 'In a week'], [14, 'In 2 weeks']];
