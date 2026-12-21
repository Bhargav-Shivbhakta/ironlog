// Calendar insight cards, in plain words, from engines/insights: the standard "busiest day" (K4) plus two cards of its own in the same definition format
// (back-to-back meetings, free time for both). The engine builds and checks the words; this file gathers the inputs and draws the card.
import { createInsights, DEFS } from '../../engines/insights/index.js';
import { ic, esc } from './html.js';
import { addDays } from '../../engines/time/civil.js';
import { dow } from '../../engines/calendar/dates.js';
import { t } from '../../engines/calendar/strings.js';
import { niceDate, niceDur } from '../../engines/calendar/fmt.js';

const act = (id, label) => () => ({ id, label: t(label), params: {} });
// data.calBack = {pairs, days, n}: back-to-back meetings (under 10 minutes between) in the last weeks
export const CA1 = {
  id: 'CA1', app: 'calendar', topic: 'Time', question: 'Are my meetings back to back?',
  inputs: [{ key: 'calBack', kinds: ['events'] }], privacy: { partner: 'never' }, min: { calItems: 6 },
  measure(data) { const c = data.calBack; if (!c || c.n < 6) return { needs: 'A few more events' }; return { c }; },
  outcomes: [
    { id: 'tight', when: (f) => f.c.pairs >= 3, headline: (f) => t('{n} meetings follow another with no gap.', { n: f.c.pairs }), support: () => t('A short gap between them helps. You can add a break after the long ones.'), action: act('cal.open', 'Open Calendar') },
    { id: 'ok', when: () => true, headline: () => t('You have room between meetings.'), support: () => t('Most of them have a gap before the next.'), action: act('cal.open', 'Open Calendar') },
  ],
  why: (f) => ({ numbers: [{ label: t('Back to back'), value: String(f.c.pairs), app: 'calendar' }, { label: t('Events looked at'), value: String(f.c.n), app: 'calendar' }], tables: [], note: '' }),
  basis: (f) => t(f.c.n === 1 ? 'From {n} event in the last weeks.' : 'From {n} events in the last weeks.', { n: f.c.n }),
};
// data.calFree = {days:[{date, free}], minutes, today}: evenings and weekends free for both
export const CA2 = {
  id: 'CA2', app: 'calendar', topic: 'Time', question: 'When are we both free?',
  inputs: [{ key: 'calFree', kinds: ['events'] }], privacy: { partner: 'never' }, min: { calItems: 1 },
  measure(data) { const c = data.calFree; if (!c || !c.days.length) return { needs: 'Two calendars' }; const best = c.days.slice().sort((a, b) => b.free - a.free)[0]; return { c, best }; },
  outcomes: [
    { id: 'free', when: (f) => f.best.free >= 60, headline: (f) => t('You are both free for {dur} on {day}.', { dur: niceDur(Math.floor(f.best.free / 60) * 60), day: niceDate(f.best.date, f.c.today) }), support: () => t('Find a time puts a plan on it.'), action: act('cal.find', 'Find a time') },
    { id: 'none', when: () => true, headline: () => t('There is little shared free time this week.'), support: () => t('Look two weeks ahead for a time that works.'), action: act('cal.find', 'Find a time') },
  ],
  why: (f) => ({ numbers: [{ label: t('Best day'), value: niceDate(f.best.date, f.c.today), app: 'calendar' }], tables: [{ title: t('Free for both'), cols: [t('Day'), t('Minutes')], rows: f.c.days.map((x) => [niceDate(x.date, f.c.today), x.free]) }], note: '' }),
  basis: () => t('From both calendars for the next days.'),
};
const eng = createInsights([DEFS.find((d) => d.id === 'K4'), CA1, CA2].filter(Boolean));
// inputs from the engine: the busiest-day input is expanded occurrences by weekday (engine.range), the others read the same window
export async function calInputs(E, today) {
  const from = addDays(today, -28), all = await E.range(from, addDays(today, 1), { own: true }), ev = all.filter((i) => i.src === 'event' && i.t != null && i.date <= today);
  const byDay = {}; for (const i of ev) (byDay[i.date] = byDay[i.date] || []).push(i);
  let pairs = 0; for (const l of Object.values(byDay)) { l.sort((a, b) => a.t - b.t); for (let k = 1; k < l.length; k++) if (l[k].t - (l[k - 1].t + (l[k - 1].dur || 0)) < 10) pairs++; }
  const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], wk = NAMES.map((weekday) => ({ weekday, events: 0 })); for (const i of all.filter((x) => x.src === 'event')) wk[dow(i.date)].events++;
  const free = await E.findTime({ minutes: 60, days: 7 }), days = {}; for (const s of free.slots) days[s.date] = Math.max(days[s.date] || 0, s.end - s.start);
  return { calBack: { pairs, n: ev.length, days: Object.keys(byDay).length }, calWeek: { days: wk }, calFree: { today, minutes: 60, days: Object.entries(days).map(([date, free]) => ({ date, free })) } };
}
export async function insightCards({ engine, today }) {
  let data = {}; try { data = await calInputs(engine, today); } catch { data = {}; }
  const run = eng.run(data, { today, viewer: 'me', owner: 'me', levelOf: () => 'view' });
  return { cards: run.filter((c) => !c.needs), needs: run.filter((c) => c.needs) };
}
const table = (x) => `<table class="ic-table"><caption>${esc(x.title)}</caption><thead><tr>${x.cols.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${x.rows.map((r) => `<tr>${r.map((x, i) => (i ? `<td>${esc(String(x))}</td>` : `<th scope="row">${esc(String(x))}</th>`)).join('')}</tr>`).join('')}</tbody></table>`;
export function cardHtml(c, open) {
  const w = c.why || {}, id = 'ic-' + c.id;
  return `<article class="card insight ic" aria-labelledby="${id}-h"><div class="q"><span class="qi">${ic('sparkles', 'icon--s')}</span><span>${esc(c.question)}</span></div><h3 class="t-title-2" id="${id}-h">${esc(c.headline)}</h3><p class="ic-sup">${esc(c.support)}</p>`
    + `<div class="ic-act">${c.action && c.action.id ? `<button type="button" class="btn btn--primary btn--s" data-act="cal.ins.do|${esc(c.action.id)}">${esc(c.action.label)}</button>` : ''}<button type="button" class="btn btn--plain btn--s" data-act="cal.ins.why|${esc(c.id)}" aria-expanded="${!!open}" aria-controls="${id}-w">${esc(t('Why?'))}</button></div>`
    + `<div class="ic-why" id="${id}-w"${open ? '' : ' hidden'}>${(w.numbers || []).length ? `<ul class="ic-nums">${w.numbers.map((n) => `<li><span>${esc(n.label)}</span><b>${esc(n.value)}</b></li>`).join('')}</ul>` : ''}${(w.tables || []).map(table).join('')}<p class="ic-basis">${esc(c.dataNote || (c.basis && c.basis.text) || '')}</p></div></article>`;
}
