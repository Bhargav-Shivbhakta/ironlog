// Settings and limits for To-Do. One personal `settings/todo` record holds the person's choices; nothing here is tied to named people or fixed lists.
export const RULES = { binDays: 30, binMax: 200, recents: 6, autoCapPerDay: 3, doneDays: 90, historyMax: 20, undoSeconds: 10, minTitle: 1, defaultListName: 'Tasks', maxLists: 30, maxTemplates: 30, maxFilters: 20, maxTags: 60 };
export const DEFAULTS = {
  view: 'today', sort: 'plan', showUndated: false, showDoneToday: true, cheer: false,                  // cheer (TODO-005): off by default, no sound
  nightlyBackup: true, lastBackup: null,                                                             // one copy a day on the server record `settings/todoBackup` (open tasks and the last 90 days), replaced each day
  defaultToday: false,                                                                                // a task typed with no day stays undated ("Someday") unless the person turns this on
  remind: { on: false },                                                                              // reminders.js merges its own defaults
  upnext: { sources: {}, tomorrowFrom: 18 * 60, leaveNow: false, prep: 10 },
  auto: {}, filters: [], recents: [], lastList: null, skipDigest: null, aiOn: false, voiceServer: false, mapsOn: false, storageOn: false, pushOn: false, emailIn: false,
  places: [],                                                                                        // places saved by name for location reminders
};
export const SETTING_KEYS = Object.keys(DEFAULTS);
