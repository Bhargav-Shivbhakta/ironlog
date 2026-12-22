// The Photos widget, pure (old WID-115..132). Records: kind `photos` {album: widget id, src, caption, fav, x, y, zoom, at}; never shared.
export const MAX_PHOTOS = 40;
export const FIRST_ALBUM = 'photos-1';
const live = (l) => l.filter((p) => p && !p.deleted && p.src);
// the first Photos widget also takes pictures that came without a widget
export const albumOf = (all, id) => live(all).filter((p) => (p.album || FIRST_ALBUM) === id).sort((a, b) => (a.at || 0) - (b.at || 0) || String(a.id).localeCompare(String(b.id)));
export function options(s = {}) {
  const on = (k) => s[k] !== false;
  return { seconds: +(s['Seconds per photo'] || 5), autoplay: s['Start playing on its own'] === true, shuffle: s['Shuffle'] === true, favOnly: s['Show'] === 'Favourites', grid: s['Layout'] === 'Grid',
    fit: s['Photo fit'] === 'Fit' ? 'contain' : s['Photo fit'] === 'Stretch' ? 'fill' : 'cover', anchor: String(s['When filling keep the'] || 'Centre'), buttons: s['Buttons'] || 'Always', captions: on('Show captions'), enlarge: on('Tap a photo to enlarge') };
}
// the order shown: favourites filter, then a shuffle that stays the same until the set changes
export function sequence(list, o, rnd = Math.random) {
  const favs = list.filter((p) => p.fav), l = o.favOnly && favs.length ? [...favs] : [...list];      // until something is hearted, all of them
  if (o.shuffle) for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
}
export const step = (i, by, n) => (n ? (((i + by) % n) + n) % n : 0);
export function position(p, o) {
  if (p.x != null || p.y != null) return `${p.x ?? 50}% ${p.y ?? 50}%`;
  return `50% ${{ Top: 0, Centre: 50, Bottom: 100 }[o.anchor] ?? 50}%`;
}
