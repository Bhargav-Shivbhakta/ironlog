// Where the sun is, on the device, with no service (NOAA's low-precision formulas; good to about a minute). Day and night for the world clock and the map,
// sunrise and sunset for "night there", and the day/night edge for the map.
const RAD = Math.PI / 180, DEG = 180 / Math.PI;
const norm = (d, n) => ((d % n) + n) % n;
export function sunAt(ms) {
  const T = (ms / 86400000 + 2440587.5 - 2451545) / 36525;
  const L0 = norm(280.46646 + T * (36000.76983 + T * 0.0003032), 360), M = norm(357.52911 + T * (35999.05029 - 0.0001537 * T), 360), e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const Mr = M * RAD, C = Math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * Mr) * (0.019993 - 0.000101 * T) + Math.sin(3 * Mr) * 0.000289;
  const om = 125.04 - 1934.136 * T, lam = (L0 + C - 0.00569 - 0.00478 * Math.sin(om * RAD)) * RAD;
  const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60, eps = (eps0 + 0.00256 * Math.cos(om * RAD)) * RAD;
  const decl = Math.asin(Math.sin(eps) * Math.sin(lam)), y = Math.tan(eps / 2) ** 2, L0r = L0 * RAD;
  const eqt = 4 * DEG * (y * Math.sin(2 * L0r) - 2 * e * Math.sin(Mr) + 4 * e * y * Math.sin(Mr) * Math.cos(2 * L0r) - 0.5 * y * y * Math.sin(4 * L0r) - 1.25 * e * e * Math.sin(2 * Mr));
  return { decl, eqt };                                                              // radians, minutes
}
const utcMin = (ms) => norm(ms / 60000, 1440);
export function subsolar(ms) { const s = sunAt(ms); return { lat: s.decl * DEG, lon: norm((720 - utcMin(ms) - s.eqt) / 4 + 180, 360) - 180 }; }
// degrees above the horizon at a place
export function elevation(ms, lat, lon) {
  const s = sunAt(ms), tst = norm(utcMin(ms) + s.eqt + 4 * lon, 1440), H = (tst / 4 - 180) * RAD, p = lat * RAD;
  return Math.asin(Math.sin(p) * Math.sin(s.decl) + Math.cos(p) * Math.cos(s.decl) * Math.cos(H)) * DEG;
}
export const isNight = (ms, lat, lon) => elevation(ms, lat, lon) < -0.833;
// sunrise and sunset (ms) of the UTC day around `ms` at a place; null in polar day or night
export function sunTimes(ms, lat, lon) {
  const noon = Math.floor(ms / 86400000) * 86400000 + 43200000 - lon * 240000, s = sunAt(noon), p = lat * RAD, c = (Math.cos(90.833 * RAD) - Math.sin(p) * Math.sin(s.decl)) / (Math.cos(p) * Math.cos(s.decl));
  if (c > 1) return { polar: 'night' }; if (c < -1) return { polar: 'day' };
  const H = Math.acos(c) * DEG, solarNoon = noon - s.eqt * 60000;
  return { sunrise: solarNoon - H * 240000, sunset: solarNoon + H * 240000, solarNoon };
}
// the night side of the globe as an SVG path on a W x H equirectangular map
export function nightPath(ms, W, H, step = 6) {
  const { decl } = sunAt(ms), sub = subsolar(ms), d = Math.abs(decl) < 0.0001 ? 0.0001 : decl, pts = [];
  for (let lon = -180; lon <= 180; lon += step) { const h = (lon - sub.lon) * RAD, lat = Math.atan(-Math.cos(h) / Math.tan(d)) * DEG; pts.push([(lon + 180) / 360 * W, (90 - lat) / 180 * H]); }
  const edge = d > 0 ? H : 0;                                                         // the sun is north: night lies south of the edge, and the other way round
  return 'M0,' + edge + pts.map((p) => 'L' + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('') + 'L' + W + ',' + edge + 'Z';
}
