// Notes and lists: every limit, default and word the engine uses, in one place.
// The old 700,000-character document cap is gone: one record per item and per note (the caps below are per record or per list).
export const LIM = {
  notes: 5000, noteChars: 300000, items: 5000, lists: 500, title: 120, item: 400, trashDays: 30, binMax: 200, histDays: 30, histMax: 150,
  tags: 12, tag: 24, attachments: 20, fileBytes: 10 * 1024 * 1024, sections: 30, section: 40, recents: 8, templates: 40, paste: 500,
};
// note colours: stored value and name (features/notes/model.js COLS paints them with the Post-it tokens; the five older stored values are app keys)
export const COLORS = [['', 'No colour'], ['yellow', 'Yellow'], ['diet', 'Peach'], ['skin', 'Pink'], ['schedule', 'Lilac'], ['clock', 'Sky'], ['grocery', 'Mint'], ['sand', 'Sand'], ['grey', 'Grey']];
export const HIDE = ['keep', 'sink', 'hide'];                                   // what a ticked item does: stay, sink to the bottom, or hide
export const HIDE_LABEL = { keep: 'Stay where they are', sink: 'Sink to the bottom', hide: 'Hide' };
export const REMIND = [['off', 'Off'], ['day', 'On the day'], ['before', 'The day before']];     // at the list's own time (`remindAt`, gap 4), 09:00 when none is set
export const REMIND_AT = '09:00';
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const ROLES = ['owner', 'editor', 'viewer'];
export const DEFAULTS = {
  hide: 'sink', remind: 'day', pushText: 'hidden',                              // push text says "A list is due", never the items (notes can hold health and money)
  autoSort: true, learn: true, relockMin: 5, suggestTags: true, history: true,
  aiOn: false, storageOn: false, voiceServer: false, pushOn: false,             // outside services: off until the key exists on the server
  show: 'all', sort: 'edit', pinFirst: true, textSize: 'm', cols: 'auto', bar: 'always',   // how the widget looks (WID-141..146)
  auto: {}, recents: [], learnedSections: {}, tagPrefs: {}, often: {},
};
export const DEFAULT_SECTIONS = ['Produce', 'Bakery', 'Dairy', 'Meat and fish', 'Frozen', 'Pantry', 'Drinks', 'Household', 'Skin care', 'Other'];
export const KINDS = { list: 'Checklist', note: 'Note' };
