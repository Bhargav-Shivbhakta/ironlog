// The hour grid for Day and Week: blocks sit where their time is, side by side when they overlap, with a now-line.
// New layout (not in the approved mockup): listed under "For the CEO" in README.md. The List view stays the full accessible view.
import { ic, esc } from './html.js';
import { hmShow as hm, dn, shortDay, longDay, appOf, colorStyle } from './model.js';
import { t } from '../../engines/calendar/strings.js';
import { hexColor } from '../../engines/calendar/model.js';
import * as G from '../../engines/calendar/grid.js';

export const PPH = 52;                                   // pixels (at normal text size) for one hour; the grid scales with text size through CSS
const movable = (it) => it.src === 'event' && !it.readOnly && it.who !== 'partner' && it.t != null;
const sub = (it) => (it.dur >= 45 ? hm(it.t) + ' \u2013 ' + hm(it.t + it.dur) : hm(it.t));
function block(x, hrs, it) {
  const span = hrs.to - hrs.from, top = ((x.top - hrs.from) / span) * 100, h = (x.len / span) * 100, w = 100 / x.lanes, mv = movable(it);
  return `<button type="button" class="tg-b${x.len < 30 ? ' tg-s' : ''}${it.done ? ' done' : ''}${it.src === 'routine' || it.src === 'chore' ? ' faint' : ''}" data-act="cal.item|${esc(it.id)}" data-app="${esc(appOf(it))}" data-tgid="${esc(it.id)}" data-t="${it.t}" data-dur="${x.len}" data-date="${it.date}"${mv ? ' data-tgmove' : ''} style="${hexColor(it.color) ? `--evc:${hexColor(it.color)};` : ''}top:${top.toFixed(3)}%;height:${h.toFixed(3)}%;left:${(x.lane * w).toFixed(3)}%;width:${w.toFixed(3)}%"><span class="tg-t">${esc(it.title)}</span>${x.len < 50 ? `<span class="sr-only">, ${esc(hm(it.t) + (it.dur ? ' \u2013 ' + hm(it.t + it.dur) : ''))}</span>` : ''}${x.len >= 50 ? `<span class="tg-m">${esc(sub(it))}</span>` : ''}${mv ? `<span class="sr-only">. ${esc(t('Alt + arrows move it. Shift + arrows resize.'))}</span>` : ''}</button>${mv ? `<span class="tg-rs" data-tgresize="${esc(it.id)}" style="top:calc(${(top + h).toFixed(3)}% - .75rem);left:${(x.lane * w).toFixed(3)}%;width:${w.toFixed(3)}%" aria-hidden="true"></span>` : ''}`;
}
// dates: one day (Day) or seven (Week). V.day(date) gives the items, already filtered and in order.
// split (rating gap 8, the couples view): one day as columns side by side, [{label, keep(item)}]; a shared event sits in both columns
export const coupleCols = (V) => [{ label: t('You'), keep: (i) => i.who !== 'partner' }, { label: V.partnerName || t('Partner'), keep: (i) => i.who === 'partner' || i.who === 'both' }];
// Week with split (2026-12-25): each day becomes a pair of columns, you and your partner, under one day heading.
export function hourGrid(V, dates, { act = 'cal.day', split = null } = {}) {
  const days = dates.slice(), week = days.length > 1;
  if (split) { const base = V.day; V = { ...V, day: (x) => { const k = String(x).split('#'), c = split[+k[1]]; return base(k[0]).filter(c ? c.keep : () => true); } }; dates = days.flatMap((d) => split.map((_, i) => d + '#' + i)); }
  const lab = (d) => (split ? split[+String(d).split('#')[1]].label : null), real = (d) => String(d).split('#')[0];
  const all = dates.flatMap((d) => V.day(d)), timed = all.filter((i) => i.t != null), hrs = G.hoursFor(timed, V.settings.window);
  const dayBtn = (d, span) => `<button type="button" class="tg-dh${d === V.today ? ' is-today' : ''}" data-act="${act}|${d}" aria-pressed="${d === V.sel}"${span ? ` style="grid-column:span ${span}"` : ''}>${esc(shortDay(d).split(' ')[0])} <b>${dn(d)}</b><span class="sr-only">, ${esc(longDay(d) + (d === V.today ? ', ' + t('today') : ''))}</span></button>`;
  const who = (d) => `<span class="tg-dh tg-who"${week ? ` title="${esc(lab(d))}"` : ''}><b>${esc(lab(d))}</b></span>`;
  const head = split ? `<div class="tg-head" aria-hidden="false"><span></span>${week ? days.map((d) => dayBtn(d, split.length)).join('') + '<span></span>' : ''}${dates.map(who).join('')}</div>` : week ? `<div class="tg-head" aria-hidden="false"><span></span>${dates.map((d) => dayBtn(d)).join('')}</div>` : '';
  const ad = dates.some((d) => V.day(d).some((i) => i.t == null)) ? `<div class="tg-ad">${dates.map((d) => `<div>${V.day(d).filter((i) => i.t == null).slice(0, 3).map((i) => `<button type="button" class="tg-a" data-act="cal.item|${esc(i.id)}" data-app="${esc(appOf(i))}"${colorStyle(i)}>${esc(i.title)}</button>`).join('')}</div>`).join('')}</div>` : '';
  const rows = []; for (let h = hrs.from; h < hrs.to; h += 60) rows.push(`<span class="tg-h" style="top:${(((h - hrs.from) / (hrs.to - hrs.from)) * 100).toFixed(3)}%">${esc(hm(h))}</span>`);
  const cols = dates.map((d) => {
    const items = V.day(d), lay = G.layout(items.filter((i) => i.t != null)), today = real(d) === V.today, now = G.nowAt(V.nowMin, hrs, today);
    return `<div class="tg-col${today ? ' is-today' : ''}${split && +String(d).split('#')[1] > 0 ? ' tg-pair' : ''}" data-date="${real(d)}" role="group" aria-label="${esc((split ? lab(d) + ', ' : '') + longDay(real(d)))}">${lay.map((x) => block(x, hrs, x.item)).join('')}${now != null ? `<i class="tg-now" style="top:${(((now - hrs.from) / (hrs.to - hrs.from)) * 100).toFixed(3)}%" aria-hidden="true"></i>` : ''}</div>`;
  }).join('');
  const none = !timed.length ? `<p class="wsub tg-none">${esc(t('Nothing at a set time.'))}</p>` : '';
  return `<div class="tg${dates.length > 1 ? ' tg-week' : ''}${split ? ' tg-split' : ''}${split && week ? ' tg-split-week' : ''}" data-tg data-from="${hrs.from}" data-to="${hrs.to}" data-days="${dates.length}" style="--tg-rows:${(hrs.to - hrs.from) / 60};--tg-n:${dates.length}">${head}${ad}${none}<p class="tg-live" role="status" aria-live="polite"></p><div class="tg-scroll"><div class="tg-body"><div class="tg-gut" aria-hidden="true">${rows.join('')}</div><div class="tg-cols">${cols}</div></div></div></div>`;
}
export { ic };
// keep the scroll place across a redraw; first time: the hour before now (today) or before the first block
const keepAt = new WeakMap();
export function saveScroll(root) { const s = root && root.querySelector('.tg-scroll'); return s ? { top: s.scrollTop, key: root.querySelector('[data-tg]').dataset.days } : null; }
export function restoreScroll(root, V, saved) {
  const s = root && root.querySelector('.tg-scroll'), g = root && root.querySelector('[data-tg]'); if (!s || !g) return;
  const room = s.scrollHeight - s.clientHeight; if (saved && saved.key === g.dataset.days) { s.scrollTop = saved.top; return; }
  const from = +g.dataset.from, to = +g.dataset.to, first = [...g.querySelectorAll('.tg-b')].map((b) => +b.dataset.t).sort((a, b) => a - b)[0];
  const at = g.querySelector('.tg-col.is-today') ? V.nowMin : first != null ? first : from; s.scrollTop = Math.max(0, Math.min(room, ((at - 60 - from) / (to - from)) * s.scrollHeight)); void keepAt;
}
