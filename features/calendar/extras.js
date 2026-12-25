// The later additions, all reached from the More menu or an event's page: the year by quarters, a wall view for a tablet or spare screen, a "which time works?" poll,
// and on an event: travel time, the same moment in other cities, messages, links to files, and saving it as a template. Fetched with the other sheets, never at first draw.
import { ic, esc, btn, ibtn, sg, kv, notice, chip, chips } from './html.js';
import { MO, dn, mon, longDay, shortDay, hmShow as hm, appOf, colorStyle } from './model.js';
import { t } from '../../engines/calendar/strings.js';
import { addDays, weekday } from '../../engines/time/civil.js';
import { clockRows } from '../../engines/calendar/zones.js';

const input = (id, label, attrs = '') => `<div class="input-wrap"><input class="input" id="${id}" autocomplete="off" aria-label="${esc(label)}" placeholder="${esc(label)}"${attrs}></div>`;

// ---- year (and its quarters) ----
export const year = (V, S) => {
  const y = S.year, has = S.days || new Map();
  const month = (m) => { const first = `${y}-${String(m + 1).padStart(2, '0')}-01`, lead = (weekday(first) + 6) % 7; let cells = '<i></i>'.repeat(lead), n = 0, d = first;
    for (; mon(d) === m; d = addDays(d, 1)) { const k = has.get(d) || 0; n += k; cells += `<i class="${k ? 'on' : ''}${d === V.today ? ' today' : ''}">${dn(d)}</i>`; }
    return `<button type="button" class="yr-m" data-act="cal.year.open|${first}" aria-label="${esc(MO[m] + ' ' + y + ', ' + t('{n} events', { n }))}"><b aria-hidden="true">${esc(MO[m])}</b><span class="yr-g" aria-hidden="true">${cells}</span></button>`; };
  const q = [0, 1, 2, 3].map((i) => sg(t('Quarter {n}', { n: i + 1 }), `<div class="yr-q">${[0, 1, 2].map((k) => month(i * 3 + k)).join('')}</div>`)).join('');
  return { t: t('Year'), b: `<div class="vrow">${ibtn('cal.year.go|-1', 'chevron-left', t('Year before'))}<span class="yr-t">${y}</span>${ibtn('cal.year.go|1', 'chevron-right', t('Year after'))}</div>${q}` };
};
year.load = async (V, S) => { S.year = S.year || +V.today.slice(0, 4); const list = await V.E.range(`${S.year}-01-01`, `${S.year}-12-31`, { lite: true }); const m = new Map(); for (const i of list) m.set(i.date, (m.get(i.date) || 0) + 1); S.days = m; };

// ---- wall view ----
// Wall view privacy (rating gap 13, as Hearth and Skylight): on a screen others can see, titles become what kind of thing it is; a screen choice only
export const wallTitle = (it, hide) => (!hide ? it.title : it.src === 'chore' ? t('Chore') : it.src === 'task' ? t('Task') : it.src === 'routine' ? t('Routine') : it.src === 'reminder' ? t('Birthday or yearly day') : it.src === 'deadline' ? t('Due') : it.src === 'holiday' ? it.title : t('Busy'));
export const wall = (V, S = {}) => {
  const days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(V.today, i)), hide = !!(S && S.hide);
  return { t: longDay(V.today), f: `<button type="button" class="btn btn--secondary btn--s" data-act="cal.wall.hide" aria-pressed="${hide}">${esc(hide ? t('Show titles') : t('Hide titles'))}</button>`, b: `<div class="wall${hide ? ' wall--private' : ''}">${days.map((d, i) => { const list = V.day(d); return `<section class="wall-d${i ? '' : ' now'}"><h4>${esc(i === 0 ? t('Today') : i === 1 ? t('Tomorrow') : longDay(d))}</h4>${list.length ? `<ul>${list.slice(0, i ? 4 : 12).map((it) => `<li data-app="${esc(appOf(it))}"${colorStyle(it)}><b>${esc(it.t == null ? t('All day') : hm(it.t))}</b> <span>${esc(wallTitle(it, hide))}</span></li>`).join('')}</ul>${list.length > (i ? 4 : 12) ? `<p>${esc(t('{n} more', { n: list.length - (i ? 4 : 12) }))}</p>` : ''}` : `<p>${esc(t('Nothing planned'))}</p>`}</section>`; }).join('')}</div>` };
};

// ---- poll: which time works? ----
export const poll = (V, S) => {
  const on = V.settings.toggles.booking, p = S.poll;
  let b = '';
  if (!on) b = notice('info', esc(V.status.keys && V.status.keys.booking ? t('Shared pages are off.') : t('Not available yet.')), V.status.keys && V.status.keys.booking ? `<br><button type="button" class="btn btn--plain btn--s" data-act="cal.sw|booking|1">${esc(t('Turn on'))}</button>` : '');
  else if (p && p.active) b = `<div class="notice ok">${ic('link')}<div><b class="row-wrap">${esc(p.url)}</b><br><button type="button" class="btn btn--plain btn--s" data-act="cal.poll.copy">${esc(t('Copy'))}</button></div></div>`
    + sg(p.title, `<ul class="list" role="list">${p.options.map((o, i) => `<li><div class="row"><span class="row-text"><span class="row-title">${esc(shortDay(o.date) + ' ' + o.time)}</span><span class="row-sub">${esc(o.names.join(', ') || t('No answers yet'))}</span></span>${btn('cal.poll.pick|' + i, esc(t('Use')), 'btn--secondary btn--s')}</div></li>`).join('')}</ul>`) + btn('cal.poll.close', esc(t('Close the poll')), 'btn--plain del');
  else b = `<form data-form="cal.poll.form" class="f-grp">${input('poll-t', t('What is it for?'))}${[1, 2, 3, 4].map((i) => `<div class="f-row">${input('poll-d' + i, t('Day {n}', { n: i }), ' type="date"')}${input('poll-h' + i, t('Time {n}', { n: i }), ' type="time"')}</div>`).join('')}<button type="submit" class="btn btn--primary">${esc(t('Make the poll'))}</button></form>`;
  if (S.err) b += `<p class="f-err" role="alert">${esc(S.err)}</p>`;
  return { t: t('Ask which time works'), b };
};
poll.load = async (V, S) => { const r = V.settings.toggles.booking ? await V.E.pollResults() : null; S.poll = r && r.ok ? r : null; };

export const EXTRA_SHEETS = { year, wall, poll };

// ---- on one event ----
export function itemExtras(V, S, it, e, mine) {
  if (!e || it.src !== 'event') return '';
  const id = esc(e.id), tz = V.E.__c.tz();
  let b = '';
  if (mine && it.t != null) {
    const m = e.travel && e.travel.minutes;
    b += sg(t('Travel time'), (m ? `<p class="wsub">${esc(t('Leave at {time}', { time: hm(Math.max(0, it.t - m - (e.travel.buffer || 0))) }))}</p>` : '')
      + chips([0, 15, 30, 45, 60].map((n) => chip(`cal.travel|${id}|${n}`, n ? t('{n} min', { n }) : t('None'), (m || 0) === n)), t('Travel time'))
      + (V.status.maps && e.place ? `<form data-form="cal.travel.form|${id}" class="f-row">${input('trv-from', t('Starting from'), ` value="${esc(V.settings.home || '')}"`)}<button type="submit" class="btn btn--secondary btn--s">${esc(t('Work it out'))}</button></form>` : ''));
  }
  const cities = V.settings.cities || [];
  if (cities.length && it.t != null) b += sg(t('Other time zones'), `<ul class="list kv" role="list">${clockRows(cities, it.date, hm(it.t), tz).map((r) => kv('globe', r.label, r.time + (r.dayShift ? ' \u00b7 ' + (r.dayShift > 0 ? t('next day') : t('day before')) : ''))).join('')}</ul>`);
  const msgs = e.comments || [], write = V.E.mayChange(e);
  if (msgs.length || write) b += sg(t('Messages'), (msgs.length ? `<ul class="list kv" role="list">${msgs.map((c) => kv('message-square', c.text, V.name(c.by))).join('')}</ul>` : '') + (write ? `<form data-form="cal.msg.form|${id}" class="f-row">${input('msg-in', t('Write a message'), ' maxlength="300"')}<button type="submit" class="btn btn--secondary btn--s">${esc(t('Send'))}</button></form>` : ''));
  const files = e.files || [];
  if (files.length || mine) b += sg(t('Files and photos'), (files.length ? `<ul class="list" role="list">${files.map((f, i) => `<li><div class="row"><span class="row-lead">${ic('link')}</span><a class="row-text row-wrap" href="${esc(f)}" target="_blank" rel="noopener noreferrer">${esc(f.replace(/^https:\/\//, ''))}</a>${mine ? ibtn(`cal.file.del|${id}|${i}`, 'x', t('Remove link')) : ''}</div></li>`).join('')}</ul>` : '')
    + (mine ? `<form data-form="cal.file.form|${id}" class="f-row">${input('file-in', t('Paste a link to a file'), ' inputmode="url"')}<button type="submit" class="btn btn--secondary btn--s">${esc(t('Add'))}</button></form>` : ''));
  b += btn(`cal.tpl.save|${id}`, esc(t('Save as template')), 'btn--plain btn--s', 'copy-plus');
  return b;
}
// saved templates, offered at the top of a new event
export const templateRow = (V) => { const l = V.settings.templates || []; return l.length ? sg(t('Templates'), `<div class="chips">${l.map((x, i) => `<span class="tpl">${btn('cal.tpl.use|' + i, esc(x.title), 'btn--secondary btn--s')}${ibtn('cal.tpl.del|' + i, 'x', t('Remove {name}', { name: x.title }))}</span>`).join('')}</div>`) : ''; };
export const canListen = () => typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);

export function makeExtraActs(ctx) {
  const { engine: E, UI, say, run, refresh } = ctx, V = () => ctx.V(), st = () => ctx.sheet();
  const reshow = async () => { const S = st(); if (S) await ctx.show(S.type, S); };
  const done = async (p) => { await run(p, { noSheet: true }); await reshow(); };
  const bad = async (msg) => { const S = st(); S.err = msg; await ctx.redraw(); };
  return {
    'cal.wall.hide': async () => { const S = st(); if (!S) return; S.hide = !S.hide; await ctx.redraw(); },
    'cal.year.go': async (n) => { const S = st(); S.year += +n; await reshow(); }, 'cal.year.open': async (d) => { ctx.setDay(d); UI.view.L = 'month'; ctx.closeSheet(); await refresh(); },
    'cal.travel': async (v) => { const [id, n] = v.split('|'); await done(E.setTravel(id, +n)); },
    'cal.travel.form': async (id, f) => { const from = f.querySelector('input').value.trim(), e = E.byId(id); if (!from || !e) return; await E.saveSettings({ home: from.slice(0, 200) }); const r = await E.travelFor(id, { from: { q: from }, to: { q: e.place } }); if (r && r.ok) say(r.msg, r.undo); else say((r && r.message) || t('That did not work.'), null, { kind: 'error' }); await refresh({ sheet: false }); await reshow(); },
    'cal.msg.form': async (id, f) => { const i = f.querySelector('input'), v = i.value.trim(); if (!v) return; i.value = ''; i.blur(); await done(E.addMessage(id, v)); },
    'cal.file.form': async (id, f) => { const i = f.querySelector('input'), v = i.value.trim(); if (!v) return; const r = await E.addFile(id, v); if (r.error) { say(r.message, null, { kind: 'error' }); return; } i.value = ''; i.blur(); await done(Promise.resolve(r)); },
    'cal.file.del': async (v) => { const [id, n] = v.split('|'); await done(E.removeFile(id, +n)); },
    'cal.tpl.save': async (id) => { await done(E.saveTemplate(id)); }, 'cal.tpl.del': async (n) => { await run(E.removeTemplate(+n), { noSheet: true }); await ctx.redraw(); },
    'cal.tpl.use': async (n) => { const x = (E.settings().templates || [])[+n], S = st(); if (!x || !S || !S.draft) return; Object.assign(S.draft, { title: x.title, start: x.start || S.draft.start, minutes: x.minutes || S.draft.minutes, allDay: !!x.allDay, place: x.place || '', kind: x.kind || 'event', notes: x.notes || '' }); await ctx.redraw(); },
    'cal.voice': async () => { const R = window.SpeechRecognition || window.webkitSpeechRecognition, el = ctx.sheetEl() && ctx.sheetEl().querySelector('#f-quick'); if (!R || !el) return; const r = new R(); r.lang = navigator.language || 'en-GB';
      r.onresult = (ev) => { el.value = ev.results[0][0].transcript; el.dispatchEvent(new Event('input', { bubbles: true })); }; r.onerror = () => say(t('I could not hear that. Try typing it.'), null, { kind: 'error' }); try { r.start(); say(t('Listening')); } catch { /* already listening */ } },
    'cal.poll.form': async (_, f) => { const v = (i) => f.querySelector('#' + i).value, options = [1, 2, 3, 4].map((i) => ({ date: v('poll-d' + i), time: v('poll-h' + i) })).filter((o) => o.date && o.time); if (options.length < 2) return bad(t('Give at least two times.')); const r = await E.createPoll(v('poll-t'), options); if (!r.ok) return bad(r.message); st().err = null; await reshow(); },
    'cal.poll.copy': async () => { try { await navigator.clipboard.writeText(st().poll.url); say(t('Link copied')); } catch { say(t('Select the link and copy it.'), null, { kind: 'error' }); } },
    'cal.poll.pick': async (n) => { const p = st().poll, o = p.options[+n]; ctx.closeSheet(); await run(E.add({ title: p.title, date: o.date, startTime: o.time, minutes: p.minutes || 60 })); },
    'cal.poll.close': async () => { const r = await E.closePoll(); if (!r.ok) return bad(r.message); await reshow(); },
  };
}
