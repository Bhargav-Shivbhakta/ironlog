// Location reminders while the app is open: which tasks' places have just been reached or left. Pure; the screen hands in the positions.
// A task's place: {name, lat, lon, radius (metres), when: 'arrive' | 'leave'}. A vague fix is ignored, and leaving needs 50 m more than the
// radius so a fix that wobbles on the edge rings once. The first fix for a task only records where the person is.
export const RADIUS = 150, VAGUE = 250, SLACK = 50;
export function meters(a, b) {
  const R = 6371000, rad = (d) => (d * Math.PI) / 180, dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
export const validPlace = (p) => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180;
export const makePlace = (name, lat, lon, when = 'arrive', radius = RADIUS) => ({ name: String(name || '').trim().slice(0, 40) || 'This place', lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5, radius, when: when === 'leave' ? 'leave' : 'arrive' });
export const waiting = (tasks) => tasks.filter((t) => !t.done && !t.deleted && validPlace(t.place));
const keyOf = (t) => [t.id, t.place.lat, t.place.lon, t.place.when].join('|');
// state: {key: true (inside) | false}. -> {state, hits: [task]}
export function crossings(tasks, fix, state = {}) {
  if (!fix || !validPlace(fix) || (fix.accuracy || 0) > VAGUE) return { state, hits: [] };
  const next = {}, hits = [];
  for (const t of waiting(tasks)) {
    const k = keyOf(t), r = t.place.radius || RADIUS, d = meters(fix, t.place), was = state[k];
    const inside = was ? d <= r + SLACK : d <= r;
    next[k] = inside;
    if (was === undefined) continue;
    if (t.place.when === 'leave' ? was && !inside : !was && inside) hits.push(t);
  }
  return { state: next, hits };
}
export const placeWords = (p) => (p.when === 'leave' ? 'When I leave ' : 'When I reach ') + p.name;
