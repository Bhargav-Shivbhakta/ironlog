// The Settings screen and its sheets. Every row does something (review 12-21 High 4). ctx: {root, identity, hub(), owned, render, today(), signOut()}
import { APPS } from '../chrome.js';
import { ic, esc, say, formSheet, head, list, seg, sw, button, note, info } from './settings-ui.js';
import * as P from './settings-prefs.js';
import { TINTS, PALETTES, WALLPAPERS, tintName, tintMode, glassOf, GLASS_DEFAULT, swatchOf } from './settings-look.js';
import { BRAND } from '../../core/brand.js';
import { legalUrl } from '../../doors/signin.js';
import { openAiSheet, consentScreen } from './settings-ai.js';      // with Settings, not on first use: the row must open offline (A11)

export const LEGAL = [['privacy', 'Privacy policy'], ['terms', 'Terms'], ['health-disclaimer', 'Health disclaimer'], ['cookies', 'Cookies and storage'], ['refunds', 'Refunds'], ['accessibility', 'Accessibility']];
const legalRows = () => LEGAL.map(([f, t]) => `<li><a class="row" href="${esc(legalUrl(f))}" target="_blank" rel="noopener"><span class="row-text"><span class="row-title">${t}</span></span>${ic('chevron-right', 'icon--s chev')}</a></li>`).join('');

export function settingsView({ name, partnerName, switchOn = false, showing = name }) {
  const row = (icon, title, sub, app, act) => `<li><button type="button" class="row" data-app="${app}" data-act="${act}"><span class="row-lead">${ic(icon, 'icon--s')}</span><span class="row-text"><span class="row-title">${esc(title)}</span>${sub ? `<span class="row-sub">${esc(sub)}</span>` : ''}</span>${ic('chevron-right', 'icon--s chev')}</button></li>`;
  const theme = P.get('tint') ? tintName(P.get('tint')) : P.THEMES.find((t) => t[0] === P.get('theme', document.documentElement.dataset.theme || 'light'))?.[1] || 'Light';
  const paper = WALLPAPERS.find((w) => w[0] === P.get('wallpaper', 'none'))?.[1] || 'Your photo';
  return `<div class="lt"><h1>Settings</h1></div><ul class="list" role="list"><li><button type="button" class="row row--me" data-act="set.account"><span class="avatar avatar--xl" aria-hidden="true">${esc(name[0] || '?')}</span><span class="row-text"><span class="row-title">${esc(name)}</span></span>${ic('chevron-right', 'icon--s chev')}</button></li></ul>` +
    `<p class="list-head">Household</p>` + list(row('users', partnerName ? 'Sharing with ' + partnerName : 'Sharing', '', 'schedule', 'set.sharing') + `<li><label class="row" data-app="today"><span class="row-lead">${ic('user-check', 'icon--s')}</span><span class="row-text"><span class="row-title">Switch person</span>${partnerName ? '' : '<span class="row-sub">Needs someone in your household</span>'}</span><input type="checkbox" class="toggle" role="switch" data-act="set.switch" aria-label="Switch person"${switchOn ? ' checked' : ''}${partnerName ? '' : ' disabled'}></label></li>` +
      (switchOn && partnerName ? row('users', 'Who is showing', showing, 'today', 'person.menu') : '') +
      `<li><label class="row" data-app="today"><span class="row-lead">${ic('lock', 'icon--s')}</span><span class="row-text"><span class="row-title">Hide private details</span></span><input type="checkbox" class="toggle" role="switch" data-act="set.private" aria-label="Hide private details"${P.get('hidePrivate') === '1' ? ' checked' : ''}></label></li>`) +
    `<p class="list-head">Today</p>` + list(row('image', 'Banner', '', 'diet', 'banner.menu') + row('cloud-sun', 'Weather', '', 'today', 'weather.open') + row('layout-grid', 'Edit Today', '', 'grocery', 'you.edit') +
      `<li><label class="row" data-app="schedule"><span class="row-lead">${ic('calendar-clock', 'icon--s')}</span><span class="row-text"><span class="row-title">Scroll Schedule to now</span></span><input type="checkbox" class="toggle" role="switch" data-act="set.autoscroll" aria-label="Scroll Schedule to now"${P.get('autoscroll') === '1' ? ' checked' : ''}></label></li>`) +
    `<p class="list-head">General</p>` + list(row('palette', 'Appearance', theme, 'chores', 'set.display') + row('droplet', 'Colours', '', 'chores', 'set.colours') + row('image', 'Wallpaper', paper, 'schedule', 'set.wallpaper') + row('zap', 'Automations', '', 'training', 'set.automations') + row('bell', 'Notifications', '', 'todo', 'set.notify') +
      row('mic', 'Voice', '', 'skin', 'set.voice') + row('sparkles', 'AI help', '', 'skin', 'set.ai') + row('chart-column', 'Insights', '', 'training', 'set.insights') + row('layout-grid', 'App icons', '', 'pledge', 'set.icons') + row('download', 'Install app', '', 'budget', 'set.install') + row('info', 'About and licences', '', 'calendar', 'set.about'));
}

// Undo for the choices that throw something away: puts the named device settings back as they were
function undoable(ctx, s, names, message, change) {
  const was = names.map((n) => P.get(n)); change(); P.apply(); ctx.render();
  say(message, () => { names.forEach((n, i) => P.set(n, was[i])); P.apply(); ctx.render(); s.draw(); });
}
const LOOK_NAMES = ['theme', 'look', 'textSize', 'contrast', 'transparency', 'tint', 'glass', 'wallpaper', 'photo', 'hours'];
const HOURS = [['auto', 'Auto'], ['12', '12-hour'], ['24', '24-hour']];     // the one Time setting (core/ui/time-text.js reads hub.hours)
const timeSeg = () => head('Time') + seg('Time', HOURS, P.get('hours', 'auto'), 'd.hours');
// a choice already made: offer the way back (the attributes of an unset choice are restored with their defaults)
const DEFAULTS = { theme: 'light', look: 'precision', textSize: 'normal', contrast: 'normal', transparency: 'normal' };
function changed(ctx, s, was, message = 'Changed') {
  if (LOOK_NAMES.every((n, i) => P.get(n) === was[i])) return;
  say(message, () => { LOOK_NAMES.forEach((n, i) => P.set(n, was[i] ?? DEFAULTS[n] ?? null)); P.apply(); ctx.render(); s.draw(); });
}

// ----- display and text -----
const GLASS_COLOURS = [['c1', 'Glow, top left'], ['c2', 'Glow, bottom right'], ['base', 'Background base'], ['gold', 'Highlight (ticks, buttons)']];
const range = (k, label, v, unit, min, max, step) => `<label class="set-field"><span>${label}: ${v}${unit}</span><input type="range" class="set-range" data-act="g.set|${k}" min="${min}" max="${max}" step="${step}" value="${v}"></label>`;
const swatch = (id) => `<span class="set-dot" aria-hidden="true" style="background:${swatchOf(id)}"></span>`;     // the palette's own colour (settings-look.js)
// part: undefined = the whole sheet; 'look' / 'text' = the Settings window's Appearance and Display and text panes
function displaySheet(ctx, part) {
  const de = document.documentElement;
  let gallery = false;
  const tintBtn = ([id, label]) => `<button type="button" class="chip" role="radio" aria-checked="${P.get('tint', '') === id}" data-act="d.tint|${id}">${id.startsWith('p-') ? swatch(id) : ''}${esc(label)}</button>`;
  const glass = () => {
    const g = { ...GLASS_DEFAULT, ...P.getJSON('glass', {}) }, shown = glassOf(g);
    return head('Glass colours') + `<div class="set-two">${GLASS_COLOURS.map(([k, l]) => `<label class="set-field"><span>${l}</span><input class="input set-colour" type="color" data-act="g.set|${k}" value="${g[k]}"></label>`).join('')}</div>` +
      range('op', 'Glass opacity', shown.op, '%', 3, 14, 1) + range('blur', 'Frost blur', shown.blur, 'px', 0, 50, 2) + button('g.reset', 'Reset glass colours', 'btn--neutral', 'rotate-ccw');
  };
  const toMode = (id) => { P.set('tint', id || null); if (id) P.set('theme', tintMode(id)); };
  const toggles = () => list(sw('Larger text', '', 'd.text', de.dataset.textSize === 'large') + sw('More contrast', '', 'd.contrast', de.dataset.contrast === 'more') + sw('Less transparency', '', 'd.transparency', de.dataset.transparency === 'reduce'));
  const theme = () => seg('Appearance', P.THEMES, P.get('tint') ? '' : P.get('theme', de.dataset.theme || 'light'), 'd.theme');
  const tints = () => `<div class="chips" role="radiogroup" aria-label="Theme">${TINTS.map(tintBtn).join('')}</div>` +
    button('d.gallery', gallery ? 'Hide more themes' : `More themes (${PALETTES.length})`, 'btn--neutral', 'palette') + (gallery || P.get('tint', '').startsWith('p-') ? `<div class="chips" role="radiogroup" aria-label="More themes">${PALETTES.filter((p) => gallery || p[0] === P.get('tint')).map(tintBtn).join('')}</div>` : '') +
    (P.get('tint') === 'glass' ? glass() : '');
  const looks = () => `<div class="td-looks" role="radiogroup" aria-label="Look">${P.LOOKS.map(([v, l]) => `<button type="button" role="radio" aria-checked="${v === P.get('look', de.dataset.look || 'precision')}" data-act="d.look|${v}"><span class="td-look td-look--${v}" aria-hidden="true"></span><b>${esc(l)}</b></button>`).join('')}</div>`;
  const reset = () => button('d.reset', 'Reset to defaults', 'btn--neutral', 'rotate-ccw');
  const draw = {
    look: () => head('Look') + looks() + head('Theme') + theme() + head('Tint') + tints() + head('Background') + button('d.wallpaper', 'Wallpaper', 'btn--neutral', 'image'),
    text: () => head('Text') + toggles() + timeSeg() + head('Today') + list(sw('Scroll Schedule to now', '', 'd.autoscroll', P.get('autoscroll') === '1')) + reset(),
  };
  return formSheet(part === 'text' ? 'Display and text' : 'Appearance', draw[part] || (() => head('Theme') + theme() + head('Tint') + tints() +
    head('Look') + seg('Look', P.LOOKS, P.get('look', de.dataset.look || 'precision'), 'd.look') + head('Background') + button('d.wallpaper', 'Wallpaper', 'btn--neutral', 'image') + toggles() + timeSeg() + reset()),
  (k, v, el, s) => {
    const was = LOOK_NAMES.map((n) => P.get(n));
    if (k === 'd.theme') { P.set('tint', null); P.set('theme', v); } else if (k === 'd.look') P.set('look', v);
    else if (k === 'd.tint') { toMode(v); if (!v) P.set('theme', 'light'); }
    else if (k === 'd.gallery') { gallery = !gallery; return true; }
    else if (k === 'd.hours') P.set('hours', v === 'auto' ? null : v);
    else if (k === 'd.wallpaper') { wallpaperSheet(ctx); return false; }
    else if (k === 'd.autoscroll') { P.set('autoscroll', el.checked ? '1' : '0'); ctx.render(); return true; }
    else if (k === 'g.set') P.setJSON('glass', { ...P.getJSON('glass', {}), [v]: el.type === 'range' ? Number(el.value) : el.value });
    else if (k === 'g.reset') return void undoable(ctx, s, ['glass'], 'Glass colours reset', () => P.set('glass', null));
    else if (k === 'd.text') P.set('textSize', el.checked ? 'large' : 'normal'); else if (k === 'd.contrast') P.set('contrast', el.checked ? 'more' : 'normal'); else if (k === 'd.transparency') P.set('transparency', el.checked ? 'reduce' : 'normal');
    else if (k === 'd.reset') return void undoable(ctx, s, LOOK_NAMES, 'Reset to defaults', () => { P.set('theme', 'light'); P.set('look', 'precision'); P.set('textSize', 'normal'); P.set('contrast', 'normal'); P.set('transparency', 'normal'); for (const n of ['tint', 'glass', 'wallpaper', 'photo', 'hours']) P.set(n, null); });
    P.apply(); ctx.render(); changed(ctx, s, was);
  });
}

// ----- wallpaper (behind Today, Apps, Search and Settings; each app keeps its own look) -----
export function photo(file, max = 1600, limit = 850000) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      for (let side = max, i = 0; i < 6; i++, side = Math.round(side * 0.75)) {
        const k = Math.min(1, side / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        for (let q = 0.78; q >= 0.35; q -= 0.1) { const d = c.toDataURL('image/jpeg', q); if (d.length <= limit) return ok(d); }
      }
      no(new Error('That photo is too large. Try a smaller one.'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); no(new Error('That file is not a picture.')); }; img.src = url;
  });
}
function wallpaperSheet(ctx) {
  return formSheet('Wallpaper', () => {
    const cur = P.get('wallpaper', 'none'), mine = P.get('photo');
    return list(WALLPAPERS.map(([id, label, css, live]) => `<li><button type="button" class="row" data-act="w.pick|${id}" aria-pressed="${cur === id}"><span class="set-paper" aria-hidden="true" style="background:${css || 'var(--color-bg)'}"></span><span class="row-text"><span class="row-title">${label}</span></span>${cur === id ? ic('check', 'icon--s') : ''}</button></li>`).join('') +
        (mine ? `<li><button type="button" class="row" data-act="w.pick|custom" aria-pressed="${cur === 'custom'}"><img class="set-paper" alt="" src="${esc(mine)}"><span class="row-text"><span class="row-title">Your photo</span></span>${cur === 'custom' ? ic('check', 'icon--s') : ''}</button></li>` : '')) +
      `<label class="set-field"><span>${mine ? 'Change your photo' : 'Upload your own photo'}</span><input class="input" type="file" accept="image/*" data-act="w.upload"></label>` + (mine ? button('w.remove', 'Remove your photo', 'btn--neutral', 'trash-2') : '');
  }, async (k, v, el, s) => {
    const was = LOOK_NAMES.map((n) => P.get(n));
    if (k === 'w.pick') P.set('wallpaper', v);
    else if (k === 'w.remove') return void undoable(ctx, s, ['photo', 'wallpaper'], 'Photo removed', () => { P.set('photo', null); P.set('wallpaper', null); });
    else if (k === 'w.upload') { if (!el.files?.[0]) return false; if (!P.set('photo', await photo(el.files[0]))) throw new Error('This device has no room for that photo. Try a smaller one.'); P.set('wallpaper', 'custom'); }
    P.apply(); ctx.render(); changed(ctx, s, was, 'Wallpaper changed');
  });
}

// ----- app icons -----
export const ICON_CHOICES = ['dumbbell', 'apple', 'circle-check-big', 'calendar-clock', 'shopping-basket', 'wallet', 'sparkles', 'spray-can', 'flag', 'calendar-days', 'alarm-clock', 'activity', 'heart', 'flame', 'leaf', 'star', 'target', 'trophy', 'house', 'book-open', 'bed', 'cake', 'carrot', 'cooking-pot', 'droplet', 'gift', 'globe', 'list-checks', 'moon', 'sun', 'paw', 'plant', 'timer', 'wrench', 'zap', 'bell'];
function shrink(file, px = 128) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = px; const s = Math.min(img.width, img.height); c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, px, px); URL.revokeObjectURL(url); ok(c.toDataURL('image/png')); };
    img.onerror = () => { URL.revokeObjectURL(url); no(new Error('That file is not a picture.')); }; img.src = url;
  });
}
function iconsSheet(ctx) {
  let app = null;
  const put = (k, v) => { const all = P.icons(), before = all[k]; if (v) all[k] = v; else delete all[k]; P.setJSON('icons', all); P.apply(); ctx.render(); return before; };
  return formSheet('App icons', () => {
    const own = P.icons();
    if (!app) return list(Object.keys(APPS).map((k) => `<li><button type="button" class="row" data-app="${k}" data-act="i.app|${k}"><span class="app-tile app-tile--row">${own[k]?.img ? `<img class="own-icon" alt="" src="${esc(own[k].img)}">` : ic(APPS[k][1])}</span><span class="row-text"><span class="row-title">${esc(APPS[k][0])}</span><span class="row-sub">${own[k] ? 'Your icon' : 'Default icon'}</span></span>${ic('chevron-right', 'icon--s chev')}</button></li>`).join(''));
    return `<div>${button('i.back', 'All apps', 'btn--neutral btn--s', 'chevron-left')}</div>` + head(APPS[app][0]) +
      `<div class="set-icons" data-app="${app}">${ICON_CHOICES.map((n) => `<button type="button" class="btn btn--neutral" data-act="i.pick|${n}" aria-label="${n.replaceAll('-', ' ')}" aria-pressed="${!own[app]?.img && APPS[app][1] === n}">${ic(n)}</button>`).join('')}</div>` +
      `<label class="set-field"><span>Upload a picture</span><input class="input" type="file" accept="image/*" data-act="i.upload"></label>` + button('i.default', 'Use the default icon', 'btn--neutral', 'rotate-ccw');
  }, async (k, v, el, s) => {
    if (k === 'i.app') app = v; else if (k === 'i.back') app = null;
    else if (k === 'i.pick' || k === 'i.default' || k === 'i.upload') {
      if (k === 'i.upload' && !el.files?.[0]) return false;
      const of = app, next = k === 'i.pick' ? { icon: v } : k === 'i.upload' ? { img: await shrink(el.files[0]) } : null, before = put(of, next);
      say(next ? 'Icon changed' : 'Default icon', () => { put(of, before); s.draw(); });
    }
  });
}

// ----- install -----
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function installSheet() {
  return formSheet('Install app', () => {
    if (standalone()) return note(`${BRAND.name} is installed and running as an app.`);
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    return (window.__installEvent ? button('in.go', 'Install app', 'btn--primary', 'download')
        : list(ios ? info('In Safari', 'Tap Share, then Add to Home Screen.') : info('Chrome or Edge', 'Open the browser menu, then choose Install app or Add to Home screen.') + info('Safari on a Mac', 'Choose File, then Add to Dock.')));
  }, async (k) => {
    if (k !== 'in.go') return false;
    const e = window.__installEvent; window.__installEvent = null; await e.prompt(); const c = await e.userChoice.catch(() => null);
    say(c?.outcome === 'accepted' ? `Installing ${BRAND.name}` : 'Not installed');
  });
}

function aboutSheet() {
  return formSheet('About and licences', () => list(info(BRAND.name, 'Daily apps for your household.') + info('Inter', 'Font. SIL Open Font License 1.1.') + info('Newsreader', 'Font. SIL Open Font License 1.1.') + info('Lucide', 'Icons. ISC License.') + info('Tabler Icons', 'Icons. MIT License, Copyright (c) 2020-2026 Paweł Kuna.') + info('Firebase SDK', 'Apache License 2.0.')) + head('Legal') + list(legalRows()), () => false);
}

export async function openSetting(name, ctx) {
  if (name === 'display') return displaySheet(ctx);
  if (name === 'display-look' || name === 'display-text') return displaySheet(ctx, name.slice(8));
  if (name === 'window') return (await import('./settings-window.js')).openSettingsWindow(ctx);
  if (name === 'wallpaper') return wallpaperSheet(ctx);
  if (name === 'colours') return (await import('./settings-colours.js')).coloursSheet(ctx);
  if (name === 'icons') return iconsSheet(ctx);
  if (name === 'install') return installSheet(ctx);
  if (name === 'about') return aboutSheet(ctx);
  if (ctx.people?.viewing && (name === 'automations' || name === 'notify')) return say('Go back to your own day to change this.');     // these are the other person's own
  if (name === 'account' || name === 'sharing' || name === 'person') return (await import('./settings-account.js')).open(name, ctx);
  if (name === 'automations') return (await import('./settings-automations.js')).open(ctx);
  if (name === 'ai') return openAiSheet(ctx);
  if (name === 'ai-consent') return consentScreen(ctx);
  if (name === 'insights') return ctx.open('insights');
  if (name === 'voice') return (await import('./settings-voice.js')).openVoiceSheet(ctx);
  if (name === 'notify') {
    const hub = await ctx.hub(), [engine, ui] = await Promise.all([hub.notify(), import('../notify/sheet.js')]);
    ctx.style('features/notify/notify.css');
    return ui.openNotifySettings(engine);
  }
  return null;
}
