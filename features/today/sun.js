// Sunrise and sunset for a place and a day (the NOAA solar equations, good to a minute or two below the polar circles).
// Minutes after local midnight; offsetMin = minutes the local clock is ahead of UTC. null where the sun does not rise or set that day.
export function sunTimes(dateKey, lat, lon, offsetMin) {
  if (![lat, lon, offsetMin].every(Number.isFinite)) return null;
  const [y, m, d] = dateKey.split('-').map(Number), n = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 864e5), rad = Math.PI / 180;
  const g = (2 * Math.PI / 365) * n;
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const h = Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(dec)) - Math.tan(lat * rad) * Math.tan(dec);
  if (h < -1 || h > 1) return null;
  const ha = Math.acos(h) / rad, noon = 720 - 4 * lon - eq + offsetMin, wrap = (v) => ((Math.round(v) % 1440) + 1440) % 1440;
  return { rise: wrap(noon - 4 * ha), set: wrap(noon + 4 * ha) };
}
