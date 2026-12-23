// The view model: one range of days from every source, with the settings' filter applied by the engine's pure view functions (engines/calendar/views.js).
// Nothing here writes; views and sheets read it. Names of people come from the household, never from the code.
import { addDays } from '../../engines/time/civil.js';
import * as Vw from '../../engines/calendar/views.js';
import { monday, dow, dn, mon, hm, monthFirst, isoWeek, toMin } from '../../engines/calendar/dates.js';
import { hexColor } from '../../engines/calendar/model.js';
import { APP, SRC } from '../../engines/calendar/sources.js';
import { t } from '../../engines/calendar/strings.js';
import { timeText } from '../../core/ui/time-text.js';

export const WD = Vw.WEEKDAYS, MO = Vw.MONTHS, WS = WD.map((x) => x.slice(0, 3)), MS = MO.map((x) => x.slice(0, 3)), WL = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
export { APP, SRC, hm, dn, mon, dow, monday, isoWeek, toMin };
// a time of day as the person reads it (core/ui/time-text.js: their locale and 12/24-hour setting); hm stays the stored shape for drafts and acts
export const hmShow = (m) => timeText(m);
// an event's own colour, when the person chose one (old stored theme colours mean "the Calendar's own")
export const colorStyle = (it) => (hexColor(it && it.color) ? ` style="--evc:${hexColor(it.color)}"` : '');
export const longDay = (s) => WD[dow(s)] + ' ' + dn(s) + ' ' + MO[mon(s)];
export const shortDay = (s) => WS[dow(s)] + ' ' + dn(s);
export const dayName = (V, s, short) => (s === V.today ? t('Today') : s === addDays(V.today, 1) ? t('Tomorrow') : s === addDays(V.today, -1) ? t('Yesterday') : short ? shortDay(s) : longDay(s));
export const moLabel = (k7) => MO[+k7.slice(5, 7) - 1] + ' ' + k7.slice(0, 4);
export const fromNow = (V, it) => { if (it.t == null || it.date !== V.today) return ''; const m = it.t - V.nowMin; return m < 0 ? '' : m < 60 ? t('in {n} min', { n: m }) : t('in {n} h', { n: Math.floor(m / 60) }) + (m % 60 ? ' ' + (m % 60) + ' min' : ''); };
export const whenTxt = (it) => (it.t == null ? t('All day') : hmShow(it.t) + '\u2013' + hmShow(it.t + (it.dur || 0)) + (it.dur ? ' \u00b7 ' + (it.dur < 60 ? it.dur + ' min' : it.dur % 60 ? Math.floor(it.dur / 60) + ' h ' + (it.dur % 60) + ' min' : it.dur / 60 + ' h') : ''));

// the quiet line under a title: place or "Video call", the source, who it belongs to, a progress word
export function subOf(V, it) {
  const p = [];
  if (it.src === 'event') { if (it.link) p.push(t('Video call')); else if (it.place) p.push(it.place); if (it.shownIn) p.push(it.shownIn); }
  else if (it.src === 'reminder') p.push(it.kindName || it.sub || t('Yearly day'));
  else if (it.src === 'holiday') p.push(it.sub || t('Public holiday'));
  else p.push(it.sub || (SRC[it.src] || [])[1] || '');
  if (it.paused) p.push(t('Paused for the holiday'));
  if (it.progress) p.push({ started: t('Started'), half: t('Half way'), done: t('Done') }[it.progress] || '');
  if (it.src !== 'reminder' && it.src !== 'holiday') { if (it.who === 'partner') p.push(V.partnerName); else if (it.who === 'both' && it.src === 'event') p.push(t('Shared')); }
  if (it.invitees && it.invitees.length) p.push(t('{n} invited', { n: it.invitees.length }));
  return p.filter(Boolean).join(' \u00b7 ');
}
export const appOf = (it) => (it.src === 'deadline' ? it.app || 'budget' : it.color && it.src === 'event' ? 'calendar' : APP[it.src] || 'calendar');

export async function viewOf(E, UI, extra = {}) {
  const c = E.ctx(), today = c.today, nowMin = c.nowMin, f = E.settings().filters, sel = UI.sel || (UI.sel = today), wk = monday(UI.wk || sel), mo = UI.mo || sel.slice(0, 7);
  const first = monthFirst(mo + '-01'), from = [wk, monday(first), today].sort()[0], to = [addDays(wk, 6), addDays(first, 41), addDays(today, 45)].sort().pop();
  const all = await E.range(from, to), people = c.people || [], partner = people.find((p) => p.id !== c.me) || null, hv = Vw.heavyWeeks(all, first, 6);
  const nxt = Vw.nextUp(all, f, today, nowMin), V = { E, UI, today, nowMin, me: c.me, people, partner, partnerName: partner ? partner.name : '', f, sel, wk, mo, all, from, to, heavy: hv, next: nxt, then: nxt ? Vw.thenAfter(all, nxt, f, today, nowMin) : null,
    settings: E.settings(), status: extra.status || {}, extra };
  V.day = (d) => Vw.dayItems(all, d, f, today, nowMin); V.strip = (w = wk) => Vw.weekStrip(all, w, sel, f, today, nowMin); V.grid = (k7 = mo) => Vw.monthGrid(all, k7, sel, f, today, nowMin, hv.heavy);
  V.list = (d, n = 30) => Vw.agenda(all, d, n, f, today, nowMin); V.deadlines = () => Vw.deadlines(all.filter((i) => Vw.visible(i, f)), today, 60); V.past = (it) => Vw.isPast(it, today, nowMin);
  V.byRef = (id) => all.find((i) => i.id === id || i.ref === id) || null; V.name = (id) => (id === c.me ? t('You') : (people.find((p) => p.id === id) || {}).name || t('Someone'));
  V.coming = (n) => all.filter((i) => i.date > today && (i.src === 'event' || i.src === 'reminder') && Vw.visible(i, f)).slice(0, n || 99);
  return V;
}
