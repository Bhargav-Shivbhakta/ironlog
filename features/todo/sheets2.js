// The sheets the mockup does not draw, built from the same parts (sg, chips, inlist, toggle-row, notice, seg): "Can't do it", paste or say a list, lists and saved filters,
// recently deleted, import and export, sharing, board and matrix, insights and settings (reminders, automations, services).
import { ic, esc, btn, empty } from './html.js';
import { trow } from './views.js';
import { seg } from './sheets.js';
import { SERVICES } from './services.js';
import { MODES, MODE_LABEL } from '../../engines/todo/automations.js';
import { cfg } from '../../engines/todo/reminders.js';
import { ROLES, invitePreview, LIMITS } from '../../engines/todo/share.js';
import { MESSAGES } from '../../engines/todo/adapters.js';
import { timeShort, timesIn, whenWords } from '../../engines/todo/dates.js';
import { cardHtml } from './insights.js';
import { BRAND } from '../../core/brand.js';

const sg = (h, body, c) => `<div class="sg"><p class="sg-h">${h}${c ? ` <span class="c">${esc(c)}</span>` : ''}</p>${body}</div>`;
const note = (t) => `<p class="pv-note" style="font-size:var(--type-subhead-size)">${t}</p>`;
// an info button: a tap shows one short line under the row, a second tap hides it (a tooltip never shows on a phone)
const info = (V, k, label, text) => `<button type="button" class="icon-btn" data-act="td.info|${esc(k)}" aria-expanded="${!!(V.ui.info && V.ui.info[k])}" aria-label="About ${esc(label)}">${ic('info', 'icon--s')}</button>`;
const infoLine = (V, k, text) => (V.ui.info && V.ui.info[k] ? `<p class="wsub" role="note">${esc(text)}</p>` : '');
const box = (inner) => `<div class="inlist" style="display:grid;border-radius:var(--radius-lg);background:var(--color-fill);padding:0 12px 0 16px">${inner}</div>`;
const tog = (key, label, on, extra = '') => `<label class="toggle-row"><span>${label}</span><input type="checkbox" class="toggle" data-chg="td.set|${key}"${on ? ' checked' : ''} aria-label="${esc(label.replace(/<[^>]+>/g, ''))}"${extra}></label>`;

export function cantdo(V, S) {
  const t = V.byId(S.id); if (!t) return { t: 'Can’t do it', b: empty('circle-check', 'This task is gone'), f: '' };
  return { t: 'Can’t do it', b: note(`“${esc(t.n)}”. Pick one. You can undo.`) + `<div class="inlist">${(S.choices || []).map((c) => `<div class="wl"><span class="umk">${ic(c.request ? 'users' : c.skip === false ? 'circle-slash' : 'calendar-days')}</span><span class="t"><span class="tt">${esc(c.label)}</span></span>${btn('td.cant.pick|' + esc(c.id), 'Choose', 'btn--secondary btn--s')}</div>`).join('') || empty('circle-check', 'No choices right now')}</div>`, f: '' };
}
export function capture(V, S) {
  const P = S.preview || [], ai = V.status.ai;
  return { t: 'Paste or say a list', b: note('One task per line, or a whole email. You check them first.')
    + `<textarea class="input" data-in="td.cap.text" rows="5" placeholder="Call the plumber Thursday, buy rice, ask Sam about the parcel" aria-label="A list of tasks" maxlength="4000">${esc(S.text || '')}</textarea>`
    + `<div class="chips">${btn('td.cap.go', 'Check them', 'btn--primary btn--s', 'list-checks')}${V.status.voice ? btn('td.cap.say', 'Say it', 'btn--secondary btn--s', 'mic') : ''}${ai ? btn('td.cap.ai', 'Split better', 'btn--secondary btn--s', 'sparkles') : btn('td.sheet|settings', 'AI is off', 'btn--plain btn--s', 'sparkles')}</div>`
    + (S.msg ? `<div class="notice">${ic('info')}<div class="notice-text"><p>${esc(S.msg)}</p></div></div>` : '')
    + (P.length ? sg('Tasks', `<div class="inlist">${P.map((p, i) => `<div class="wl"><span class="t"><span class="tt">${esc(p.task.title)}</span><small style="display:block;color:var(--color-ink-2);font-size:var(--type-footnote-size)">${p.chips.map((c) => esc(c.label)).join(' · ') || 'No day'}</small></span><button type="button" class="icon-btn" data-act="td.cap.rm|${i}" aria-label="Remove ${esc(p.task.title)}">${ic('x')}</button></div>`).join('')}</div>`, String(P.length)) : ''),
    f: P.length ? `<button type="button" class="btn btn--neutral" data-act="td.sheet.close">Cancel</button><button type="button" class="btn btn--primary" data-act="td.cap.add">${ic('plus')}Add ${P.length === 1 ? 'task' : 'all ' + P.length}</button>` : '' };
}
export function filters(V, S) {
  const E = V.engine, f = S.current || {}, saved = E.settings().filters || [];
  return { t: 'Lists and saved filters', b: sg('Lists', (E.lists().length ? box(E.listCounts().map((l) => `<div class="wl"><span class="t"><span class="tt">${esc(l.name)}</span><small style="display:block;color:var(--color-ink-2);font-size:var(--type-footnote-size)">${l.open} open</small></span>${btn('td.list.rename|' + l.id, 'Rename', 'btn--plain btn--s')}${btn('td.list.del|' + l.id, 'Delete', 'btn--plain btn--s', 'trash-2')}</div>`).join('')) : note('No lists yet.'))
      + `<form class="input-wrap" data-form="td.list.add">${ic('plus', 'icon--s lead')}<input class="input" name="q" placeholder="New list" aria-label="New list" maxlength="40"></form>`)
    + (E.tags().length ? sg('Tags', box(E.tags().map((g) => { const has = E.lists().some((l) => l.name.toLowerCase() === g.tag.toLowerCase()); return `<div class="wl"><span class="t"><span class="tt">@${esc(g.tag)}</span><small style="display:block;color:var(--color-ink-2);font-size:var(--type-footnote-size)">${g.open} open</small></span>${has ? '<span class="wsub">List exists</span>' : btn('td.tag.list|' + g.tag, 'Make a list', 'btn--plain btn--s', 'list-plus')}</div>`; }).join(''))) : '')
    + sg('Saved filters', (saved.length ? box(saved.map((s) => `<div class="wl"><span class="t"><span class="tt">${esc(s.name)}</span></span>${btn('td.filter.del|' + s.id, 'Delete', 'btn--plain btn--s', 'trash-2')}</div>`).join('')) : note('Nothing saved. Pick a list or a tag, then save it here.'))
      + (f.list || f.tag ? `<form class="input-wrap" data-form="td.filter.save">${ic('list-filter', 'icon--s lead')}<input class="input" name="q" placeholder="Name this filter" aria-label="Name this filter" maxlength="40"></form>` : ''), `${saved.length} of ${E.cap('maxFilters')}`), f: '' };
}
export function bin(V) {
  const L = V.engine.bin();
  return { t: 'Recently deleted', b: note('Deleted tasks stay here for 30 days.') + (L.length ? `<div class="inlist">${L.map((t) => `<div class="wl"><span class="t"><span class="tt">${esc(t.title)}</span><small style="display:block;color:var(--color-ink-2);font-size:var(--type-footnote-size)">${esc(t.due ? whenWords(t.due, V.today) : 'No day')}</small></span>${btn('td.restore|' + t.id, 'Restore', 'btn--secondary btn--s', 'undo-2')}</div>`).join('')}</div>` : empty('trash-2', 'Nothing deleted')), f: L.length ? btn('td.bin.empty', 'Empty for good', 'btn--del', 'trash-2') : '' };
}
export function exchange(V, S) {
  const em = S.email;
  return { t: 'Import and export', b: sg('Back up', note('A file with every task, list and template. Keep it somewhere safe.') + `<div class="chips">${btn('td.exp|json', 'Save a backup (JSON)', 'btn--secondary btn--s', 'download')}${btn('td.exp|csv', 'Save as a spreadsheet (CSV)', 'btn--secondary btn--s', 'file-spreadsheet')}</div>`)
    + sg('Nightly copy', note(S.saved ? `Saved ${esc(S.saved.date)}, ${S.saved.count} tasks (open tasks and the last 90 days).` : 'No nightly copy yet. One is made each day the app is open, if it is on in To-Do settings.') + (S.saved ? `<div class="chips">${btn('td.restore.saved', 'Bring back from the nightly copy', 'btn--secondary btn--s', 'history')}</div>` : ''))
    + sg('Bring tasks in', note('From a backup, or a CSV from Todoist, TickTick, Things or Apple Reminders.') + `<label class="btn btn--secondary btn--s filebtn">${ic('upload')}Choose a file<input type="file" accept=".json,.csv,text/csv,application/json" class="visually-hidden" data-chg="td.imp" aria-label="Choose a file to import"></label>${S.msg ? `<div class="notice">${ic('info')}<div class="notice-text"><p>${esc(S.msg)}</p></div></div>` : ''}`)
    + sg('Add from other places', note(`Android: share a page to ${BRAND.name}. iPhone: a Shortcut can open <b>/do?cmd=add buy milk tomorrow</b>.`) + (V.status.emailin ? (em ? `<div class="share">${ic('mail')}<span>${esc(em)}<small>Email this address to add a task</small></span></div>` : btn('td.email', 'Show my email address', 'btn--secondary btn--s', 'mail')) : note('Email-in is off. Turn it on in To-Do settings.'))), f: '' };
}
export function board(V, S) {
  const mode = S.mode || 'board', cols = mode === 'matrix' ? V.engine.eisenhower() : V.engine.board('list');
  return { t: mode === 'matrix' ? 'Do now, plan, hand over' : 'Board', b: seg('td.board.mode', [['board', 'By list'], ['matrix', 'By urgency']], mode, 'Board view') + `<div class="boardgrid">${cols.map((c) => `<section class="bcol" aria-label="${esc(c.label)}"><p class="glab">${esc(c.label)} <span class="c">${c.tasks.length}</span></p>${c.tasks.length ? c.tasks.map((t) => V.byId(t.id)).filter(Boolean).map((t) => trow(V, t, { view: 'all', more: true })).join('') : '<p class="wsub">Empty</p>'}</section>`).join('')}</div>`, f: '' };
}
export function insights(V, S) {
  const cards = S.cards || [], needs = S.needs || [];
  return { t: 'Insights', b: `<div class="ic-list">${cards.map((c) => cardHtml(c, (S.open || new Set()).has(c.id))).join('')}${needs.map((n) => `<article class="card insight ic ic-need"><p class="t-subhead semibold">${esc(n.question || n.id)}</p><p class="ic-sup">Needs ${esc(String(n.needs).toLowerCase())}.</p></article>`).join('')}</div>` + (!cards.length && !needs.length ? empty('sparkles', 'Nothing to say yet') : ''), f: '' };
}
export function share(V, S) {
  const role = S.role || 'editor', code = S.code;
  return { t: 'Share a list', b: sg('List', `<div class="chips">${V.engine.lists().map((l) => `<button type="button" class="chip" data-act="td.share.list|${l.id}" aria-pressed="${S.listId === l.id}">${esc(l.name)}</button>`).join('') || '<span class="wsub">Make a list first</span>'}</div>`)
    + sg('What they can do', seg('td.share.role', [['editor', ROLES.editor], ['viewer', ROLES.viewer]], role, 'Role')) + note(esc(invitePreview(role, S.listId ? V.engine.listName(S.listId) : 'this list')))
    + `<div class="chips">${btn('td.share.make', 'Make an invite code', 'btn--primary btn--s', 'user-plus', S.listId ? '' : ' disabled')}</div>` + (code ? `<div class="share">${ic('key-round')}<span><b class="mono">${esc(code)}</b><small>Give this code to them. It works once.</small></span></div>` : '')
    + (S.msg ? `<div class="notice">${ic('info')}<div class="notice-text"><p>${esc(S.msg)}</p></div></div>` : '')
    + (() => { const sl = V.engine.lists().filter((l) => l.circleId); return sl.length ? sg('Lists you share', box(sl.map((l) => `<label class="toggle-row"><span>Pause sharing: ${esc(l.name)}</span><input type="checkbox" class="toggle" data-chg="td.share.pause|${esc(l.id)}"${l.sharePaused ? ' checked' : ''} aria-label="Pause sharing: ${esc(l.name)}"></label>`).join(''))) : ''; })()
    + sg('Join a list', `<form class="input-wrap" data-form="td.share.join">${ic('key-round', 'icon--s lead')}<input class="input" name="q" placeholder="Paste a code" aria-label="Invite code" maxlength="40"><button type="submit" class="btn btn--secondary btn--s">Join</button></form>`), f: '' };
}
export function settings(V) {
  const E = V.engine, st = E.settings(), r = cfg(st.remind), keys = V.status.keys || {}, pend = E.pending(), act = E.activity();
  const rem = sg('Reminders', box(tog('remind.on', 'Remind me when a task is due', r.on) + tog('remind.showTitle', 'Show the task title on the lock screen', r.showTitle) + tog('remind.quiet.on', 'Quiet hours ' + timeShort(r.quiet.from) + ' to ' + timeShort(r.quiet.to), r.quiet.on) + tog('remind.digest.on', 'Morning summary at ' + timeShort(r.digest.at), r.digest.on))
    + (r.on && !V.status.push ? `<div class="notice">${ic('bell-off')}<div class="notice-text"><p class="notice-title">Reminders show while the app is open</p><p>${esc(keys.ok === false ? keys.message : 'To get reminders when the app is closed, allow notifications and add the app to your Home Screen.')}</p></div></div>` : ''));
  const auto = sg('Things that happen by themselves', `<div class="inlist">${E.autos().map((a) => `<div class="auto"><p class="tt">${esc(a.name)}${info(V, 'a:' + a.id, a.name)}</p>${infoLine(V, 'a:' + a.id, timesIn(a.does))}${a.mode === 'show' ? '<p class="wsub">Always on</p>' : seg('td.auto', MODES.map((m) => [a.id + '|' + m, MODE_LABEL[m]]).map(([v, l]) => [v, l]), a.id + '|' + a.mode, a.name)}</div>`).join('')}</div>`
    + (pend.length ? sg('Waiting for your answer', pend.map((p) => `<div class="wl"><span class="t"><span class="tt">${esc(p.text)}</span></span>${btn('td.auto.yes|' + esc(p.key), 'Yes', 'btn--primary btn--s')}${btn('td.auto.no|' + esc(p.key), 'No', 'btn--plain btn--s')}</div>`).join('')) : '')
    + (act.length ? sg('Done lately', act.slice(0, 5).map((a) => `<p class="wsub">${esc(a.text)}</p>`).join('')) : ''));
  const svc = sg('Outside services', (keys.ok === false ? note(esc(keys.message || MESSAGES['no-key'])) : '') + box(SERVICES.map(([k, label, key, icn, why]) => { const has = k === 'push' ? keys.push : keys[k]; return `<div class="toggle-row svc"><span>${ic(icn)}<label for="svc-${k}">${esc(label)}</label>${info(V, 's:' + k, label)}</span><input id="svc-${k}" type="checkbox" class="toggle" data-chg="td.set|${key}"${st[key] ? ' checked' : ''}${has ? '' : ' disabled'} aria-label="${esc(label)}"></div>${infoLine(V, 's:' + k, why + (has ? '' : ' Not set up yet.'))}`; }).join('')));
  const gen = sg('How it works', box(tog('defaultToday', 'A task with no day goes to Today', st.defaultToday) + tog('showDoneToday', 'Show what I finished today', st.showDoneToday) + tog('cheer', 'A small cheer when I finish (no sound)', st.cheer) + tog('nightlyBackup', 'Keep a copy of my tasks every night', st.nightlyBackup)) + sg('Opens on', seg('td.setv', [['view|today', 'Today'], ['view|upcoming', 'Upcoming'], ['view|week', 'Week']], 'view|' + st.view, 'Opens on')));
  return { t: 'To-Do settings', b: gen + rem + auto + svc + sg('More', `<div class="chips">${btn('td.sheet|filters', 'Lists and filters', 'btn--secondary btn--s', 'list')}${btn('td.sheet|share', 'Share a list', 'btn--secondary btn--s', 'users')}${btn('td.sheet|bin', 'Recently deleted', 'btn--secondary btn--s', 'trash-2')}${btn('td.sheet|exchange', 'Import and export', 'btn--secondary btn--s', 'file-spreadsheet')}${btn('td.sheet|insights', 'Insights', 'btn--secondary btn--s', 'lightbulb')}</div>`), f: '' };
}
export const SHEETS2 = { cantdo, capture, filters, bin, exchange, board, insights, share, settings };
