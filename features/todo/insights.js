// To-Do insight cards, in plain words, from engines/insights: the standard "When do I finish tasks?" (O1) plus two cards of its own written in the same
// definition format (work piling up, a day that is too full). The engine builds the words and checks them; this file gathers the inputs and draws the card.
import { createInsights, DEFS } from '../../engines/insights/index.js';
import { loadRecords, buildData } from '../../engines/insights/adapters/index.js';
import { ic, esc } from './html.js';

const act = (id, label, params) => ({ id, label, params: params || {} });
const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
// data.todoLoad = {weeks, open, overdue, doneWeek, addedWeek}
export const TD1 = {
  id: 'TD1', app: 'todo', topic: 'Tasks', question: 'Is my list growing?',
  inputs: [{ key: 'todoLoad', kinds: ['tasks'] }], privacy: { partner: 'never' }, min: { todoItems: 5 },
  measure(data) { const t = data.todoLoad; if (!t || t.open + t.doneWeek < 5) return { needs: 'A few more tasks' }; return { t, grow: t.addedWeek - t.doneWeek, n: t.open + t.doneWeek }; },
  outcomes: [
    { id: 'late', when: (f) => f.t.overdue >= 3, headline: (f) => plural(f.t.overdue, 'task is', 'tasks are') + ' waiting past the day.', support: 'Moving them to new days clears the list.', action: act('todo.overdue', 'Move them') },
    { id: 'grow', when: (f) => f.grow >= 3, headline: 'You add more than you finish.', support: 'A short pass to drop or move a few helps.', action: act('todo.open', 'Open To-Do') },
    { id: 'ok', when: () => true, headline: 'Your list is keeping pace.', support: 'You finish about as much as you add.', action: act('todo.open', 'Open To-Do') },
  ],
  why: (f) => ({ numbers: [{ label: 'Open now', value: String(f.t.open), app: 'todo' }, { label: 'Done this week', value: String(f.t.doneWeek), app: 'todo' }, { label: 'Added this week', value: String(f.t.addedWeek), app: 'todo' }],
    tables: [{ title: 'This week', cols: ['', 'Tasks'], rows: [['Added', f.t.addedWeek], ['Done', f.t.doneWeek], ['Past the day', f.t.overdue]] }], note: '' }),
  basis: (f) => 'From ' + plural(f.n, 'task', 'tasks') + '.',
};
// data.todoDay = {byDay:[{date, n}], today}
export const TD2 = {
  id: 'TD2', app: 'todo', topic: 'Tasks', question: 'Is a day too full?',
  inputs: [{ key: 'todoDay', kinds: ['tasks'] }], privacy: { partner: 'never' }, min: { todoItems: 3 },
  measure(data) { const d = data.todoDay; if (!d || !d.byDay.length) return { needs: 'Tasks with days' }; const top = d.byDay.slice().sort((a, b) => b.n - a.n)[0]; return { d, top, n: d.byDay.reduce((s, x) => s + x.n, 0) }; },
  outcomes: [
    { id: 'full', when: (f) => f.top.n >= 6, headline: 'One day has a lot on it.', support: 'Moving one or two keeps it calm.', action: act('todo.spread', 'Spread them out') },
    { id: 'ok', when: () => true, headline: 'Your days look balanced.', support: 'No day is crowded.', action: act('todo.open', 'Open To-Do') },
  ],
  why: (f) => ({ numbers: [{ label: 'Busiest day', value: f.top.n + ' tasks', app: 'todo' }], tables: [{ title: 'Next days', cols: ['Day', 'Tasks'], rows: f.d.byDay.map((x) => [x.date, x.n]) }], note: '' }),
  basis: (f) => 'From ' + plural(f.n, 'task', 'tasks') + ' with a day.',
};
const eng = createInsights([DEFS.find((d) => d.id === 'O1'), TD1, TD2].filter(Boolean));
const addDays = (k, n) => new Date(Date.parse(k + 'T00:00:00Z') + n * 864e5).getTime() && (() => { const d = new Date(Date.parse(k + 'T00:00:00Z') + n * 864e5); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); })();
export function todoInputs(tasks, today) {
  const wk = addDays(today, -6), live = tasks.filter((t) => !t.deleted), added = (t) => (t.addedOn || String(t.createdAt || '').slice(0, 10) || '') >= wk;
  const byDay = {}; for (const t of live) if (!t.done && t.due && t.due >= today && t.due <= addDays(today, 6)) byDay[t.due] = (byDay[t.due] || 0) + 1;
  return { todoLoad: { weeks: 1, open: live.filter((t) => !t.done).length, overdue: live.filter((t) => !t.done && t.due && t.due < today).length, doneWeek: live.filter((t) => t.done && String(t.doneAt || '').slice(0, 10) >= wk).length, addedWeek: live.filter(added).length },
    todoDay: { today, byDay: Object.entries(byDay).map(([date, n]) => ({ date, n })).sort((a, b) => (a.date < b.date ? -1 : 1)) } };
}
export async function insightCards({ store, tasks, today, me = 'me' }) {
  let data = {}; try { data = store ? buildData(await loadRecords(store, today, { kinds: ['tasks', 'focusSessions'] }), { today, me }) : {}; } catch { data = {}; }
  const run = eng.run({ ...data, ...todoInputs(tasks, today) }, { today, viewer: 'me', owner: 'me', levelOf: () => 'view' });
  return { cards: run.filter((c) => !c.needs), needs: run.filter((c) => c.needs) };
}
const table = (t) => `<table class="ic-table"><caption>${esc(t.title)}</caption><thead><tr>${t.cols.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((x, i) => (i ? `<td>${esc(String(x))}</td>` : `<th scope="row">${esc(String(x))}</th>`)).join('')}</tr>`).join('')}</tbody></table>`;
export function cardHtml(c, open) {
  const w = c.why || {}, id = 'ic-' + c.id;
  return `<article class="card insight ic" aria-labelledby="${id}-h"><div class="q"><span class="qi">${ic('lightbulb', 'icon--s')}</span><span>${esc(c.question)}</span></div><h3 class="t-title-2" id="${id}-h">${esc(c.headline)}</h3><p class="ic-sup">${esc(c.support)}</p>`
    + `<div class="ic-act">${c.action && c.action.id ? `<button type="button" class="btn btn--primary btn--s" data-act="td.ins.do|${esc(c.action.id)}">${esc(c.action.label)}</button>` : ''}<button type="button" class="btn btn--plain btn--s" data-act="td.ins.why|${esc(c.id)}" aria-expanded="${!!open}" aria-controls="${id}-w">Why?</button></div>`
    + `<div class="ic-why" id="${id}-w"${open ? '' : ' hidden'}>${(w.numbers || []).length ? `<ul class="ic-nums">${w.numbers.map((n) => `<li><span>${esc(n.label)}</span><b>${esc(n.value)}</b></li>`).join('')}</ul>` : ''}${(w.tables || []).map(table).join('')}<p class="ic-basis">${esc(c.dataNote || (c.basis && c.basis.text) || '')}</p></div></article>`;
}
