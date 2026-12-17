// The world map sheet: land outline, the night shading for right now, a pin per city that has a place, and "tap to place a pin" (the nearest time zone is chosen).
// The map data (61 KB) loads only when this sheet opens, so the widget itself stays small.
import { ic, esc, btn } from './html.js';
import { projectLonLat, decodeLand, landPathD, invertXY, nearestTz, tzFriendlyLabel, placeOf } from '../../engines/clock/geo.js';
import { nightPath } from '../../engines/clock/sun.js';

const W = 360, H = 190;
let cache = null;
export async function loadMap() { if (!cache) { const g = await import('../../engines/clock/geo-data.js'); cache = { coords: g.TZ_COORDS, land: landPathD(W, H, decodeLand(g.LAND_TOPO)) }; } return cache; }
export function mapSheet(v, D) {
  const m = D.map; if (!m) return { t: 'Map', b: `<p class="empty-line">${ic('globe')}Loading the map\u2026</p>` };
  const pins = v.cities.map((c) => { const city = v.E.cities().find((x) => x.id === c.id), p = placeOf(city || c, m.coords); if (!p) return ''; const xy = projectLonLat(p.lon, p.lat, W, H); return `<circle cx="${xy[0].toFixed(1)}" cy="${xy[1].toFixed(1)}" r="4" class="map-pin"><title>${esc(c.label)}</title></circle>`; }).join('');
  const pick = D.pick ? `<div class="wl"><span class="lead">${ic('globe')}</span><span class="t"><span class="ell">${esc(D.pick.label)}</span><small class="ell">${esc(D.pick.tz)}</small></span>${btn('ck.map.add', 'Add', 'btn--primary', 'plus')}</div>` : `<p class="foot-note">Tap the map to choose a place. The nearest time zone is used.</p>`;
  const pp = D.pick ? (() => { const xy = projectLonLat(D.pick.lon, D.pick.lat, W, H); return `<circle cx="${xy[0].toFixed(1)}" cy="${xy[1].toFixed(1)}" r="5" class="map-pick"/>`; })() : '';
  return { t: 'World map', sub: 'Night is shaded for right now', b: `<button type="button" class="mapbtn" data-act="ck.map.tap" aria-label="World map. Tap to place a pin."><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="World map with day and night"><rect width="${W}" height="${H}" class="map-sea"/><path d="${m.land}" class="map-land"/><path d="${nightPath(v.now, W, H)}" class="map-night"/>${pins}${pp}</svg></button>${pick}`, f: btn('ck.sheet|world', 'Back', 'btn--neutral') + btn('ck.sheet.close', 'Done', 'btn--primary') };
}
// a tap on the map: pixel -> place -> nearest zone
export function pickAt(e, el, coords) {
  const r = el.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H, [lon, lat] = invertXY(x, y, W, H), best = nearestTz(lat, lon, coords);
  return best ? { tz: best[0], label: tzFriendlyLabel(best[0]), lat: Math.round(lat * 10) / 10, lon: Math.round(lon * 10) / 10 } : null;
}
