// A settings choice list that always holds the value already saved: [[value, label], ...] plus [cur, String(cur)] when cur is set
// and is not one of the values (so a picker never shows a blank for a value saved elsewhere). (C-1: Grocery and Water copies until 2026-12-26.)
export const withCurrent = (list, cur) => (cur == null || list.some(([v]) => v === cur) ? list : [...list, [cur, String(cur)]]);
