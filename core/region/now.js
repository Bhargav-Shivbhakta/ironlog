// The two region choices the first paint needs, read without loading core/region/region.js (the shell budget): the person's locale and their
// date format. Language and region writes both (localStorage hub.locale and hub.region).
const ls = () => { try { return globalThis.localStorage || null; } catch { return null; } };
const device = () => (typeof navigator !== 'undefined' && (navigator.languages?.[0] || navigator.language)) || undefined;
// only a locale Intl accepts (a test machine can report "C" or "en-US@posix"): else undefined, the browser's own
const ok = (l) => { try { return l && Intl.DateTimeFormat.supportedLocalesOf([l]).length ? l : undefined; } catch { return undefined; } };
let seen = null, good;
export function locale() { let l; try { l = ls()?.getItem('hub.locale') || device(); } catch { l = device(); } if (l !== seen) { seen = l; good = ok(l); } return good; }
export function dateFormat() { try { return JSON.parse(ls()?.getItem('hub.region') || '{}').dateFormat || ''; } catch { return ''; } }
// "Wed Dec 23" (or "Wed 23 Dec", "12/23", "23/12", "2026-12-23") for the sidebar's clock
export function shortDate(d = new Date()) {
  const f = dateFormat(), z = (n) => String(n).padStart(2, '0');
  if (f === 'iso') return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  if (f === 'mdy') return `${d.getMonth() + 1}/${d.getDate()}`;
  if (f === 'dmy') return `${d.getDate()}/${d.getMonth() + 1}`;
  const loc = f === 'med' ? 'en-US' : f === 'dmy-med' ? 'en-GB' : locale();
  try { return new Intl.DateTimeFormat(loc, { weekday: 'short', day: 'numeric', month: 'short' }).format(d).replace(',', ''); } catch { return d.toDateString().slice(0, 10); }
}
