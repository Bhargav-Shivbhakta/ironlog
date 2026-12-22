// The laptop's two menus (design/laptop-pages-b.html today-person, today-daycard): whose day under the greeting, and a day card's row.
import { popover } from './popover.js';
import { icon as ic } from '../../core/ui/icon.js';
import { escapeHTML as esc } from '../../core/widgets/frame.js';
import { keyName, initials } from '../chrome.js';
import { say } from './settings-ui.js';

const item = (k, icon, label, hint = '', check = null) => `<button type="button" role="${check == null ? 'menuitem' : 'menuitemcheckbox'}"${check == null ? '' : ` aria-checked="${check}"`} data-pop="${k}">${icon.startsWith('<') ? icon : ic(icon)}<span>${esc(label)}</span>${hint ? `<small>${esc(hint)}</small>` : ''}</button>`;
const who = (name) => `<i class="td-av" aria-hidden="true">${esc(initials(name))}</i>`;
const first = (n) => String(n || '').split(' ')[0];

// c: {hub(), account, people, render(), notify(msg), setting(name)}
export async function whoMenu(anchor, c) {
  const me = c.account.me?.() || {}, partner = c.account.partner?.(), on = !!c.people?.on, viewing = !!c.people?.viewing;
  const mine = viewing ? c.people.me() : me, theirs = viewing ? c.people.partner() : partner;
  const hidden = document.documentElement.hasAttribute('data-private');
  let paused = false, hub = null;
  if (partner && !viewing) try { hub = await c.hub(); paused = await (await import('./pause.js')).isPaused(hub.store, me.uid, hub.now()); } catch { /* shown as not paused */ }
  const rows = [item('me', who(mine?.displayName), viewing ? 'Back to your day' : 'Your day', viewing ? '' : 'Showing now')];
  if (partner) rows.push('<hr>', on ? item('them', who(theirs?.displayName), `${first(theirs?.displayName)}’s day`, viewing ? 'Showing now' : 'Sees what they share') : item('switch-on', 'user-check', 'Turn on Switch person'));
  rows.push('<hr>', item('private', 'eye-off', 'Hide private details', '', hidden));
  if (partner && !viewing) rows.push(item('pause', 'pause', paused ? 'Resume sharing' : 'Pause Today for an hour', paused ? 'Paused' : 'Sharing'));
  if (!viewing) rows.push(item('quiet', 'bell-off', 'Pause reminders for today'));
  rows.push('<hr>', item('account', 'user', 'Your account'), item('settings', 'settings', 'Settings…', keyName(',')));
  const act = async (k) => {
    if (k === 'me') { if (viewing) await c.people.show(false); else c.setting('account'); }
    else if (k === 'them') { if (!viewing) await c.people.show(true); }
    else if (k === 'switch-on') { await c.people.setOn(true); await c.render(); c.notify('Switch person is on'); }
    else if (k === 'private') await (await import('./privacy.js')).toggle(!hidden, { render: c.render, notify: c.notify });
    else if (k === 'pause') {
      const h = await c.hub(), { pauseSharing } = await import('./pause.js'), until = paused ? 0 : h.now() + 36e5;
      await pauseSharing(h.store, me.uid, until);
      say(paused ? 'Sharing resumed' : 'Sharing paused for an hour', paused ? null : () => pauseSharing(h.store, me.uid, 0));
    } else if (k === 'quiet') { const n = await (await c.hub()).notify(); await n.pauseToday(true); say('Reminders paused for today', () => n.pauseToday(false)); }
    else c.setting(k === 'settings' ? 'window' : 'account');
  };
  popover(anchor, 'Whose day', rows.join(''), (k) => act(k).catch((e) => c.notify(e?.message || 'That did not work. Try again.')));
}

const APPNAME = { todo: 'To-Do', chores: 'Chores', budget: 'Budget', schedule: 'Schedule' };
// a row of a day card. o: {title, app, canDrop, linked, focus(), drop(), open(app)}
export function dayMenu(anchor, o) {
  const rows = [item('focus', 'target', 'Focus on this')];
  if (o.canDrop) rows.push(item('drop', 'x', 'Drop from today'));
  rows.push('<hr>', item('open', 'external-link', `Open in ${APPNAME[o.app] || o.app}`));
  if (o.linked) rows.push(item('linked', 'circle-check-big', `Open the linked ${o.linked === 'todo' ? 'task' : 'item'}`));
  popover(anchor, `${o.title} options`, rows.join(''), (k) => { if (k === 'focus') o.focus(); else if (k === 'drop') o.drop(); else o.open(k === 'linked' ? o.linked : o.app); });
}
