// Map maths, ported from apps/clock.html (haversineKm, nearestTzFromLatLon, tzFriendlyLabel, projectLonLat, invertXY, decodedLandRings, landPathD).
// The data (city coordinates and the land outline) is in geo-data.js and is passed in, so this file stays small and the map loads it only when opened.
export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371, toRad = Math.PI / 180, dLat = (lat2 - lat1) * toRad, dLon = (lon2 - lon1) * toRad;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.asin(Math.sqrt(a));
}
// the nearest known zone to a tapped point: [tz, lat, lon]
export function nearestTz(lat, lon, coords) { let best = null, bestD = Infinity; for (const e of coords) { const d = haversineKm(lat, lon, e[1], e[2]); if (d < bestD) { bestD = d; best = e; } } return best; }
export const tzFriendlyLabel = (tz) => { const p = tz.split('/'); return (p[p.length - 1] || tz).replace(/_/g, ' '); };
export const projectLonLat = (lon, lat, W, H) => [((lon + 180) / 360) * W, ((90 - lat) / 180) * H];
export const invertXY = (px, py, W, H) => [(px / W) * 360 - 180, 90 - (py / H) * 180];
export function decodeLand(topo) {
  const tr = topo.transform, arcs = topo.arcs.map((raw) => { let x = 0, y = 0; return raw.map((d) => { x += d[0]; y += d[1]; return [x * tr.scale[0] + tr.translate[0], y * tr.scale[1] + tr.translate[1]]; }); });
  const arc = (i) => { let p = arcs[i < 0 ? ~i : i]; if (i < 0) p = p.slice().reverse(); return p; };
  const ring = (idx) => { let p = []; idx.forEach((i, k) => { const a = arc(i); p = p.concat(k === 0 ? a : a.slice(1)); }); return p; };
  const rings = []; topo.polys.forEach((poly) => poly.forEach((r) => rings.push(ring(r)))); return rings;
}
export function landPathD(W, H, rings) {
  return rings.map((r) => r.map((p, i) => { const xy = projectLonLat(p[0], p[1], W, H); return (i === 0 ? 'M' : 'L') + xy[0].toFixed(1) + ',' + xy[1].toFixed(1); }).join('') + 'Z').join('');
}
// a city that knows its place: pinned ones carry lat and lon; a zone found in the table gets that table row's
export const placeOf = (city, coords) => { if (city.lat != null && city.lon != null) return { lat: +city.lat, lon: +city.lon }; const e = (coords || []).find((c) => c[0] === city.tz); return e ? { lat: e[1], lon: e[2] } : null; };
