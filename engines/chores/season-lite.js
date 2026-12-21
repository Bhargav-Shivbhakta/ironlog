// The read side of seasons (what the Today peek needs): is a chore in season, and the day it is back. season.js has the rest.
export const validSeason = (s) => !!s && /^\d\d-\d\d$/.test(s.from || '') && /^\d\d-\d\d$/.test(s.to || '') && s.from.slice(0, 2) >= '01' && s.from.slice(0, 2) <= '12' && s.to.slice(0, 2) >= '01' && s.to.slice(0, 2) <= '12';
export function inSeason(c, today) {
  const s = c && c.season; if (!validSeason(s)) return true;
  const md = today.slice(5);
  return s.from <= s.to ? md >= s.from && md <= s.to : md >= s.from || md <= s.to;
}
  // the first day the chore is back (a date), or null when it is in season now
export function backOn(c, today) {
  if (inSeason(c, today)) return null;
  const y = +today.slice(0, 4), a = y + '-' + c.season.from; return a > today ? a : (y + 1) + '-' + c.season.from;
}
