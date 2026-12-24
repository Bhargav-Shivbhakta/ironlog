// Every threshold, default and list the Clock engine uses lives here (no other file carries these as literals).
export const CFG = {
  snooze: { options: [5, 9, 10, 15], fallback: 9 },                         // minutes; the one the person used last is remembered
  timers: { presets: [5, 10, 20], max: 99 * 3600 + 59 * 60 + 59, recents: 6, starters: [['Pasta', 600], ['Tea', 240], ['Laundry', 2700], ['Bread', 2100]] },
  focus: { presets: [[25, 5], [50, 10], [15, 5]], rounds: 4, goalDefault: 180, minWork: 1, maxWork: 180, maxBreak: 60, addSec: 60, labelMax: 80 },
  ring: { loopMs: 1400, catchUpMin: 10, minuteMs: 60000 },                    // live Hub watcher: look at every minute since the last check, at most the last 10
  history: { cap: 200 },                                                     // DATA-MODEL: history kept to 200 entries in settings.clock
  sleep: { goalHours: 8, windDownMin: 30, getReadyMin: 30, minHours: 4, maxHours: 12 },
  call: { from: 8 * 60, to: 21 * 60 + 30 },                                  // a good hour to call someone, local to them
  night: { from: 19, to: 6 },                                                // fallback day/night by clock when no place is known
  together: { max: 5, staleSec: 45 },
  alarm: { labelMax: 60, maxAlarms: 60, pre: [10, 30], nag: [5, 10], nagTimes: 6 },     // early nudge minutes; ring again every N min, at most nagTimes times
  reminders: { door: 'clock', link: '#clock', horizonDays: 8 },
  auto: { focusBlockMin: 25, pledgeMin: 15 },
};
export const MODES = ['do', 'ask', 'off'];
