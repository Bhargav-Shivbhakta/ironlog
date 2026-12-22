// The profile menu (laptop, design/nav-mockup-v2.html L2) and the account sheet (phone, P2), opened from the sidebar's profile row or the Profile tab,
// and the Help sheet. Every item opens what already exists: the account, household and Switch person sheets, Appearance (Display and text),
// Notifications, Voice, Settings (Ctrl ,), full screen and close (HUB-013/014), Sign out. Loaded with its first use.
import { icon as ic } from '../core/ui/icon.js';
import { escapeHTML as esc } from '../core/widgets/frame.js';
import { openSheet } from '../core/ui/sheet.js';
import { initials, keyName } from './chrome.js';

const MENU = (ctx) => {
  const me = ctx.account.me() || {}, partner = ctx.account.partner?.()?.displayName || '', full = !!document.fullscreenElement;
  return {
    me, partner, groups: [
      [['users', 'Household', () => ctx.sheets((x) => x.setting('sharing')), partner ? `${String(me.displayName || 'You').split(' ')[0]} and ${partner.split(' ')[0]}` : ''],
        ...(ctx.people && ctx.people.on ? [['user-check', 'Switch person', () => ctx.sheets((x) => x.setting('person')), ctx.nameOf()]] : []),
        // off: one press turns it on from here (profile, then this: two taps)
        ...(ctx.people && !ctx.people.on && partner ? [['user-check', 'Turn on Switch person', () => Promise.resolve(ctx.people.setOn(true)).then(() => ctx.render()).then(() => ctx.notify('Switch person is on')), '']] : []),
        ['palette', 'Appearance', () => ctx.sheets((x) => x.setting('display')), ''], ['bell', 'Notifications', () => ctx.sheets((x) => x.setting('notify')), '']],
      [['settings', 'Settings…', () => (innerWidth >= 701 ? ctx.sheets((x) => x.setting('window')) : ctx.router.go('settings')), '', keyName(',')], ['circle-help', 'Help', () => openHelp(ctx), '']],
      [[full ? 'minimize-2' : 'maximize-2', full ? 'Exit full screen' : 'Full screen', null, '', '', 'full'], ['x', 'Close window', null, '', '', 'close']],
      [['log-out', 'Sign out', () => (ctx.signOut ? ctx.signOut() : ctx.account.signOut().then(() => location.reload())), '']],
    ],
  };
};

// the laptop's menu: above the profile row (beside it on the icon rail); arrow keys, Home, End, Escape; a click outside closes it
let open = null;
function menu(ctx, btn) {
  if (open) { open.close(); return; }
  const m = MENU(ctx), host = document.createElement('div'), r = btn.getBoundingClientRect(), rail = r.width < 120;
  host.className = 'nm-layer';
  let n = 0; const item = ([i, label, , , kbd, shell]) => `<button type="button" class="nm-i" role="menuitem" tabindex="-1" data-nm="${n++}"${shell ? ` data-shell="${shell}"` : ''}>${ic(i)}<span>${esc(label)}</span>${kbd ? `<kbd>${esc(kbd)}</kbd>` : ''}</button>`;
  const all = [[null, 'Account', () => ctx.sheets((x) => x.setting('account'))], ...m.groups.flat()];
  host.innerHTML = `<div class="nm-scrim" data-nm-close></div><div class="nm-pop" role="menu" aria-label="Account" style="inset-inline-start:${Math.round(rail ? r.right + 8 : r.left)}px;bottom:${Math.round(innerHeight - (rail ? r.bottom : r.top - 6))}px">` +
    `<button type="button" class="nm-i nm-head" role="menuitem" tabindex="-1" data-nm="${n++}"><span class="hn-av nm-av" aria-hidden="true">${esc(initials(m.me.displayName))}</span><span><b>${esc(m.me.displayName || 'You')}</b><small>${esc(m.me.email || 'Your account')}</small></span></button>` +
    m.groups.map((g) => '<div class="nm-sep" role="separator"></div>' + g.map(item).join('')).join('') + '</div>';
  document.body.append(host); btn.setAttribute('aria-expanded', 'true');
  const items = [...host.querySelectorAll('.nm-i')];
  const close = (back = true) => { if (!open) return; open = null; btn.setAttribute('aria-expanded', 'false'); host.classList.add('is-out'); document.removeEventListener('keydown', keys, true); const gone = () => host.remove(); host.addEventListener('animationend', gone, { once: true }); setTimeout(gone, 220); if (back && btn.isConnected) btn.focus({ preventScroll: true }); };
  const keys = (e) => {
    const k = items.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); items[(k + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus(); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); items[e.key === 'Home' ? 0 : items.length - 1].focus(); }
    else if (e.key === 'Tab') close(false);
  };
  document.addEventListener('keydown', keys, true);
  host.addEventListener('click', (e) => {
    if (e.target.closest('[data-nm-close]')) return close();
    const b = e.target.closest('[data-nm]'); if (!b) return;
    const f = all[+b.dataset.nm][2]; close(false); if (f) f();          // full screen and close are run by features/shell.js (data-shell)
  });
  host.addEventListener('pointermove', (e) => { const b = e.target.closest('.nm-i'); if (b && document.activeElement !== b && e.pointerType !== 'touch') b.focus({ preventScroll: true }); });
  open = { close }; (items[1] || items[0]).focus({ preventScroll: true });
}

// the phone's account sheet: the same items as rows of the kit's inset list
function sheet(ctx) {
  const m = MENU(ctx), row = (i, label, value, k) => `<li><button type="button" class="row" data-nm="${k}"><span class="row-lead">${ic(i, 'icon--s')}</span><span class="row-text"><span class="row-title">${esc(label)}</span></span>${value ? `<span class="row-sub nm-v">${esc(value)}</span>` : ''}${ic('chevron-right', 'icon--s chev')}</button></li>`;
  const run = [() => ctx.sheets((x) => x.setting('account'))]; const rows = (g) => g.filter((x) => !x[5]).map((x) => { run.push(x[2]); return row(x[0], x[1].replace('…', ''), x[3], run.length - 1); }).join('');
  const voice = ['mic', 'Voice', () => ctx.sheets((x) => x.setting('voice')), ''];
  const [care, more, , out] = m.groups; run.length = 1;
  const body = `<ul class="list" role="list"><li><button type="button" class="row row--me" data-nm="0"><span class="hn-av nm-av-l" aria-hidden="true">${esc(initials(m.me.displayName))}</span><span class="row-text"><span class="row-title">${esc(m.me.displayName || 'You')}</span>${m.me.email ? `<span class="row-sub">${esc(m.me.email)}</span>` : ''}</span>${ic('chevron-right', 'icon--s chev')}</button></li></ul>` +
    `<ul class="list" role="list">${rows([...care, voice])}</ul><ul class="list" role="list">${rows(more)}</ul>` +
    `<ul class="list" role="list"><li><button type="button" class="row nm-out" data-nm="${run.length}"><span class="row-text"><span class="row-title">Sign out</span></span></button></li></ul>`;
  run.push(out[0][2]);
  const s = openSheet({ title: 'Account', body, detent: 'large' });
  document.querySelectorAll('.hn-tab[data-act="hn.me"]').forEach((b) => b.setAttribute('aria-expanded', 'true'));
  s.el.addEventListener('click', async (e) => { const b = e.target.closest('[data-nm]'); if (!b) return; const f = run[+b.dataset.nm]; await s.close(true); if (f) f(); });
  s.ready?.then?.(() => {}); const obs = new MutationObserver(() => { if (!s.el.isConnected) { obs.disconnect(); document.querySelectorAll('.hn-tab[data-act="hn.me"]').forEach((b) => b.setAttribute('aria-expanded', 'false')); } }); obs.observe(s.el.parentNode || document.body, { childList: true });
  return s;
}

export function openMe(ctx, btn) {
  const b = btn && btn.isConnected ? btn : document.querySelector(innerWidth >= 701 ? '.hn-side .hn-me' : '.hn-bar [data-act="hn.me"]');
  if (innerWidth >= 701 && b && b.closest('.hn-side')) return menu(ctx, b);
  return sheet(ctx);
}

// Help: the keyboard shortcuts (on a keyboard), voice commands and the licences
export function openHelp(ctx) {
  const k = (keys, what) => `<li><div class="row row--static"><span class="row-text"><span class="row-title">${esc(what)}</span></span><kbd class="nm-kbd">${esc(keys)}</kbd></div></li>`;
  const keyboard = matchMedia('(pointer:fine)').matches ? `<p class="list-head">Keyboard</p><ul class="list" role="list">${k(keyName('K'), 'Search or add anything')}${k(keyName('Shift N').replace('Ctrl Shift', 'Ctrl Shift'), 'Add with date, time and who sees it')}${k(keyName(','), 'Settings')}${k(keyName('\\'), 'Show or hide the sidebar')}${k('Esc', 'Close a menu, Search or a sheet')}</ul>` : '';
  const go = (act, label, i) => `<li><button type="button" class="row" data-help="${act}"><span class="row-lead">${ic(i, 'icon--s')}</span><span class="row-text"><span class="row-title">${label}</span></span>${ic('chevron-right', 'icon--s chev')}</button></li>`;
  const s = openSheet({ title: 'Help', body: keyboard + `<ul class="list" role="list">${go('voice', 'Voice commands', 'mic')}${go('about', 'About and licences', 'info')}</ul>` });
  s.el.addEventListener('click', async (e) => { const b = e.target.closest('[data-help]'); if (!b) return; await s.close(true); ctx.sheets((x) => x.setting(b.dataset.help)); });
  return s;
}
