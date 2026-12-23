// The To-Do sheets, taken from design/widgets/todo.html and upnext.html: task, date, search, select, templates, tomorrow, sources.
// Each returns {t: title, b: body html, f: footer html}; widget.js opens it with core/ui/sheet and redraws it after every change.
import { ic, esc, av, btn, empty } from './html.js';
import { trow } from './views.js';
import { urow } from './upviews.js';
import { dLabel, dShort, longDay, VIEWN } from './model.js';
import { addDays, weekday, MON3, timeShort } from '../../engines/todo/dates.js';
import { APPS, ICONS } from '../../engines/todo/upnext.js';
import { CHOICES, UNITS, choiceOf, draftFromRule, onChoices } from '../../engines/todo/repeat.js';
import { PRIORITIES } from '../../engines/todo/model.js';
import { ROLES, invitePreview } from '../../engines/todo/share.js';
import { BRAND } from '../../core/brand.js';

export const seg = (act, opts, cur, label) => `<div class="seg" role="radiogroup" aria-label="${esc(label)}">${opts.map((o) => `<button type="button" role="radio" aria-checked="${String(o[0]) === String(cur)}" data-act="${act}|${esc(o[0])}">${esc(o[1])}</button>`).join('')}</div>`;
const chip = (act, label, on, icn, extra) => `<button type="button" class="chip" data-act="${act}" aria-pressed="${!!on}"${extra || ''}>${icn ? ic(icn, 'icon--s') : ''}${label}</button>`;
const sg = (h, body, c) => `<div class="sg"><p class="sg-h">${h}${c ? ` <span class="c">${esc(c)}</span>` : ''}</p>${body}</div>`;
const note = (text, extra) => `<p class="pv-note" style="font-size:var(--type-subhead-size)">${text}</p>${extra || ''}`;
const box = (inner) => `<div class="inlist" style="display:grid;border-radius:var(--radius-lg);background:var(--color-fill);padding:0 12px 0 16px">${inner}</div>`;

// the "More" repeat panel (gap 2): unit, every N, which day of the month, and "count from when it's done"
const UNIT_WORD = { day: 'days', week: 'weeks', month: 'months', year: 'years' };
function repMore(t, V) {
  const due = t.raw ? t.raw.due : t.due == null ? null : addDays(V.today, t.due), d = t.repRule ? draftFromRule(t.repRule) : { unit: 'week', every: 1, on: '', fromDone: false };
  const unit = d.unit || 'week';
  return `<div class="rep-more"><div class="chips" role="group" aria-label="Repeat in">${UNITS.map((o) => chip('td.ts.repu|' + o[0], o[1], unit === o[0])).join('')}</div>`
    + (unit === 'weekdays' ? '' : `<div class="input-wrap">${ic('repeat', 'icon--s lead')}<input class="input" inputmode="numeric" data-in="td.ts.repn" value="${esc(d.every)}" aria-label="Every how many ${UNIT_WORD[unit]}" maxlength="2"><span class="affix">${UNIT_WORD[unit]}</span></div>`)
    + (unit === 'month' ? `<div class="chips" role="group" aria-label="Which day">${onChoices(due).map((o) => chip('td.ts.repon|' + o[0], esc(o[1]), d.on === o[0])).join('')}</div>` : '')
    + `<label class="toggle-row"><span>Count from when it's done</span><input type="checkbox" class="toggle" data-chg="td.ts.repdone"${d.fromDone ? ' checked' : ''} aria-label="Count from when it's done"></label></div>`;
}

// steps inside steps (gap 4): Indent puts a step inside the one above it (same level, at most 3 levels); Outdent takes it out one level
function stepMoves(subs, s) {
  const i = subs.indexOf(s), above = subs.slice(0, i).reverse().find((x) => (x.parent || null) === (s.parent || null)), deep = Math.max(0, ...subs.filter((x) => x.lv > s.lv && subs.indexOf(x) > i).map((x) => x.lv - s.lv));
  const canIn = !!above && above.lv + 1 + deep <= 2;
  return (canIn ? `<button type="button" class="icon-btn" data-act="td.ts.subin|${esc(s.id)}" aria-label="Put ${esc(s.n)} inside ${esc(above.n)}">${ic('indent')}</button>` : '')
    + (s.lv ? `<button type="button" class="icon-btn" data-act="td.ts.subout|${esc(s.id)}" aria-label="Take ${esc(s.n)} out a level">${ic('outdent')}</button>` : '');
}

// ---------- the task sheet ----------
export const PANEL_FIELDS = ['title', 'due', 'dueTime', 'priority', 'repeat', 'listId', 'tags', 'est', 'link', 'notes', 'remindMinutes', 'nag', 'place'];
export function task(V, S) {
  const isNew = S.id === 'new', t = isNew ? S.draft : V.byId(S.id); if (!t) return { t: 'Task', b: empty('circle-check', 'This task is gone'), f: '' };
  const b = isNew ? null : V.blockedBy(t), bl = isNew ? [] : V.blocking(t), focusing = V.focus && V.focus.taskId === t.id, day = t.due, custom = day != null && (day < 0 || day > 1);
  const when = sg('When', `<div class="chips">${[[0, 'Today', 'sun'], [1, 'Tomorrow', 'sunrise']].map((o) => chip(`td.ts.due|${o[0]}`, o[1], day === o[0], o[2])).join('')}${chip('td.ts.date', custom ? esc(dShort(V.today, day)) : 'Pick a date', custom, 'calendar-days')}${chip('td.ts.due|null', 'Someday', day == null, 'inbox')}</div>`
    + `<div class="input-wrap">${ic('clock', 'icon--s lead')}<input class="input" inputmode="numeric" data-in="td.ts.time" value="${esc(t.time)}" placeholder="Add a time, like 18:00" aria-label="Time" maxlength="5"></div>`);
  const acts = isNew ? '' : `<div class="acts">${t.done ? btn('td.ts.done', 'Mark not done', 'btn--secondary', 'undo-2') : btn('td.ts.done', 'Mark done', 'btn--primary', 'check', b ? ' aria-disabled="true"' : '')}${t.done ? '' : btn(focusing ? 'td.focus.end' : 'td.ts.focus', focusing ? 'End focus' : 'Focus 25 min', 'btn--secondary', 'timer')}${day == null || t.done ? '' : btn('td.ts.cal', 'Add to calendar', 'btn--secondary', 'calendar-days')}</div>`;
  const subs = sg('Steps', (t.subs.length ? `<div class="inlist">${t.subs.map((s) => `<div class="wl${s.d ? ' done' : ''}${s.lv ? ' st-l' + s.lv : ''}"><button type="button" class="tick" data-act="td.ts.sub|${esc(s.id)}" aria-pressed="${s.d}" aria-label="${s.d ? 'Untick ' : 'Tick '}${esc(s.n)}"><span>${ic('check')}</span></button><span class="t"><span class="tt">${esc(s.n)}</span></span>${stepMoves(t.subs, s)}<button type="button" class="icon-btn" data-act="td.ts.subdel|${esc(s.id)}" aria-label="Delete step ${esc(s.n)}">${ic('x')}</button></div>`).join('')}</div>` : '')
    + `<form class="input-wrap" data-form="td.ts.subadd">${ic('plus', 'icon--s lead')}<input class="input" name="q" placeholder="Add a step" aria-label="Add a step" maxlength="200"></form>` + (V.status.ai && !isNew ? `<div class="chips">${btn('td.ts.breakdown', 'Break this down', 'btn--plain btn--s', 'sparkles')}</div>` : ''), t.subs.length ? t.subs.filter((s) => s.d).length + ' of ' + t.subs.length : '');
  const others = isNew ? [] : V.rows.filter((x) => !x.done && x.id !== t.id && !t.deps.includes(x.id)).slice(0, 40);
  const deps = isNew ? '' : sg('Order', (t.deps.length || bl.length ? `<div class="inlist">${t.deps.map((id) => { const d = V.byId(id); return d ? `<div class="wl"><span class="umk">${ic(d.done ? 'circle-check' : 'lock')}</span><span class="t">${esc(d.n)}<small style="display:block;color:var(--color-ink-2);font-size:var(--type-footnote-size)">${d.done ? 'Done, so this can start' : 'Do this first'}</small></span>${btn('td.ts.unlink|' + id, 'Unlink', 'btn--plain btn--s', 'link')}</div>` : ''; }).join('')
    + bl.map((d) => `<div class="wl"><span class="umk">${ic('chevron-right')}</span><span class="t">${esc(d.n)}<small style="display:block;color:var(--color-ink-2);font-size:var(--type-footnote-size)">Waits for this one</small></span>${btn('td.ts.unlinkb|' + d.id, 'Unlink', 'btn--plain btn--s', 'link')}</div>`).join('')}</div>` : '')
    + (others.length ? `<label class="input-wrap sel-wrap">${ic('lock', 'icon--s lead')}<select class="input" data-chg="td.ts.dep" aria-label="Do this after another task"><option value="">Do this after…</option>${others.map((x) => `<option value="${esc(x.id)}">${esc(x.n)}</option>`).join('')}</select></label>` : ''));
  const blocks = V.blocks.length ? sg('Do it during', `<div class="chips">${V.blocks.map((n) => chip(`td.ts.block|${esc(n)}`, esc(n), t.blocks.includes(n), null, ' data-app="schedule"')).join('')}</div>`, 'Schedule, today') : '';
  const pri = sg('Priority', seg('td.ts.pri', PRIORITIES.map((p) => [p[0], p[1]]), t.pri, 'Priority'));
  const choice = choiceOf({ repeat: t.repRule });
  const rep = sg('Repeat', seg('td.ts.rep', CHOICES.concat([['other', 'More']]), S.repMore || choice === 'other' ? 'other' : choice, 'Repeat') + (S.repMore || choice === 'other' ? repMore(t, V) : '') + (S.sugRepeat ? `<div class="notice">${ic('repeat')}<div class="notice-text"><p class="notice-title">${esc(S.sugRepeat.text)}</p>${btn('td.ts.sugrep', 'Make it repeat', 'btn--primary btn--s')}</div></div>` : ''));
  const list = sg('List', `<div class="chips">${chip('td.ts.list|', 'None', !t.listId)}${V.engine.lists().map((l) => chip(`td.ts.list|${l.id}`, esc(l.name), t.listId === l.id)).join('')}</div>`);
  const tags = V.tags.length || t.tags.length ? sg('Tags', `<div class="chips">${[...new Set([...V.tags, ...t.tags])].map((g) => chip(`td.ts.tag|${esc(g)}`, '@' + esc(g), t.tags.includes(g))).join('')}</div>`) : '';
  const est = sg('Time it takes', `<div class="chips">${[[0, 'None'], [15, '15 min'], [30, '30 min'], [60, '1 hour'], [120, '2 hours']].map((o) => chip(`td.ts.est|${o[0]}`, o[1], (t.est || 0) === o[0])).join('')}</div>`, t.focusMin ? t.focusMin + ' min focused' : '');
  // a place: rings while Home Hub is open when this device reaches or leaves it
  const saved = V.settings.places || [], pl = t.place;
  const whereAt = sg('Remind me at a place', `<div class="chips">${chip('td.ts.place|none', 'No place', !pl)}${saved.map((x, i) => chip(`td.ts.place|${i}`, esc(x.name), !!pl && pl.lat === x.lat && pl.lon === x.lon, 'map-pin')).join('')}</div>`
    + (pl ? seg('td.ts.placewhen', [['arrive', 'When I arrive'], ['leave', 'When I leave']], pl.when, 'Arriving or leaving') + `<p class="pv-note" style="font-size:var(--type-subhead-size)">Rings only while ${BRAND.name} is open.</p>` : '')
    + `<form class="input-wrap" data-form="td.ts.placeadd">${ic('map-pin', 'icon--s lead')}<input class="input" name="q" placeholder="Name where you are now" aria-label="Name where you are now" maxlength="40"><button type="submit" class="btn btn--plain btn--s">Save</button></form>`);
  const rem = sg('Remind me', `<div class="chips">${[['', 'Usual'], [0, 'At the time'], [10, '10 min before'], [30, '30 min before'], [60, '1 hour before'], [1440, '1 day before']].map((o) => chip(`td.ts.remind|${o[0]}`, o[1], (t.remind == null ? '' : t.remind) === o[0])).join('')}</div>` + (t.time ? `<div class="chips" role="group" aria-label="Keep reminding until it is done">${[[0, 'Remind once'], [15, 'Every 15 min until done'], [30, 'Every 30 min until done'], [60, 'Every hour until done']].map((o) => chip(`td.ts.nag|${o[0]}`, o[1], (t.nag || 0) === o[0], 'repeat')).join('')}</div>` : '<p class="pv-note" style="font-size:var(--type-subhead-size)">A reminder needs a time.</p>'));
  const p = V.partner, share = isNew || !p ? '' : sg('Shared', `<div class="share">${av(V.partnerName[0] || '?')}<span>${t.who === 'to' ? `Given to ${esc(V.partnerName)}<small>${esc(V.partnerName)} sees it on their list${t.done && t.by && t.by !== 'You' ? '; ticked at ' + esc(t.at) : ''}</small>` : t.who === 'from' ? `From ${esc(V.partnerName)}<small>${esc(V.partnerName)} gave this to you</small>` : t.done && t.by && t.by !== 'You' ? `${esc(V.partnerName)} ticked it<small>at ${esc(t.at)}</small>` : `Only you<small>Give it to ${esc(V.partnerName)} to share the load</small>`}</span>${t.who === 'from' ? '' : btn('td.give|' + t.id, t.who === 'to' ? 'Take back' : 'Give to ' + esc(V.partnerName), 'btn--secondary btn--s')}</div>` + (S.suggest ? `<p class="pv-note" style="font-size:var(--type-subhead-size)">${esc(S.suggest)}</p>` : ''));
  const link = sg('Link', `<div class="input-wrap">${ic('link', 'icon--s lead')}<input class="input" type="url" data-in="td.ts.link" value="${esc(t.link)}" placeholder="Paste a link" aria-label="Link" maxlength="500"></div>`);
  const notes = sg('Notes', `<textarea class="input" data-in="td.ts.notes" placeholder="Add notes" aria-label="Notes" maxlength="4000">${esc(t.notes)}</textarea>`);
  const comments = isNew || !(t.shared || t.who) ? '' : sg('Comments', (t.comments.length ? `<div class="inlist">${t.comments.map((c) => `<div class="wl"><span class="t"><span class="tt">${esc(c.text)}</span><small style="display:block;color:var(--color-ink-2);font-size:var(--type-footnote-size)">${esc(c.by === V.me ? 'You' : (V.people.find((x) => x.id === c.by) || {}).name || 'Someone')}</small></span></div>`).join('')}</div>` : '')
    + `<form class="input-wrap" data-form="td.ts.comment">${ic('message-circle', 'icon--s lead')}<input class="input" name="q" placeholder="Add a comment" aria-label="Add a comment" maxlength="500"></form>`, t.comments.length ? String(t.comments.length) : '');
  const files = isNew ? '' : sg('Photos and files', (t.attachments.length ? `<div class="inlist">${t.attachments.map((a) => `<div class="wl"><span class="umk">${ic('link')}</span><span class="t"><span class="tt">${esc(a.name || 'File')}</span></span><button type="button" class="icon-btn" data-act="td.ts.detach|${esc(a.path)}" aria-label="Remove ${esc(a.name || 'file')}">${ic('x')}</button></div>`).join('')}</div>` : '')
    + (V.status.storage ? `<label class="btn btn--secondary btn--s filebtn">${ic('paperclip')}Add a photo or file<input type="file" class="visually-hidden" data-chg="td.ts.file" aria-label="Add a photo or file"></label>` : '<p class="pv-note" style="font-size:var(--type-subhead-size)">Photos and files are switched off in To-Do settings.</p>'), t.attachments.length ? t.attachments.length + ' of 5' : '');
  const blockedNote = b && !t.done ? `<div class="notice">${ic('lock')}<div class="notice-text"><p class="notice-title">Waiting on “${esc(b.n)}”</p><p>Finish that first, or unlink it below.</p></div></div>` : '';
  const foot = isNew ? `<button type="button" class="btn btn--neutral" data-act="td.sheet.close">Cancel</button><button type="button" class="btn btn--primary" data-act="td.ts.add">${ic('plus')}Add task</button>`
    : `<button type="button" class="btn btn--del" data-act="td.del|${esc(t.id)}">${ic('trash-2')}Delete</button><span style="flex:1"></span><button type="button" class="btn btn--neutral" data-act="td.sheet.close" style="flex:none">Done</button>`;
  const back = S.back ? `<div class="chips">${btn('td.sheet.back', 'Back to search', 'btn--plain btn--s', 'chevron-left')}</div>` : '';
  if (S.panel && !isNew) {          // the laptop side panel (design/laptop-pages-a.html, todo-fields): the fields a list row has no room for come first
    if (!S.snap) S.snap = Object.fromEntries(PANEL_FIELDS.map((k) => [k, JSON.stringify(t.raw[k] === undefined ? null : t.raw[k])]));
    const under = [t.list, t.shared && p ? 'shared with ' + V.partnerName : ''].filter(Boolean).join(', ');
    const whose = !p ? '' : sg('Whose', `<div class="share">${t.who === 'to' || t.who === 'from' ? av((t.whoName || '?')[0]) : ''}<span>${t.who === 'to' ? 'Given to ' + esc(t.whoName) : t.who === 'from' ? 'From ' + esc(t.whoName) : t.shared ? 'Ours' : 'Mine'}</span>${t.who === 'from' ? '' : btn('td.give|' + t.id, t.who === 'to' ? 'Take it back' : 'Give to ' + esc(V.partnerName), 'btn--secondary btn--s')}</div>` + (S.suggest ? `<p class="pv-note" style="font-size:var(--type-subhead-size)">${esc(S.suggest)}</p>` : ''));
    const tagbox = sg('Tags', `<div class="chips">${[...new Set([...V.tags, ...t.tags])].map((g) => chip(`td.ts.tag|${esc(g)}`, '@' + esc(g), t.tags.includes(g))).join('')}</div><form class="input-wrap" data-form="td.ts.tagadd">${ic('plus', 'icon--s lead')}<input class="input" name="q" placeholder="Tag" aria-label="Add a tag" maxlength="30"></form>`);
    const foot2 = `<button type="button" class="btn btn--del" data-act="td.del|${esc(t.id)}">${ic('trash-2')}Delete</button><span style="flex:1"></span><button type="button" class="btn btn--neutral" data-act="td.ts.cancel" style="flex:none">Cancel</button><button type="button" class="btn btn--primary" data-act="td.sheet.close" style="flex:none">Save</button>`;
    return { t: t.n, b: `${back}${under ? `<p class="wsub tp-under">${esc(under)}</p>` : ''}<input class="input ttl-in" data-in="td.ts.n" value="${esc(t.n)}" aria-label="Title" maxlength="200">${blockedNote}${whose}${tagbox}${deps.replace('<p class="sg-h">Order', '<p class="sg-h">Waits on')}${link}${notes}${files.replace('<p class="sg-h">Photos and files', '<p class="sg-h">Files')}${comments}${acts}${when}${subs}${blocks}${pri}${est}${rep}${list}${rem}${whereAt}`, f: foot2 };
  }
  return { t: isNew ? 'New task' : 'Task', b: `${back}<input class="input ttl-in" data-in="td.ts.n" value="${esc(t.n)}" aria-label="Title" placeholder="What needs doing?" maxlength="200">${blockedNote}${acts}${when}${subs}${deps}${blocks}${pri}${est}${rep}${list}${tags}${rem}${whereAt}${share}${link}${notes}${comments}${files}`, f: foot };
}
// ---------- date ----------
export function date(V, S) {
  const cur = S.cur, lead = (weekday(V.today) + 6) % 7;
  let h = sg('Time', `<div class="chips">${['', '9:00', '12:00', '18:00', '20:00'].map((x) => chip(`td.dt.time|${x}`, x ? timeShort(x) : 'No time', (S.time || '') === x)).join('')}</div>`, 'optional');
  h += sg('Day', `<div class="cal" role="group" aria-label="Pick a day">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d) => `<span class="dow" aria-hidden="true">${d}</span>`).join('')}${'<span aria-hidden="true"></span>'.repeat(lead)}`
    + Array.from({ length: 21 }, (_, o) => { const k = addDays(V.today, o), n = +k.slice(8); return `<button type="button" data-act="td.dt.pick|${o}" class="${o === 0 ? 'today' : ''}" aria-pressed="${cur === o}" aria-label="${esc(dLabel(V.today, o))}, ${n} ${MON3[+k.slice(5, 7) - 1]}">${n === 1 ? `<small>${MON3[+k.slice(5, 7) - 1]}</small>` : ''}${n}</button>`; }).join('') + '</div>')
    + `<div class="chips">${chip('td.dt.pick|null', 'Someday', cur === null, 'inbox')}</div>`;
  const n = S.ids.length === 1 ? V.byId(S.ids[0]) : null;
  return { t: n ? 'Move “' + esc(n.n) + '”' : 'Move ' + S.ids.length + ' tasks', b: note(`Tap a day to move ${n ? 'it' : 'them'}. You can undo.`) + h, f: '' };
}
// ---------- search ----------
export function searchResults(V, q) {
  const r = V.engine.search(q || ''), R = (L) => L.map((t) => V.byId(t.id)).filter(Boolean), open = R(r.open), done = R(r.done);
  const grp = (n, L) => (L.length ? sg(n, `<div class="inlist">${L.map((t) => trow(V, t, { view: 'all', open: 'stask' })).join('')}</div>`, String(L.length)) : '');
  const older = V.engine.full && !V.engine.full() ? `<div class="chips">${btn('td.older', 'Search older tasks too', 'btn--secondary btn--s', 'history')}</div>` : '';
  return (open.length || done.length ? grp(q ? 'Open' : 'Open tasks', open) + grp('Done', done) : empty('search', `No tasks match “${q}”`)) + older;
}
export function search(V, S) {
  const rec = V.engine.recents(), q = S.q || '';
  return { t: 'Search To-Do', b: `<div class="srch"><div class="input-wrap">${ic('search', 'icon--s lead')}<input class="input" data-in="td.search" value="${esc(q)}" placeholder="Titles, lists, tags and notes" aria-label="Search tasks" maxlength="100"></div>`
    + (rec.length && !q ? `<div class="chips" aria-label="Recent searches">${rec.map((x) => `<button type="button" class="chip" data-act="td.recent|${esc(x)}">${ic('history', 'icon--s')}${esc(x)}</button>`).join('')}${btn('td.recent.clear', 'Clear', 'btn--plain btn--s')}</div>` : '')
    + `<div id="sres" style="display:grid;gap:18px">${searchResults(V, q)}</div></div>`, f: '' };
}
// ---------- select ----------
export function select(V, S) {
  const L = V.rows.filter((t) => !t.done).sort((a, b) => (a.due ?? 9e3) - (b.due ?? 9e3)), sel = S.sel;
  return { t: sel.length ? sel.length + ' selected' : 'Select tasks', b: `<div class="chips">${btn('td.ss.all', sel.length === L.length ? 'None' : 'All', 'btn--plain btn--s')}</div>` + box(L.map((t) => trow(V, t, { view: 'all', sel, selAct: 'ss' })).join('')),
    f: `${btn('td.bulk.done|sheet', 'Complete', 'btn--secondary', 'check', sel.length ? '' : ' disabled')}${btn('td.bulk.move|sheet|1', 'Tomorrow', 'btn--secondary', 'sunrise', sel.length ? '' : ' disabled')}${btn('td.bulk.dateopen', 'Move', 'btn--secondary', 'calendar-days', sel.length ? '' : ' disabled')}${btn('td.bulk.del|sheet', 'Delete', 'btn--secondary', 'trash-2', sel.length ? '' : ' disabled')}` };
}
// ---------- templates ----------
export function templates(V) {
  const T = V.engine.templates();
  return { t: 'Templates', b: note('Add a set of tasks in one go.') + (T.length ? T.map((p) => `<div class="tpl"><div class="tr1"><span><b>${esc(p.name)}</b><small>${p.items.length} tasks${p.listId ? ' · ' + esc(V.engine.listName(p.listId)) : ''}${p.dueOffset != null ? ' · due ' + esc(dLabel(V.today, p.dueOffset).toLowerCase()) : ''}</small></span>${btn('td.tpl|' + p.id, 'Add', 'btn--primary btn--s')}${btn('td.tpl.del|' + p.id, 'Delete', 'btn--plain btn--s', 'trash-2')}</div><ul>${p.items.map((x) => `<li>${esc(x.title || x)}</li>`).join('')}</ul></div>`).join('') : empty('layers', 'No templates yet.'))
      + sg('New template', `<form data-form="td.tpl.save" class="tpl-new"><input class="input" name="n" placeholder="Name" aria-label="Template name" maxlength="60"><textarea class="input" name="l" placeholder="One task per line" aria-label="Tasks, one per line" rows="4" maxlength="2000"></textarea><button type="submit" class="btn btn--secondary btn--s">Save template</button></form>`),
    f: '' };
}
// ---------- Up next ----------
export function utom(V) {
  const T = V.up.tomorrow; return { t: 'Tomorrow, ' + longDay(addDays(V.today, 1)), b: box(T.length ? T.map((x) => urow(x)).join('') : '<div class="wempty">Nothing yet</div>') + note('Tick one now if it is already done. Move items here with Later › Tomorrow.'), f: '' };
}
export function usrc(V) {
  const all = V.engine && V.upSources || [];
  return { t: 'What Up next shows', b: box(all.map((s) => `<label class="toggle-row" data-app="${esc(s.app)}"><span>${ic(ICONS[s.app] || 'circle')}${esc(s.label || APPS[s.app] || s.app)}${s.available ? '' : ' <small>not on yet</small>'}</span><input type="checkbox" class="toggle" data-chg="un.src|${esc(s.app)}"${s.on ? ' checked' : ''}${s.available ? '' : ' disabled'} aria-label="Show ${esc(s.label || s.app)}"></label>`).join('')) + note('Up next lists the next things from these apps, in time order.'), f: '' };
}
export const SHEETS = { task, date, search, select, templates, utom, usrc };
export { VIEWN, ROLES, invitePreview, seg as segOf };
