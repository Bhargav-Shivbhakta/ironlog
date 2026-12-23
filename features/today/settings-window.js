// The laptop Settings window (design/laptop-pages-b.html today-settings): the sections down the left, the chosen one beside them.
// Each section is the same sheet the phone opens, drawn into the pane (core/ui/sheet hostNextSheet), so no control differs or is lost.
import { openSheet, hostNextSheet } from '../../core/ui/sheet.js';
import { icon as ic } from '../../core/ui/icon.js';
import { overlayCss } from './overlay-css.js';
import { openSetting } from './settings.js';
import * as P from './settings-prefs.js';
import { formSheet, list, info, button, sw } from './settings-ui.js';

// [key, icon, label]; key "go:<act>" closes the window and presses that control of the shell
export const SECTIONS = [['display-look', 'palette', 'Appearance'], ['display-text', 'zoom-in', 'Display and text'], ['colours', 'layers', 'Colours and glass'], ['go:banner.menu', 'image', 'Banner'], ['icons', 'layout-grid', 'App icons'],
  ['go:you.edit', 'pencil', 'Edit Today'], ['automations', 'zap', 'Automations'], ['voice', 'mic', 'Voice'], ['ai', 'sparkles', 'AI help'], ['go:nav|insights', 'chart-column', 'Insights'], ['account', 'users', 'Account'], ['privacy', 'eye-off', 'Privacy'], ['go:weather.open', 'cloud-sun', 'Weather'], ['install', 'download', 'Install app'], ['about', 'info', 'About and licences'], ['go:nav|settings', 'settings', 'All settings']];

function privacyPane(ctx) {
  return formSheet('Privacy', () => list(sw('Hide private details', 'Amounts, weights and notes show as Hidden', 'pv.hide', document.documentElement.hasAttribute('data-private'))) +
    list(info('What you share', 'You choose it app by app; private apps are never shared.', button('pv.sharing', 'Sharing', 'btn--secondary btn--s'))), async (k, v, el) => {
    if (k === 'pv.hide') await (await import('./privacy.js')).toggle(el.checked, { render: ctx.render, notify: () => {} });
    else { await openSetting('sharing', ctx); return false; }
    return true;
  });
}

let win = null;
export async function openSettingsWindow(ctx, first = 'display-look') {
  if (win?.el.isConnected) return;
  overlayCss();
  const nav = `<nav class="td-sn" aria-label="Settings sections">${SECTIONS.map(([k, i, l]) => `<button type="button" data-tw="${k}">${ic(i, 'icon--s')}${l}</button>`).join('')}</nav>`;
  const s = (win = openSheet({ title: 'Settings', body: `<div class="td-set">${nav}<div class="td-pane"></div></div>`, detent: 'large' }));
  s.el.dataset.shape = 'setwin';
  const show = async (key) => {
    if (key.startsWith('go:')) {
      await s.close(true);
      const b = document.createElement('button'); b.hidden = true; b.dataset.act = key.slice(3); ctx.root.append(b); b.click(); b.remove(); return;
    }
    s.el.querySelectorAll('[data-tw]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.tw === key)));
    const host = document.createElement('div'); host.className = 'td-pane-in'; s.el.querySelector('.td-pane').replaceChildren(host);
    hostNextSheet(host, () => s.close(true));
    try {
      if (key === 'privacy') await privacyPane(ctx); else await openSetting(key, ctx);
    } finally { hostNextSheet(null); }
  };
  s.el.addEventListener('click', (e) => { const b = e.target.closest('[data-tw]'); if (b) show(b.dataset.tw).catch(() => {}); });
  await show(first);
}
