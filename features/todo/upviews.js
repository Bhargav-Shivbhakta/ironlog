// The Up next widget bodies (S, M, L, Wide, Tall), taken from design/widgets/upnext.html. Items come from engines/todo/upnext.js
// (already ordered, already filtered to the apps the person chose); a source that could not answer is named under the list.
import { ic, esc, xr, empty } from './html.js';
import { APPS, ICONS, ACTIONS, label } from '../../engines/todo/upnext.js';
import { longDay } from './model.js';
import { addDays, timeShort, timesIn } from '../../engines/todo/dates.js';

const fmt = (m) => timeShort(('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2));
const lab = (x) => { const l = label(x); return x.min != null && x.app !== 'todo' && !x.now ? fmt(x.min) : timesIn(l); };
const appName = (a) => APPS[a] || a, appIcon = (a) => ICONS[a] || 'circle';
export function urow(x, o = {}) {
  const lead = x.act ? `<button type="button" class="tick" data-app="${esc(x.app)}" data-act="un.do|${esc(x.k)}" aria-pressed="false" aria-label="${ACTIONS[x.act] || 'Done'}: ${esc(x.title)}"><span>${ic('check')}</span></button>` : `<span class="umk" data-app="${esc(x.app)}">${ic(appIcon(x.app))}</span>`;
  const l = lab(x), sub = (l ? `<span class="${x.now ? 'now' : ''}">${esc(l)}</span><span class="dot" aria-hidden="true">·</span>` : '') + `<span class="ap">${esc(appName(x.app))}</span>` + (x.leaveNote ? `<span class="dot" aria-hidden="true">·</span>${esc(x.leaveNote)}` : x.leaveMin != null ? `<span class="dot" aria-hidden="true">·</span>Leave at ${esc(fmt(x.leaveMin))}` : '') + (x.sub && !o.short ? `<span class="dot" aria-hidden="true">·</span>${esc(x.sub)}` : '');
  return `<div class="wl un" data-ukey="${esc(x.k)}">${lead}<button type="button" class="tb t" data-act="un.open|${esc(x.k)}" aria-label="${esc(x.title)}, ${esc(l)}. Open in ${esc(appName(x.app))}"><span class="tl"><span class="tt">${esc(x.title)}</span></span><small>${sub}</small></button>${o.more !== false ? `<button type="button" class="icon-btn more" data-act="un.menu|ulater|${esc(x.k)}" aria-label="Later or open: ${esc(x.title)}">${ic('ellipsis')}</button>` : ''}</div>`;
}
const none = () => empty('circle-check', 'Nothing left today');
const stale = (U) => (U.stale && U.stale.length ? `<p class="wsub stale xr" role="status">${ic('wifi-off', 'icon--s')}May be out of date: ${esc(U.stale.map(appName).join(', '))} did not answer</p>` : '');
const S = (V) => { const U = V.up, x = U.first; if (!x) return none();
  return `<p class="s-lab">${esc(lab(x) || 'Today')}</p><button type="button" class="s-ttl" data-act="un.open|${esc(x.k)}">${esc(x.title)}</button><p class="wsub s-app xr" data-app="${esc(x.app)}">${ic(appIcon(x.app))}${esc(appName(x.app))}</p><div class="wfoot"><button type="button" class="btn btn--secondary btn--s" data-app="${esc(x.app)}" data-act="un.${x.act ? 'do' : 'open'}|${esc(x.k)}">${x.act ? ACTIONS[x.act] : 'Open'}</button></div>`; };
const M = (V) => { const U = V.up, L = U.today; return (L.length ? xr(L, 2, (x) => urow(x, { short: true })) : none()) + stale(U); };
const L_ = (V) => { const U = V.up, T = U.tomorrow, L = U.today;
  return (L.length ? xr(L, 3, (x) => urow(x)) : none()) + stale(U) + partner(V) + `<div class="wfoot2"><button type="button" class="btn btn--plain btn--s" data-act="un.sheet|utom">${ic('sunrise')}Tomorrow${T[0] ? ': ' + esc(T[0].title) + (T[0].min != null ? ' ' + fmt(T[0].min) : '') : ''}</button></div>`; };
const W = (V) => { const U = V.up, L = U.today, T = U.tomorrow;
  return `<div class="wcols"><div class="wcol"><p class="glab">Today <span class="c">${L.length} left</span></p>${L.length ? xr(L, 3, (x) => urow(x)) : none()}${stale(U)}${partner(V)}</div><div class="wcol"><p class="glab">Tomorrow, ${esc(longDay(addDays(V.today, 1)))} <span class="c">${T.length}</span></p>${T.length ? xr(T, 2, (x) => urow(x)) : empty('circle-check', 'Nothing yet')}</div></div>`; };
const T = (V) => { const U = V.up, L = U.today, Tm = U.tomorrow, timed = L.filter((x) => x.min != null), later = timed.filter((x) => x.min >= 1080), soon = timed.filter((x) => x.min < 1080), any = L.filter((x) => x.min == null);
  const grp = (name, list) => (list.length ? `<p class="glab">${esc(name)} <span class="c">${list.length}</span></p>` + list.map((x) => urow(x)).join('') : '');
  return (L.length ? grp('Next', soon) + grp('This evening', later) + grp('Any time today', any) : none()) + stale(U) + partner(V) + grp('Tomorrow, ' + longDay(addDays(V.today, 1)), Tm); };
// the partner's next thing, read-only, only for what they share
const partner = (V) => { const p = V.up && V.up.partner; return p && p.item ? `<p class="wsub partner xr">${ic('users', 'icon--s')}${esc(p.person.name)} next: ${esc(p.item.title)}${p.item.min != null ? ' ' + esc(fmt(p.item.min)) : ''}</p>` : ''; };
export const UN = { S, M, L: L_, W, T };
