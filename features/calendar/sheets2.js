// Sheets for planning with other people and tasks: find a time for both, the Plan tray, suggested times, a picture or words to an event, invitations, cancelling one day, breaking a job into steps.
import { ic, esc, ibtn, btn, kv, notice, chips, chip, seg, tog, sg } from './html.js';
import { hm, dn, mon, longDay, shortDay, dayName, MO, whenTxt } from './model.js';
import { row } from './views.js';
import { t } from '../../engines/calendar/strings.js';
import * as IV from '../../engines/calendar/invites.js';
import * as O from '../../engines/calendar/occasions.js';
import { MONTHS } from '../../engines/calendar/views.js';
import { niceDayMonth } from '../../engines/calendar/fmt.js';

const off = (V, k, text) => notice('info', esc(text), `<br><button type="button" class="btn btn--plain btn--s" data-act="cal.sheet|settings">${esc(t('Open settings'))}</button>`);
export const find = (V, S) => {
  const res = S.res || { slots: [], people: 1 }, mins = S.minutes || 60, days = S.days || 7;
  const b = sg(t('How long'), seg('cal.find.set|minutes', [[30, '30 min'], [60, '1 h'], [90, '1\u00bd h'], [120, '2 h']], mins, t('How long'))) + sg(t('Look ahead'), seg('cal.find.set|days', [[7, t('1 week')], [14, t('2 weeks')]], days, t('Look ahead')))
    + (V.partner ? `<ul class="list" role="list"><li>${tog('cal.find.both', t('Free for both of us ({name})', { name: V.partnerName }), S.both !== false)}</li></ul>` : '')
    + sg(t('Times that work'), res.slots.length ? `<div class="who-list">${res.slots.map((s, i) => `<div class="slot"><span><b>${esc(dayName(V, s.date) === longDay(s.date) ? longDay(s.date) : dayName(V, s.date) + ', ' + dn(s.date) + ' ' + MO[mon(s.date)])}</b><br><small class="wsub">${esc(s.text)} \u00b7 ${esc(s.why || '')}</small></span><button type="button" class="btn btn--primary btn--s" data-act="cal.find.use|${i}">${esc(t('Use this'))}</button></div>`).join('')}</div>` : `<p class="empty">${esc(t('No free time. Try shorter, or look further ahead.'))}</p>`);
  return { t: t('Find a time'), b };
};
export const plan = (V, S) => {
  const tray = S.tray || [], sel = S.pick;
  return { t: t('Plan tray'), b: `<p class="wsub">${esc(t('Drag a task onto a day, or tap Plan it.'))}</p>` + (tray.length ? `<div class="who-list">${tray.map((x) => `<div class="tray-item" data-tray="${esc(x.id)}"><span class="tt"><b>${esc(x.title)}</b><br><small class="wsub">${esc(t('{n} min', { n: Number(x.est) || 45 }))}${x.priority ? ' \u00b7 ' + esc(t('Important')) : ''}</small></span><button type="button" class="btn btn--secondary btn--s" data-act="cal.plan.it|${esc(x.id)}">${esc(t('Plan it'))}</button></div>`).join('')}</div>` : `<p class="empty">${esc(t('Every task has a day.'))}</p>`) + (sel ? '' : '') };
};
export const suggest = (V, S) => {
  const l = S.list || [];
  return { t: t('Suggested times'), b: `<p class="wsub">${esc(t('A free gap before each deadline. Keep, move or remove.'))}</p>` + (l.length ? `<div class="who-list">${l.map((s, i) => `<div class="auto-row"><p class="tt"><b>${esc(s.title)}</b></p><p class="wsub">${esc(dayName(V, s.date, true))}, ${esc(s.text)} \u00b7 ${esc(t(s.why || 'Before it is due'))}</p><div class="rsvp"><button type="button" class="btn btn--primary btn--s" data-act="cal.sug.accept|${i}">${esc(t('Accept'))}</button><button type="button" class="btn btn--secondary btn--s" data-act="cal.sug.move|${i}">${esc(t('Move'))}</button><button type="button" class="btn btn--plain btn--s" data-act="cal.sug.remove|${i}">${esc(t('Remove'))}</button></div></div>`).join('')}</div>` : `<p class="empty">${esc(t('No suggestions right now.'))}</p>`) };
};
export const capture = (V, S) => {
  const st = V.status, props = S.props;
  let b = `<p class="wsub">${esc(t('Paste, say or snap it. You check before saving.'))}</p>`
    + `<div class="f-grp"><label class="f-lab" for="cap-text">${esc(t('Words'))}</label><textarea class="input" id="cap-text" data-in="cal.cap.in" rows="3" placeholder="${esc(t('Parents evening Monday 18:30 at the school hall'))}">${esc(S.text || '')}</textarea><button type="button" class="btn btn--secondary btn--s" data-act="cal.cap.text">${ic('sparkles')}${esc(t('Read it'))}</button></div>`;
  b += st.ai ? `<div class="f-grp"><span class="f-lab">${esc(t('Screenshot or photo'))}</span><div class="notice" role="note">${ic('info')}<div>${esc(t('The picture is sent to be read, not kept.'))}</div></div><label class="btn btn--secondary btn--s file-btn">${ic('camera')}${esc(t('Choose a picture'))}<input type="file" accept="image/png,image/jpeg,image/webp" data-chg="cal.cap.file" class="sr-only"></label></div>` : off(V, 'ai', t(V.settings.toggles.ai ? 'Reading pictures needs a key on the server first. You can still paste words above.' : 'Reading pictures is off. You can still paste words above.'));
  if (S.err) b += notice('triangle-alert', esc(S.err));
  if (props) b += sg(t('Found'), props.length ? `<div class="who-list">${props.map((p, i) => `<label class="slot"><input type="checkbox" class="toggle" data-chg="cal.cap.pick|${i}"${p._on !== false ? ' checked' : ''} aria-label="${esc(p.title)}"><span><b>${esc(p.title)}</b><br><small class="wsub">${esc(longDay(p.date))}${p.time ? ', ' + esc(p.time) : ''}${p.place ? ' \u00b7 ' + esc(p.place) : ''}${p.confidence != null && p.confidence < 0.6 ? ' \u00b7 ' + esc(t('Check this one')) : ''}</small></span></label>`).join('')}</div>` : `<p class="empty">${esc(t('No event found.'))}</p>`);
  return { t: t('From a picture or words'), b, f: props && props.length ? `<button type="button" class="btn btn--primary" data-act="cal.cap.add">${esc(t('Add the ticked events'))}</button>` : '', focus: '#cap-text' };
};
export const invite = (V, S) => {
  if (!S.id) { const w = V.E.waiting(); return { t: t('Invitations'), b: w.length ? `<div class="who-list">${w.map((x) => `<div class="auto-row"><p class="tt"><b>${esc(x.title)}</b></p><p class="wsub">${esc(shortDay(x.date))}${x.time ? ' ' + esc(x.time) : ''}</p><div class="rsvp">${[['yes', t('Going')], ['maybe', t('Maybe')], ['no', t('Can\u2019t')]].map(([k, l]) => `<button type="button" class="btn btn--secondary btn--s" data-act="cal.rsvp|${esc(x.id)}|${k}">${esc(l)}</button>`).join('')}</div></div>`).join('')}</div>` : `<p class="empty">${esc(t('No invitations waiting for you.'))}</p>` }; }
  const e = V.E.byId(S.id); if (!e) return { t: t('Invite'), b: `<p class="empty">${esc(t('That event is gone.'))}</p>` };
  const w = V.E.whoIsComing(e.id);
  return { t: t('Invite to {title}', { title: e.title }), focus: '#inv-email', b: `<p class="wsub">${esc(t('Add an email or pick someone. They answer by link.'))}</p>` + (V.partner && !(e.invitees || []).some((p) => p.uid === V.partner.id) ? `<button type="button" class="btn btn--secondary btn--s" data-act="cal.inv.partner|${esc(e.id)}">${ic('user-plus')}${esc(t('Invite {name}', { name: V.partnerName }))}</button>` : '')
    + `<form data-form="cal.inv.add|${esc(e.id)}" class="f-row"><div class="input-wrap">${ic('send', 'icon--s lead')}<input class="input" id="inv-email" type="email" autocomplete="off" placeholder="${esc(t('name@example.com'))}" aria-label="${esc(t('Email address'))}"></div><button type="submit" class="btn btn--primary btn--s">${esc(t('Add person'))}</button></form>${S.err ? `<p class="f-err" role="alert">${esc(S.err)}</p>` : ''}`
    + sg(t('Invited'), w.list.length ? `<ul class="list kv" role="list">${w.list.map((p, i) => `<li><div class="row"><span class="row-lead">${ic(p.status === 'yes' ? 'circle-check' : p.status === 'no' ? 'circle-x' : 'clock')}</span><span class="row-text"><span class="row-title">${esc(p.name || p.email || V.name(p.uid))}</span><span class="row-sub">${esc(t(({ yes: 'Going', maybe: 'Maybe', no: 'Can\u2019t', pending: 'Waiting' })[p.status || 'pending']))}</span></span>${ibtn('cal.inv.remove|' + esc(e.id) + '|' + esc(p.uid || p.email), 'x', t('Remove {name}', { name: p.name || p.email || '' }))}</div></li>`).join('')}</ul><p class="wsub">${esc(w.summary)}</p>` : `<p class="empty">${esc(t('Nobody invited yet.'))}</p>`)
    + (S.mailto ? `<a class="btn btn--secondary" href="${esc(S.mailto)}" data-act="cal.open.mail">${ic('send')}${esc(t('Send by email yourself'))}</a><p class="wsub">${esc(S.fallback || '')}</p>` : '') };
};
export const cancel = (V, S) => {
  const e = V.E.byId(S.id); if (!e) return { t: t('Gone'), b: `<p class="empty">${esc(t('That event is gone.'))}</p>` };
  if (typeof window !== 'undefined' && window.innerWidth >= 701) return { t: t('Delete {title}', { title: e.title }) + '?', b: `<p class="wsub">${esc(t('Delete just {d}, or all of them? Invitees are told.', { d: longDay(S.occ || e.start.date) }))}</p>`, f: `<button type="button" class="btn btn--neutral" data-act="cal.sheet.cancel">${esc(t('Cancel'))}</button><button type="button" class="btn btn--neutral" data-act="cal.del|${esc(e.id)}|event">${esc(t('All of them'))}</button><button type="button" class="btn btn--primary cal-red" data-act="cal.cancel.one|${esc(e.id)}|${esc(S.occ || e.start.date)}">${esc(t('Only this one'))}</button>` };
  return { t: t('Delete {title}', { title: e.title }), b: `<p class="wsub">${esc(t('Cancel just {d}, or delete all. Invitees are told.', { d: longDay(S.occ || e.start.date) }))}</p><div class="acts"><button type="button" class="btn btn--secondary" data-act="cal.cancel.one|${esc(e.id)}|${esc(S.occ || e.start.date)}">${ic('x')}${esc(t('Cancel this one'))}</button><button type="button" class="btn btn--neutral del" data-act="cal.del|${esc(e.id)}|event">${ic('trash-2')}${esc(t('Delete all'))}</button></div>` };
};
export const steps = (V, S) => {
  const task = S.task; if (!task) return { t: t('Break into steps'), b: `<p class="empty">${esc(t('That task is gone.'))}</p>` };
  return { t: t('Break into steps'), focus: '#steps-text', b: `<p class="wsub">${esc(t('One step per line. Spread out before {d} in To-Do.', { title: task.title, d: task.due ? longDay(task.due) : t('no day yet') }))}</p><textarea class="input" id="steps-text" data-in="cal.steps.in" rows="5" placeholder="${esc(t('Decide the dates\nCompare options\nBook it'))}">${esc(S.text || '')}</textarea>${S.err ? `<p class="f-err" role="alert">${esc(S.err)}</p>` : ''}`, f: `<button type="button" class="btn btn--primary" data-act="cal.steps.go">${esc(t('Add the steps'))}</button>` };
};
find.load = async (V, S) => { S.minutes = S.minutes || 60; S.days = S.days || 7; S.res = await V.E.findTime({ minutes: S.minutes, days: S.days, withPartner: S.both !== false }); };
plan.load = async (V, S) => { S.tray = await V.E.tray(); };
suggest.load = async (V, S) => { const gone = await V.E.kvGet('cal.sug.gone', []); S.list = (await V.E.suggestions()).filter((x) => !gone.includes(x.taskId)); };
steps.load = async (V, S) => { const p = V.E.__c.ports; S.task = p.tasks && p.tasks.get ? await p.tasks.get(S.taskId) : null; S.text = ''; };
// every birthday and yearly day, by month, and the kinds they can have (the old app's "Manage reminders")
export const yearly = (V, S) => {
  const all = V.E.state().occasions.filter((o) => !o.deleted).slice().sort((a, b) => a.month - b.month || a.day - b.day || String(a.name).localeCompare(String(b.name))), cats = V.E.categories();
  const one = (o) => { const next = O.next(o, V.today), title = O.titleOf(o, cats); return `<div class="yrow"><button type="button" class="ev" data-act="cal.item|occ:${esc(o.id)}:${next}" data-app="calendar"><span class="ev-tm">${esc(niceDayMonth(o.day, o.month))}</span><span class="ev-bar" aria-hidden="true"></span><span class="ev-t"><span class="tt">${esc(o.name)}</span><small>${esc(O.nameOf(cats, o.categoryId))}${o.scope === 'me' ? ' \u00b7 ' + esc(t('Only me')) : ''}</small></span></button>${ibtn('cal.edit|' + esc(o.id) + '|reminder', 'pencil', t('Edit {name}', { name: title }))}${ibtn('cal.yearly.del|' + esc(o.id), 'trash-2', t('Delete {name}', { name: title }))}</div>`; };
  const months = [...new Set(all.map((o) => +o.month))];
  if (typeof window !== 'undefined' && window.innerWidth >= 701) return yearlyLap(V, S, all, cats, months);
  let b = `<button type="button" class="btn btn--primary" data-act="cal.add|reminder">${ic('plus')}${esc(t('Add a birthday or yearly day'))}</button>`;
  b += all.length ? months.map((m) => sg(t(MONTHS[m - 1]), `<div class="who-list">${all.filter((o) => +o.month === m).map(one).join('')}</div>`)).join('') : `<p class="empty">${esc(t('None yet.'))}</p>`;
  const rest = (id) => cats.find((c) => c.id !== id);
  b += sg(t('Kinds'), `<ul class="list" role="list">${cats.map((c) => { const n = all.filter((o) => o.categoryId === c.id).length; return `<li><div class="row"><span class="row-text"><span class="row-title">${esc(c.name)}</span><span class="row-sub">${esc(t(n === 1 ? '{n} day' : '{n} days', { n }))}</span></span>${cats.length > 1 ? ibtn('cal.kind.ask|' + esc(c.id), 'trash-2', t('Delete the kind {name}', { name: c.name })) : ''}</div></li>`
    + (S.confirm === c.id && rest(c.id) ? `<li><div class="auto-row"><p class="wsub">${esc(n ? t('Delete {name}? Its days move to {other}.', { name: c.name, other: rest(c.id).name }) : t('Delete {name}?', { name: c.name }))}</p><div class="rsvp"><button type="button" class="btn btn--secondary btn--s del" data-act="cal.kind.del|${esc(c.id)}">${esc(t('Delete'))}</button><button type="button" class="btn btn--plain btn--s" data-act="cal.kind.ask|">${esc(t('Keep'))}</button></div></div></li>` : ''); }).join('')}</ul>`
    + `<form data-form="cal.kind.add" class="f-row"><div class="input-wrap"><input class="input" id="kind-in" autocomplete="off" placeholder="${esc(t('A new kind, like Memorial'))}" aria-label="${esc(t('New kind'))}"></div><button type="submit" class="btn btn--secondary btn--s">${esc(t('Add'))}</button></form>${S.kerr ? `<p class="f-err" role="alert">${esc(S.kerr)}</p>` : ''}`);
  return { t: t('Birthdays and yearly days'), b };
};
// the laptop panel (design calendar-kinds): by month, the kinds, then Add a day and Done
function yearlyLap(V, S, all, cats, months) {
  const rest = (id) => cats.find((c) => c.id !== id);
  const day = (o) => { const title = O.titleOf(o, cats), next = O.next(o, V.today); return `<div class="yl"><button type="button" class="yl-tx" data-act="cal.item|occ:${esc(o.id)}:${next}">${ic('gift', 'icon--s')}<span><b>${esc(title)}</b><small>${esc(niceDayMonth(o.day, o.month))}, ${esc(O.nameOf(cats, o.categoryId))}, ${esc(o.scope === 'me' ? t('Only me') : t('Household'))}</small></span></button>${ibtn('cal.edit|' + esc(o.id) + '|reminder', 'pencil', t('Edit {name}', { name: title }))}${ibtn('cal.yearly.del|' + esc(o.id), 'trash-2', t('Delete {name}', { name: title }))}</div>`; };
  const kind = (c) => { const n = all.filter((o) => o.categoryId === c.id).length; return `<div class="yl"><span class="yl-tx"><span><b>${esc(c.name)}</b></span></span>${cats.length > 1 ? ibtn('cal.kind.ask|' + esc(c.id), 'trash-2', t('Delete the kind {name}', { name: c.name })) : ''}</div>`
    + (S.confirm === c.id && rest(c.id) ? `<div class="yl-ask"><p>${esc(n ? t('Delete {name}? Its days move to {other}.', { name: c.name, other: rest(c.id).name }) : t('Delete {name}?', { name: c.name }))}</p><button type="button" class="btn btn--secondary btn--s del" data-act="cal.kind.del|${esc(c.id)}">${esc(t('Delete'))}</button><button type="button" class="btn btn--plain btn--s" data-act="cal.kind.ask|">${esc(t('Keep'))}</button></div>` : ''); };
  const b = (all.length ? months.map((m) => `<section><h4 class="yl-h">${esc(t(MONTHS[m - 1]))}</h4>${all.filter((o) => +o.month === m).map(day).join('')}</section>`).join('') : `<p class="empty">${esc(t('None yet.'))}</p>`)
    + `<section><h4 class="yl-h">${esc(t('Kinds'))}</h4>${cats.map(kind).join('')}<form data-form="cal.kind.add" class="f-row"><div class="input-wrap"><input class="input" id="kind-in" autocomplete="off" placeholder="${esc(t('A new kind, like Memorial'))}" aria-label="${esc(t('New kind'))}"></div><button type="submit" class="btn btn--plain btn--s">${ic('plus')}${esc(t('Add a kind'))}</button></form>${S.kerr ? `<p class="f-err" role="alert">${esc(S.kerr)}</p>` : ''}</section>`;
  return { t: t('Birthdays and yearly days'), b, f: `<button type="button" class="btn btn--neutral" data-act="cal.add|reminder">${ic('plus')}${esc(t('Add a day'))}</button><span class="cal-sp"></span><button type="button" class="btn btn--primary" data-act="cal.sheet.close">${esc(t('Done'))}</button>` };
}
export const SHEETS2 = { yearly, find, plan, suggest, capture, invite, cancel, steps };
export { IV, row, hm, whenTxt, ic };
