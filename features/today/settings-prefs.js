// The choices that belong to this device (localStorage, so doors/look-boot.js can read them before the first paint): theme, look, text,
// banner, auto-scroll, voice and app icons. apply() puts them on <html> and on the app list.
import { APPS } from '../chrome.js';
import { buildCss, PHOTO } from './settings-look.js';
import { get, set as keep, getJSON } from './prefs-store.js';

export const THEMES = [['light', 'Light'], ['dark', 'Dark'], ['auto', 'Auto']];
export const LOOKS = [['precision', 'Precision'], ['almanac', 'Almanac'], ['daylight', 'Daylight']];
export { get, getJSON };
// the choices that follow the account (look-sync.js): which record of the account's settings carries which
export const SYNCED = { look: ['theme', 'look', 'textSize', 'contrast', 'transparency', 'tint', 'glass', 'wallpaper', 'hours'], 'look-icons': ['icons'], 'look-photo': ['photo'], 'look-apps': ['apps'], 'look-banner': ['banner'] };
let changed = null;
export const onLookChange = (f) => { changed = f; };
export const adopt = keep;                // writes what the account says, without marking it as a change made here
export function set(name, v) {
  const before = get(name), ok = keep(name, v), id = Object.keys(SYNCED).find((k) => SYNCED[k].includes(name));
  if (ok && id && before !== get(name)) { keep('dirty.' + id, '1'); changed?.(id); }       // stays marked until the account has it
  return ok;
}
export const setJSON = (name, v) => set(name, JSON.stringify(v));

const DEFAULT_ICONS = Object.fromEntries(Object.entries(APPS).map(([k, v]) => [k, v[1]]));
export const defaultIcon = (app) => DEFAULT_ICONS[app];
export const icons = () => getJSON('icons', {});          // app -> {icon: sprite name} or {img: data URL}

const attr = (el, name, v) => { if (v == null) { if (el.hasAttribute(name)) el.removeAttribute(name); } else if (el.getAttribute(name) !== v) el.setAttribute(name, v); };
export function apply(doc = document) {
  const de = doc.documentElement, theme = get('theme'), look = get('look');
  if (theme) attr(de, 'data-theme', theme);
  if (look) attr(de, 'data-look', look);
  attr(de, 'data-text-size', get('textSize') === 'large' ? 'large' : (get('textSize') ? null : de.getAttribute('data-text-size')));
  attr(de, 'data-contrast', get('contrast') === 'more' ? 'more' : (get('contrast') ? null : de.getAttribute('data-contrast')));
  attr(de, 'data-transparency', get('transparency') === 'reduce' ? 'reduce' : (get('transparency') ? null : de.getAttribute('data-transparency')));
  applyLook(doc);
  const dark = de.getAttribute('data-theme') === 'dark' || (de.getAttribute('data-theme') === 'auto' && doc.defaultView.matchMedia('(prefers-color-scheme: dark)').matches);
  doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#000000' : '#F2F2F7');
  doc.querySelector('meta[name="color-scheme"]')?.setAttribute('content', dark ? 'dark' : 'only light');       // as doors/look-boot.js: 'only light' opts out of forced dark
  const own = icons();
  for (const k of Object.keys(APPS)) APPS[k][1] = own[k]?.icon || DEFAULT_ICONS[k];
}
// theme gallery, glass, wallpaper and person colours: one stylesheet, kept for doors/look-boot.js
export function applyLook(doc = document) {
  const colours = getJSON('colours', {});
  const css = buildCss({ tint: get('tint', ''), glass: getJSON('glass', {}), wallpaper: get('wallpaper', 'none'), theme: doc.documentElement.getAttribute('data-theme'), solid: get('transparency') === 'reduce', mine: colours.mine, theirs: colours.theirs });
  if (css !== get('css', '')) set('css', css || null);
  let el = doc.getElementById('hub-look'); if (!el && !css) return;
  if (!el) { el = doc.createElement('style'); el.id = 'hub-look'; doc.head.append(el); }
  const full = css.replace(PHOTO, () => get('photo', ''));
  if (el.textContent !== full) el.textContent = full;
}
// uploaded pictures cannot come from the icon sprite: put them over the app tiles after each draw
export function paintIcons(root) {
  for (const [app, v] of Object.entries(icons())) {
    if (!v.img || !/^data:image\//.test(v.img)) continue;
    for (const el of root.querySelectorAll(`[data-app="${app}"] > .app-tile, .hn-side a[data-app="${app}"] > .hn-i`)) {
      const i = root.ownerDocument.createElement('img'); i.src = v.img; i.alt = ''; i.className = 'own-icon'; el.replaceChildren(i);
    }
  }
}
